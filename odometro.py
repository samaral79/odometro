#!/usr/bin/env python3
"""Conta-quilómetros de tokens do Claude Code, em http://localhost:7777

Conta como o ecrã Stats do /config: junta o ~/.claude/stats-cache.json, que o Claude Code já
somou, às linhas dos registos dos dias que ainda lá não estão.
Só responde a este PC e só envia somas, nunca o conteúdo das conversas.
"""
import json
import sys
import threading
import time
from collections import Counter, defaultdict, deque
from datetime import date, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORTA = 7777
AQUI = Path(__file__).resolve().parent
CASA = Path.home()
JANELA = 5 * 60  # segundos usados para as velocidades
PAGINAS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/estrada.js": ("estrada.js", "text/javascript; charset=utf-8"),
    "/painel.js": ("painel.js", "text/javascript; charset=utf-8"),
    "/conducao.js": ("conducao.js", "text/javascript; charset=utf-8"),
}


def nome_modelo(m):
    """claude-opus-5-5 -> Opus 5.5"""
    partes = m.removeprefix("claude-").split("-")
    return " ".join([partes[0].title(), ".".join(p for p in partes[1:] if p.isdigit() and len(p) < 3)]).strip()


def sequencias(dias, hoje):
    """(dias seguidos até hoje ou ontem, maior sequência)"""
    ativos = sorted(date.fromisoformat(d) for d in dias)
    maior = corrida = 0
    anterior = None
    for d in ativos:
        corrida = corrida + 1 if anterior and d - anterior == timedelta(1) else 1
        maior = max(maior, corrida)
        anterior = d
    atual = corrida if anterior and date.fromisoformat(hoje) - anterior <= timedelta(1) else 0
    return atual, maior


class Contador:
    def __init__(self, registos=CASA / ".claude/projects", cache=CASA / ".claude/stats-cache.json"):
        self.registos, self.cache = Path(registos), Path(cache)
        self.tranca = threading.Lock()
        self.guardado = {}
        self.limpar()

    def limpar(self):
        self.lidos = {}                         # ficheiro -> bytes já lidos
        self.dias = defaultdict(Counter)        # dia -> modelo -> tokens
        self.sessoes = {}                       # ficheiro de sessão -> primeiro dia
        self.recentes = deque()                 # (instante, tokens, escritos, sessão)

    def ler(self, agora):
        """Lê só o que foi acrescentado aos registos desde a última vez."""
        ficheiros = []
        for f in self.registos.rglob("*.jsonl"):
            try:
                ficheiros.append((f, f.stat().st_size))
            except OSError:
                pass
        if any(t < self.lidos.get(f, 0) for f, t in ficheiros):
            self.limpar()                       # um registo encolheu: conta tudo de novo
        for f, tamanho in ficheiros:
            inicio = self.lidos.get(f, 0)
            if tamanho == inicio:
                continue
            try:
                with open(f, "rb") as fh:
                    fh.seek(inicio)
                    bloco = fh.read()
            except OSError:
                continue
            fim = bloco.rfind(b"\n") + 1        # a última linha pode estar a meio
            self.lidos[f] = inicio + fim
            principal = "subagents" not in f.parts
            for linha in bloco[:fim].split(b"\n"):
                if b'"usage"' in linha:
                    self.juntar(linha, f if principal else None, agora)
        while self.recentes and self.recentes[0][0] < agora - JANELA:
            self.recentes.popleft()

    def juntar(self, linha, sessao, agora):
        try:
            d = json.loads(linha)
            if d["type"] != "assistant":
                return
            u, modelo, quando = d["message"]["usage"], d["message"].get("model") or "?", d["timestamp"]
            escritos = int(u.get("output_tokens") or 0)
            tokens = escritos + sum(int(u.get(c) or 0) for c in (
                "input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"))
            instante = datetime.fromisoformat(quando.replace("Z", "+00:00")).timestamp()
        except (ValueError, KeyError, TypeError, AttributeError):
            return
        dia = quando[:10]                       # o Claude Code também separa os dias em UTC
        self.dias[dia][modelo] += tokens
        if sessao:
            self.sessoes[sessao] = min(self.sessoes.get(sessao, dia), dia)
        if instante > agora - JANELA:
            self.recentes.append((instante, tokens, escritos, d.get("sessionId")))

    def ler_cache(self):
        try:
            c = json.loads(self.cache.read_text())
            if isinstance(c, dict):
                self.guardado = c
        except (OSError, ValueError):
            pass                                # a meio de ser escrito: fica a última versão boa
        return self.guardado

    def dados(self, agora=None):
        agora = agora or time.time()
        hoje = time.strftime("%Y-%m-%d", time.gmtime(agora))
        with self.tranca:
            self.ler(agora)
            c = self.ler_cache()
            ate = c.get("lastComputedDate") or ""
            modelos, dias = Counter(), Counter()
            for m, u in (c.get("modelUsage") or {}).items():
                modelos[m] += sum(u.get(k, 0) for k in (
                    "inputTokens", "outputTokens", "cacheReadInputTokens", "cacheCreationInputTokens"))
            for d in c.get("dailyModelTokens") or []:
                dias[d["date"]] += sum(d["tokensByModel"].values())
            for dia, por_modelo in self.dias.items():
                if dia > ate:
                    modelos.update(por_modelo)
                    dias[dia] += sum(por_modelo.values())
            sessoes = (c.get("totalSessions") or 0) + sum(d > ate for d in self.sessoes.values())
            recentes = list(self.recentes)
        dias = {d: n for d, n in sorted(dias.items()) if n}
        atual, maior = sequencias(dias, hoje)
        minutos = JANELA / 60
        return {
            "total": sum(modelos.values()),
            "hoje": dias.get(hoje, 0),
            "dia": hoje,
            "dias": list(dias.items()),
            "porMinuto": round(sum(r[1] for r in recentes) / minutos),
            "escritosPorMinuto": round(sum(r[2] for r in recentes) / minutos),
            "aAndar": len({r[3] for r in recentes}),
            "modelo": nome_modelo(modelos.most_common(1)[0][0]) if modelos else None,
            "sessoes": sessoes,
            "seguidos": atual,
            "maiorSequencia": maior,
        }


class Pedido(BaseHTTPRequestHandler):
    contador = None

    def do_GET(self):
        # Um site qualquer não pode ler isto fazendo-se passar por localhost.
        if self.headers.get("Host", "").rsplit(":", 1)[0] not in ("localhost", "127.0.0.1"):
            return self.enviar(403, "text/plain", b"So em localhost")
        caminho = self.path.split("?")[0]
        if caminho == "/dados":
            return self.enviar(200, "application/json", json.dumps(self.contador.dados()).encode())
        if caminho in PAGINAS:
            ficheiro, tipo = PAGINAS[caminho]
            return self.enviar(200, tipo, (AQUI / ficheiro).read_bytes())
        self.enviar(404, "text/plain", b"Nao existe")

    def enviar(self, codigo, tipo, corpo):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(corpo)

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    Pedido.contador = Contador()
    if "--print" in sys.argv:
        print(json.dumps(Pedido.contador.dados(), indent=2))
    else:
        print(f"http://localhost:{PORTA}", flush=True)
        ThreadingHTTPServer(("127.0.0.1", PORTA), Pedido).serve_forever()
