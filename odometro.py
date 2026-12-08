#!/usr/bin/env python3
"""Conta-quilómetros de tokens do Claude Code, em http://localhost:7777

Conta como o ecrã Stats do /config: junta o ~/.claude/stats-cache.json, que o Claude Code já
somou, às linhas dos registos dos dias que ainda lá não estão.
Só responde a este PC. Envia somas, nomes de pastas e títulos, nunca o texto das conversas.
"""
import json
import sys
import threading
import time
from collections import Counter, defaultdict, deque
from datetime import date, datetime, timedelta
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORTA = 7777
AQUI = Path(__file__).resolve().parent
CASA = Path.home()
JANELA = 5 * 60  # segundos usados para as velocidades
# A cidade: cada bloco são 250 mil tokens e gasta 5 por minuto em eletricidade.
BLOCO = 250_000
GASTO_POR_BLOCO = 5
AUTONOMIA = 10 * 60  # minutos de luz que cabem no armazém
# Pastas que guardam projetos, mas não são um projeto.
ARMARIOS = {"projects", "projetos", "documents", "documentos", "downloads", "transferências", "desktop",
            "code", "dev", "src", "repos", "git", "github", "workspace"}
PAGINAS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/estrada.js": ("estrada.js", "text/javascript; charset=utf-8"),
    "/painel.js": ("painel.js", "text/javascript; charset=utf-8"),
    "/conducao.js": ("conducao.js", "text/javascript; charset=utf-8"),
    "/cidade.js": ("cidade.js", "text/javascript; charset=utf-8"),
    "/planta.js": ("planta.js", "text/javascript; charset=utf-8"),
}


def nome_modelo(m):
    """claude-opus-5-5 -> Opus 5.5"""
    partes = m.removeprefix("claude-").split("-")
    return " ".join([partes[0].title(), ".".join(p for p in partes[1:] if p.isdigit() and len(p) < 3)]).strip()


@lru_cache(maxsize=None)
def projeto(pasta, casa=CASA):
    """~/Projects/perseid/app -> perseid. None se a pasta não for de nenhum projeto."""
    p = Path(pasta)
    for acima in (p, *p.parents):
        if acima == casa:
            break
        try:                                    # uma cópia de trabalho do git conta para o original
            original, e_copia, _ = (acima / ".git").read_text().partition("/.git/worktrees/")
        except (OSError, ValueError):
            continue
        if e_copia:
            p = Path(original.removeprefix("gitdir:").strip())
        break
    try:
        partes = list(p.relative_to(casa).parts)
    except ValueError:
        return None
    while partes and partes[0].lower() in ARMARIOS:
        partes.pop(0)
    return partes[0] if partes and not partes[0].startswith(".") else None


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
        self.recentes = deque()                 # (instante, tokens, escritos, sessão, conversa, projeto)
        self.conversas = defaultdict(dict)      # conversa -> projeto ou None -> dia -> tokens
        self.minutos = Counter()                # minuto -> tokens, só do que ainda pode estar no armazém
        self.titulos = {}                       # conversa -> (foi o utilizador a escolher, título)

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
            partes = f.relative_to(self.registos).parts
            conversa = partes[1] if len(partes) > 2 else f.stem
            for linha in bloco[:fim].split(b"\n"):
                if b'"usage"' in linha:
                    self.juntar(linha, f if principal else None, agora, conversa)
                elif b'-title"' in linha[:200]:
                    self.dar_titulo(linha, conversa)
        while self.recentes and self.recentes[0][0] < agora - JANELA:
            self.recentes.popleft()

    def dar_titulo(self, linha, conversa):
        try:
            d = json.loads(linha)
            escolhido = d["type"] == "custom-title"
            titulo = d["customTitle" if escolhido else "aiTitle"].strip()
        except (ValueError, KeyError, TypeError, AttributeError):
            return
        if titulo and (escolhido or not self.titulos.get(conversa, (False,))[0]):
            self.titulos[conversa] = (escolhido, titulo)

    def juntar(self, linha, sessao, agora, conversa):
        try:
            d = json.loads(linha)
            if d["type"] != "assistant":
                return
            u, modelo, quando = d["message"]["usage"], d["message"].get("model") or "?", d["timestamp"]
            escritos = int(u.get("output_tokens") or 0)
            tokens = escritos + sum(int(u.get(c) or 0) for c in (
                "input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"))
            instante = datetime.fromisoformat(quando.replace("Z", "+00:00")).timestamp()
            onde = projeto(d.get("cwd") or "")
        except (ValueError, KeyError, TypeError, AttributeError):
            return
        dia = quando[:10]                       # o Claude Code também separa os dias em UTC
        self.dias[dia][modelo] += tokens
        if sessao:
            self.sessoes[sessao] = min(self.sessoes.get(sessao, dia), dia)
        if instante > agora - JANELA:
            self.recentes.append((instante, tokens, escritos, d.get("sessionId"), conversa, onde))
        if instante > agora - 2 * AUTONOMIA * 60:
            self.minutos[int(instante // 60)] += tokens
        self.conversas[conversa].setdefault(onde, Counter())[dia] += tokens

    def energia(self, agora, total):
        """O armazém enche com os tokens que chegam e esvazia com a luz da cidade."""
        gasto = max(1, total / BLOCO) * GASTO_POR_BLOCO
        cabem, guardados, antes = gasto * AUTONOMIA, 0, 0
        for minuto in [m for m in self.minutos if m < agora / 60 - 2 * AUTONOMIA]:
            del self.minutos[minuto]
        for minuto, tokens in sorted(self.minutos.items()):
            guardados = min(cabem, max(0, guardados - gasto * (minuto - antes)) + tokens)
            antes = minuto
        guardados = max(0, guardados - gasto * max(0, agora / 60 - antes))
        return {"guardados": round(guardados), "cabem": round(cabem), "gasto": round(gasto)}

    def por_projeto(self):
        """(projetos, conversas sem projeto, obras). As obras são [dia, nome, solta, tokens], por ordem."""
        projetos, soltas, obras = {}, {}, Counter()
        ativos = {(r[4], r[5]) for r in self.recentes}
        for conversa, partes in self.conversas.items():
            # O que foi feito em pastas temporárias conta para o projeto principal da conversa.
            principal = max((p for p in partes if p), key=lambda p: sum(partes[p].values()), default=None)
            for onde, dias in partes.items():
                tokens, dia = sum(dias.values()), max(dias)
                nome, lista = onde or principal, projetos
                if not nome:
                    nome, lista = self.titulos.get(conversa, (False, "Sem título"))[1], soltas
                p = lista.setdefault(nome, {"nome": nome, "tokens": 0, "ultimo": dia, "aAndar": False, "sessoes": set()})
                p["tokens"] += tokens
                p["ultimo"] = max(p["ultimo"], dia)
                p["aAndar"] |= (conversa, onde) in ativos
                p["sessoes"].add(conversa)
                for d, n in dias.items():
                    obras[d, nome, lista is soltas] += n
        return *(sorted(({**p, "sessoes": len(p["sessoes"])} for p in lista.values() if p["tokens"]),
                        key=lambda p: -p["tokens"]) for lista in (projetos, soltas)), obras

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
            projetos, soltas, obras = self.por_projeto()
            energia = self.energia(agora, sum(modelos.values()))
        dias = {d: n for d, n in sorted(dias.items()) if n}
        atual, maior = sequencias(dias, hoje)
        minutos = JANELA / 60
        # Dias de que o Claude Code já apagou registos: sabe-se quanto se gastou, mas não em quê.
        for dia, n in dias.items():
            perdidos = n - sum(t for (d, _, _), t in obras.items() if d == dia)
            if perdidos > 0:
                obras[dia, "Bairro antigo", True] += perdidos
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
            "projetos": projetos,
            "soltas": soltas,
            "obras": [[*o, n] for o, n in sorted(obras.items()) if n],
            "energia": energia,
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
