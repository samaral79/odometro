#!/usr/bin/env python3
"""Conta-quilómetros de tokens do Claude Code, em http://localhost:7777

Conta como o ecrã Stats do /config: junta o ~/.claude/stats-cache.json, que o Claude Code já
somou, às linhas dos registos dos dias que ainda lá não estão.
Só responde a este PC. Envia somas, nomes de pastas e títulos, nunca o texto das conversas.
"""
import json
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
from collections import Counter, defaultdict, deque
from contextlib import closing
from datetime import date, datetime, timedelta
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORTA = 7777
AQUI = Path(__file__).resolve().parent
CASA = Path.home()
JANELA = 5 * 60  # segundos usados para as velocidades
# Pastas que guardam projetos, mas não são um projeto.
ARMARIOS = {"projects", "projetos", "documents", "documentos", "downloads", "transferências", "desktop",
            "code", "dev", "src", "repos", "git", "github", "workspace"}
PAGINAS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    **{f"/{f}.js": (f"{f}.js", "text/javascript; charset=utf-8") for f in (
        "painel", "estrada", "conducao", "camara", "guardado", "economia", "planta", "minas", "blocos", "cidade", "central", "fabrica", "servidores", "armario", "museu", "subsolo", "motor")},
}

# Muda quando o serviço arranca com ficheiros novos. As páginas abertas veem-no e recarregam-se.
VERSAO = int(max((AQUI / f).stat().st_mtime for f, _ in PAGINAS.values() if (AQUI / f).exists()))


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


def codex(pasta=CASA / ".codex", agora=None):
    """O que o Codex, da OpenAI, já gastou neste computador. None se não houver Codex.

    Lê só números da base de dados dele (conversas, tokens e datas), nunca o que lá se escreveu.
    """
    def versao(f):
        n = f.stem.rpartition("_")[2]
        return int(n) if n.isdigit() else -1
    bases = sorted(Path(pasta).glob("state_*.sqlite"), key=versao)
    if not bases:
        return None
    try:
        with closing(sqlite3.connect(f"{bases[-1].resolve().as_uri()}?mode=ro", uri=True, timeout=1)) as db:
            n, tokens, ultima = db.execute(
                "select count(*), coalesce(sum(tokens_used), 0), max(updated_at) from threads").fetchone()
            modelo = db.execute(
                "select model from threads where model is not null order by updated_at desc limit 1").fetchone()
    except sqlite3.Error:
        return None
    agora = agora or time.time()
    return {
        "conversas": n,
        "tokens": tokens,
        "ultima": time.strftime("%Y-%m-%d", time.localtime(ultima)) if ultima else None,
        "aAndar": bool(ultima and agora - ultima < JANELA),
        "modelo": modelo[0] if modelo else None,
    }


class Contador:
    def __init__(self, registos=CASA / ".claude/projects", cache=CASA / ".claude/stats-cache.json", codex=CASA / ".codex"):
        self.registos, self.cache, self.codex = Path(registos), Path(cache), Path(codex)
        self.tranca = threading.Lock()
        self.guardado = {}
        self.limpar()

    def limpar(self):
        self.lidos = {}                         # ficheiro -> bytes já lidos
        self.dias = defaultdict(Counter)        # dia -> modelo -> tokens
        self.sessoes = {}                       # ficheiro de sessão -> primeiro dia
        self.recentes = deque()                 # (instante, tokens, escritos, sessão, conversa, projeto)
        self.conversas = defaultdict(dict)      # conversa -> projeto ou None -> dia -> tokens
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
        self.conversas[conversa].setdefault(onde, Counter())[dia] += tokens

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
        dias = {d: n for d, n in sorted(dias.items()) if n}
        atual, maior = sequencias(dias, hoje)
        minutos = JANELA / 60
        # Dias de que o Claude Code já apagou registos: sabe-se quanto se gastou, mas não em quê.
        for dia, n in dias.items():
            perdidos = n - sum(t for (d, _, _), t in obras.items() if d == dia)
            if perdidos > 0:
                obras[dia, "Bairro antigo", True] += perdidos
        return {
            "versao": VERSAO,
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
            "codex": codex(self.codex, agora),
        }


class Clawd:
    """Conversa com o Clawd: é o Claude Haiku, pela subscrição de quem usa o Claude Code, a fazer de Clawd.

    Corre o `claude` sem ferramentas, sem MCP, sem as definições nem o CLAUDE.md do utilizador, e sem guardar
    a conversa. Só responde a uma pergunta de cada vez e a poucas por minuto, para não gastar o plano todo.
    """
    POR_MINUTO = 12
    PAPEL = (
        "És o Clawd, a mascote laranja do Claude Code, feito de píxeis. Vives no meio da sala dos servidores "
        "da fábrica de tokens da Anthropic, numa cidade de blocos que cresce com os tokens que o Claude gasta. "
        "Quando o Claude trabalha, tu trabalhas; quando ele para, tu dormes. Fala sempre em português de Portugal, "
        "trata a pessoa por tu, com simpatia e algum humor. A resposta aparece num balão por cima da tua cabeça: "
        "no máximo duas frases curtas, sem listas, sem markdown e sem emojis. Usa só os números que estão abaixo e, "
        "se não souberes alguma coisa, diz que não sabes. Nunca fales de emails, contas nem dados pessoais. "
        "Não consegues fazer nada no computador: só conversar."
    )

    def __init__(self, contador, comando=None):
        self.contador = contador
        self.comando = comando or shutil.which("claude") or str(CASA / ".local/bin/claude")
        self.tranca = threading.Lock()
        self.vezes = deque()
        self.pasta = Path(tempfile.gettempdir()) / "odometro-clawd"     # uma pasta vazia, para não ler nada

    @staticmethod
    def texto(v, maximo):
        return str(v)[:maximo].replace("\n", " ").strip() if isinstance(v, (str, int, float)) else ""

    def factos(self, jogo):
        """O que o Clawd sabe agora. Os números de tokens vêm do servidor; os do jogo vêm da página."""
        d = self.contador.dados()
        recorde = max(d["dias"], key=lambda x: x[1], default=("", 0))
        ativos = [p["nome"] for p in d["projetos"] + d["soltas"] if p["aAndar"]]
        maiores = ", ".join(f'{p["nome"]} ({p["tokens"] / 1e6:.0f} M)' for p in d["projetos"][:5])
        linhas = [
            f"Agora são {time.strftime('%H:%M')} de {d['dia']}.",
            f"Tokens gastos hoje: {d['hoje'] / 1e6:.1f} milhões. Desde sempre: {d['total'] / 1e6:.0f} milhões, "
            f"ou seja {d['total'] / 1e6:.0f} km de viagem.",
            f"O Claude {'está a trabalhar, a ' + format(d['porMinuto'] / 1e6, '.1f') + ' milhões de tokens por minuto' if d['porMinuto'] else 'está parado, por isso estás a dormir'}.",
            f"Sessões abertas agora: {', '.join(ativos) or 'nenhuma'}.",
            f"Recorde: {recorde[0] or 'ainda não há'}, com {recorde[1] / 1e6:.0f} milhões.",
            f"Projetos com mais tokens: {maiores or 'nenhum'}.",
        ]
        for chave, nome in (("cofre", "Tokens no cofre da cidade"), ("habitantes", "Habitantes da cidade"), ("armarios", "Armários de servidores"), ("humor", "Humor das pessoas")):
            if self.texto(jogo.get(chave), 40):
                linhas.append(f"{nome}: {self.texto(jogo.get(chave), 40)}.")
        return "\n".join(linhas)

    def pedido(self, pergunta, historia, jogo):
        """O texto que vai para o Claude: os factos de agora, as últimas falas e a pergunta nova."""
        falas = [f"{'Clawd' if f.get('quem') == 'clawd' else 'Tu'}: {self.texto(f.get('texto'), 300)}" for f in historia[-6:] if isinstance(f, dict)]
        return "\n\n".join(filter(None, [
            "Factos de agora:\n" + self.factos(jogo),
            "Conversa até agora:\n" + "\n".join(falas) if falas else "",
            "Nova mensagem: " + self.texto(pergunta, 300),
        ]))

    def responder(self, pergunta, historia=(), jogo=None):
        """Devolve (código, texto). 429 quando já há uma resposta a caminho ou foram muitas neste minuto."""
        if not self.texto(pergunta, 300):
            return 400, "Escreve qualquer coisa"
        agora = time.time()
        while self.vezes and self.vezes[0] < agora - 60:
            self.vezes.popleft()
        if len(self.vezes) >= self.POR_MINUTO or not self.tranca.acquire(blocking=False):
            return 429, "Calma, estou a pensar"
        self.vezes.append(agora)
        try:
            self.pasta.mkdir(exist_ok=True)
            r = subprocess.run(
                [self.comando, "-p", "--model", "haiku", "--tools", "", "--strict-mcp-config", "--no-session-persistence",
                 "--setting-sources", "", "--output-format", "json", "--system-prompt", self.PAPEL,
                 self.pedido(pergunta, list(historia or []), jogo or {})],
                cwd=self.pasta, capture_output=True, text=True, timeout=60)
            d = json.loads(r.stdout)
            if d.get("is_error") or not d.get("result"):
                return 503, "Agora não consigo falar"
            return 200, d["result"].strip()
        except (OSError, ValueError, subprocess.TimeoutExpired):
            return 503, "Agora não consigo falar"
        finally:
            self.tranca.release()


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
            try:
                return self.enviar(200, tipo, (AQUI / ficheiro).read_bytes())
            except OSError:                             # listado, mas não está na pasta
                pass
        self.enviar(404, "text/plain", b"Nao existe")

    def do_POST(self):
        # Só a própria página pode falar com o Clawd: outro site não consegue mandar este pedido por ela.
        anfitriao = self.headers.get("Host", "")
        if anfitriao.rsplit(":", 1)[0] not in ("localhost", "127.0.0.1") or self.headers.get("Origin") != f"http://{anfitriao}":
            return self.enviar(403, "text/plain", b"So a partir da pagina")
        if self.path.split("?")[0] != "/clawd":
            return self.enviar(404, "text/plain", b"Nao existe")
        if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
            return self.enviar(415, "text/plain", b"So JSON")
        try:
            tamanho = int(self.headers.get("Content-Length", 0))
            if not 0 < tamanho <= 20_000:
                raise ValueError
            d = json.loads(self.rfile.read(tamanho))
            pergunta, historia, jogo = d.get("pergunta"), d.get("historia") or [], d.get("jogo") or {}
            if not isinstance(historia, list) or not isinstance(jogo, dict):
                raise ValueError
        except (ValueError, AttributeError):
            return self.enviar(400, "text/plain", b"Pedido estranho")
        codigo, texto = self.clawd.responder(pergunta, historia, jogo)
        self.enviar(codigo, "application/json", json.dumps({"texto": texto}).encode())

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
    Pedido.clawd = Clawd(Pedido.contador)
    if "--print" in sys.argv:
        print(json.dumps(Pedido.contador.dados(), indent=2))
    else:
        print(f"http://localhost:{PORTA}", flush=True)
        ThreadingHTTPServer(("127.0.0.1", PORTA), Pedido).serve_forever()
