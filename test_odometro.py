import json
import tempfile
import time
import unittest
from datetime import datetime, timezone
from pathlib import Path

from odometro import CASA, Contador, codex, nome_modelo, projeto, sequencias

AGORA = datetime(2026, 12, 8, 12, tzinfo=timezone.utc).timestamp()


def linha(saida, cache=1000, quando="2026-12-08T11:58:00.000Z", modelo="claude-opus-5-5", sessao="s1", pasta="/tmp"):
    return json.dumps({"type": "assistant", "timestamp": quando, "sessionId": sessao, "cwd": str(pasta), "message": {
        "model": modelo, "usage": {"output_tokens": saida, "input_tokens": 1, "cache_read_input_tokens": cache}}}) + "\n"


class Testes(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        p = Path(tmp.name)
        (p / "r/x/subagents").mkdir(parents=True)
        self.reg, self.sub, self.cache = p / "r/a.jsonl", p / "r/x/subagents/b.jsonl", p / "cache.json"
        self.c = Contador(p / "r", self.cache)

    def test_conta_todas_as_linhas(self):
        self.reg.write_text(linha(5) + linha(5) + linha(9, sessao="s2"))
        self.sub.write_text(linha(1))
        d = self.c.dados(AGORA)
        self.assertEqual(d["total"], 1006 * 2 + 1010 + 1002)
        self.assertEqual(d["hoje"], d["total"])
        self.assertEqual((d["porMinuto"], d["escritosPorMinuto"]), (round(d["total"] / 5), 4))
        self.assertEqual((d["aAndar"], d["sessoes"]), (2, 1))
        self.assertEqual(self.c.dados(AGORA + 600)["porMinuto"], 0)

    def test_so_le_o_que_e_novo(self):
        inteira, nova = linha(5), linha(6)
        self.reg.write_text(inteira + nova[:20])
        self.assertEqual(self.c.dados(AGORA)["total"], 1006)
        self.reg.write_text(inteira + nova)
        self.assertEqual([self.c.dados(AGORA)["total"] for _ in range(2)], [2013, 2013])
        self.reg.write_text(inteira)
        self.assertEqual(self.c.dados(AGORA)["total"], 1006)

    def test_junta_a_cache_sem_contar_dias_duas_vezes(self):
        self.reg.write_text(linha(5, quando="2026-12-07T10:00:00.000Z") + linha(5))
        self.cache.write_text(json.dumps({
            "lastComputedDate": "2026-12-07", "totalSessions": 45,
            "modelUsage": {"claude-haiku-5-5": {"outputTokens": 7, "cacheReadInputTokens": 5000}},
            "dailyModelTokens": [{"date": "2026-12-07", "tokensByModel": {"claude-haiku-5-5": 5007}}]}))
        d = self.c.dados(AGORA)
        self.assertEqual((d["total"], d["hoje"], d["sessoes"]), (5007 + 1006, 1006, 45))
        self.assertEqual(d["dias"], [("2026-12-07", 5007), ("2026-12-08", 1006)])
        self.assertEqual((d["modelo"], d["seguidos"]), ("Haiku 5.5", 2))
        self.cache.write_text("{")
        self.assertEqual(self.c.dados(AGORA)["total"], 5007 + 1006)

    def test_lixo_e_vazio(self):
        self.assertEqual((self.c.dados(AGORA)["total"], self.c.dados(AGORA)["modelo"]), (0, None))
        self.reg.write_text('{"usage"\n{"usage":1}\n[]\n"usage"\n' + linha(5))
        self.assertEqual(self.c.dados(AGORA)["total"], 1006)

    def test_pasta_para_projeto(self):
        casa = self.cache.parent
        for pasta, nome in {"Projects/perseid/app": "perseid", "grao": "grao", "Documents/Projects/x": "x",
                            "": None, "Projects": None, ".config/Claude/scratch": None, "../fora": None}.items():
            self.assertEqual(projeto(str(casa / pasta), casa), nome, pasta)
        copia = casa / "Projects/orbit-wt/claude-2"
        (copia / "src").mkdir(parents=True)
        (copia / ".git").write_text(f"gitdir: {casa}/Projects/orbit/.git/worktrees/claude-2\n")
        self.assertEqual(projeto(str(copia / "src"), casa), "orbit")

    def test_projetos_e_conversas_soltas(self):
        titulo = lambda tipo, campo, t: json.dumps({"type": tipo, campo: t}) + "\n"
        r = self.cache.parent / "r/p"
        (r / "um/subagents").mkdir(parents=True)
        (r / "um.jsonl").write_text(linha(5, pasta=CASA / "Projects/nao-existe/a") + linha(5, pasta="/tmp/x"))
        (r / "um/subagents/z.jsonl").write_text(linha(5, pasta="/tmp/y"))
        (r / "dois.jsonl").write_text(linha(5, quando="2026-12-01T10:00:00.000Z") + titulo("custom-title", "customTitle", "PCBs")
                                      + titulo("ai-title", "aiTitle", "Outro"))
        (r / "tres.jsonl").write_text(linha(0, cache=1) + titulo("ai-title", "aiTitle", None))
        d = self.c.dados(AGORA)
        self.assertEqual(d["projetos"], [
            {"nome": "nao-existe", "tokens": 3 * 1006, "ultimo": "2026-12-08", "aAndar": True, "sessoes": 1}])
        self.assertEqual([(s["nome"], s["tokens"], s["aAndar"]) for s in d["soltas"]], [("PCBs", 1006, False), ("Sem título", 2, True)])
        self.assertEqual(sum(p["tokens"] for p in d["projetos"] + d["soltas"]), d["total"])

    def test_obras_somam_o_total(self):
        self.reg.write_text(linha(5, pasta=CASA / "Projects/x", quando="2026-12-06T10:00:00.000Z") + linha(5, pasta=CASA / "Projects/x"))
        self.cache.write_text(json.dumps({
            "lastComputedDate": "2026-12-07", "modelUsage": {"m": {"outputTokens": 9006}},
            "dailyModelTokens": [{"date": "2026-12-01", "tokensByModel": {"m": 8000}}, {"date": "2026-12-06", "tokensByModel": {"m": 1006}}]}))
        d = self.c.dados(AGORA)
        self.assertEqual(d["obras"], [["2026-12-01", "Bairro antigo", True, 8000], ["2026-12-06", "x", False, 1006], ["2026-12-08", "x", False, 1006]])
        self.assertEqual(sum(o[3] for o in d["obras"]), d["total"])

    def test_codex(self):
        import sqlite3
        with tempfile.TemporaryDirectory() as d:
            self.assertIsNone(codex(Path(d) / "nao-ha"))
            for n, linhas in ((4, [(9, AGORA - 9e5, "velho")]), (5, [(800, AGORA - 86400 * 3, "gpt-a"), (200, AGORA - 60, "gpt-b"), (None, AGORA - 5e5, None)])):
                db = sqlite3.connect(Path(d) / f"state_{n}.sqlite")
                db.execute("create table threads (tokens_used integer, updated_at integer, model text, title text)")
                db.executemany("insert into threads values (?, ?, ?, 'segredo')", linhas)
                db.commit(); db.close()
            c = codex(Path(d), AGORA)                          # lê a base mais recente, a 5
            self.assertEqual((c["conversas"], c["tokens"], c["modelo"], c["aAndar"]), (3, 1000, "gpt-b", True))
            self.assertNotIn("segredo", json.dumps(c))
            (Path(d) / "state_6.sqlite").write_text("isto não é uma base de dados")
            self.assertIsNone(codex(Path(d), AGORA))

    def test_ficheiro_em_falta_responde_404(self):
        from odometro import PAGINAS, Pedido
        enviado = []
        p = Pedido.__new__(Pedido)
        p.headers, p.path = {"Host": "localhost:7777"}, "/falta.js"
        p.enviar = lambda codigo, *_: enviado.append(codigo)
        PAGINAS["/falta.js"] = ("nao-existe.js", "text/javascript")
        try:
            p.do_GET()
        finally:
            del PAGINAS["/falta.js"]
        self.assertEqual(enviado, [404])

    def test_clawd(self):
        from io import BytesIO
        from odometro import Clawd, Pedido

        class Feito:
            def __init__(self, stdout): self.stdout = stdout
        chamadas = []
        clawd = Clawd(self.c, comando="claude-de-mentira")
        import odometro
        real = odometro.subprocess.run
        odometro.subprocess.run = lambda args, **k: chamadas.append(args) or Feito(json.dumps({"result": " Olá! ", "is_error": False}))
        try:
            self.assertEqual(clawd.responder("olá", [{"quem": "clawd", "texto": "Zzz"}], {"cofre": "40 M", "x": "ignorado"}), (200, "Olá!"))
            args = chamadas[0]
            for opcao in ("--tools", "--strict-mcp-config", "--no-session-persistence", "--setting-sources"):
                self.assertIn(opcao, args)
            self.assertEqual(args[args.index("--setting-sources") + 1], "")
            self.assertEqual(args[args.index("--tools") + 1], "")
            pedido = args[-1]
            self.assertIn("Clawd: Zzz", pedido)
            self.assertIn("cofre da cidade: 40 M", pedido)
            self.assertNotIn("ignorado", pedido)
            self.assertEqual(clawd.responder("   ")[0], 400)
            clawd.vezes.extend([time.time()] * Clawd.POR_MINUTO)
            self.assertEqual(clawd.responder("mais uma")[0], 429)
        finally:
            odometro.subprocess.run = real

        # Outro site não pode mandar a página perguntar ao Clawd.
        def post(origem, tipo="application/json", corpo=b'{"pergunta":"ola"}'):
            enviado = []
            p = Pedido.__new__(Pedido)
            p.headers = {"Host": "localhost:7777", "Origin": origem, "Content-Type": tipo, "Content-Length": str(len(corpo))}
            p.path, p.rfile = "/clawd", BytesIO(corpo)
            p.enviar = lambda codigo, *_: enviado.append(codigo)
            p.clawd = type("C", (), {"responder": lambda self, *a: (200, "ok")})()
            p.do_POST()
            return enviado
        self.assertEqual(post("https://exemplo.com"), [403])
        self.assertEqual(post(None), [403])
        self.assertEqual(post("http://localhost:7777", tipo="text/plain"), [415])
        self.assertEqual(post("http://localhost:7777", corpo=b"{"), [400])
        self.assertEqual(post("http://localhost:7777"), [200])

    def test_sequencias_e_nomes(self):
        self.assertEqual(sequencias(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-07"], "2026-12-08"), (1, 3))
        self.assertEqual(sequencias(["2026-12-01"], "2026-12-08"), (0, 1))
        self.assertEqual(nome_modelo("claude-haiku-4-5-20251001"), "Haiku 4.5")


if __name__ == "__main__":
    unittest.main()
