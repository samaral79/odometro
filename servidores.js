// A sala dos servidores, no prédio da Anthropic. No meio está o Clawd, e o Clawd é o Claude:
// trabalha quando o Claude está a trabalhar, dorme quando ele para, e cada sessão aberta é um Clawd pequenino.

import { FACHADAS, Mundo, OURO } from './blocos.js'
import { sementeDe } from './planta.js'
import { escreverTexto, larguraTexto } from './fabrica.js'

const X = 60, Y = 46, PAREDE = 12
// O Clawd visto de frente, de cima para baixo: corpo, olhos, braços e quatro pernas.
const CLAWD = ['..############..', '..##.######.##..', '################', '..############..', '...#.#....#.#...']
const OLHOS = [4, 11]
const BARRO = [217, 119, 87]
const ESCURO = [26, 22, 22]
const S = 1.75                                            // blocos por cada píxel do Clawd grande
const GIGANTE = { x: 14, y: 18, l: 32, c: 12 }      // o espaço que o Clawd grande ocupa no chão
const TECLADO = { x: 18, y: 31, l: 24, c: 3 }
const VOLTA = { x0: 12, y0: 13, x1: 48, y1: 36.5 }        // por onde andam os Clawds pequenos
const PEQUENO = .36                                       // blocos por píxel de um Clawd pequeno
export const POR_ARMARIO = 1e8                            // tokens que cada armário representa

/** Os armários, pela ordem em que aparecem: primeiro ao fundo, depois dos lados e por fim à frente. */
const ARMARIOS = (() => {
  const l = []
  for (const y of [3, 7]) for (let x = 3; x <= 54; x += 3) l.push([x, y])
  for (const y of [14, 18, 22, 26, 30]) for (const x of [1, 4, 7, 51, 54, 57]) l.push([x, y])
  for (const y of [38, 42]) for (let x = 3; x <= 54; x += 3) l.push([x, y])
  return l
})()

// Os cabos no chão levam os tokens dos armários até ao Clawd.
const CABOS = [
  [[2, 11.5], [12, 11.5], [12, 24], [14, 24]],
  [[58, 11.5], [48, 11.5], [48, 24], [46, 24]],
  [[2, 37.3], [30, 37.3], [30, 34]],
  [[58, 37.3], [30, 37.3], [30, 34]],
].map(pontos => ({ pontos, comprido: pontos.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pontos[i][0], p[1] - pontos[i][1]), 0) }))

function ao(cabo, s) {
  for (let i = 1; i < cabo.pontos.length; i++) {
    const [a, b] = [cabo.pontos[i - 1], cabo.pontos[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (s <= l) return [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]
    s -= l
  }
  return cabo.pontos.at(-1)
}

const corridas = linha => {
  const r = []
  for (let i = 0; i < linha.length; i++) if (linha[i] === '#' && linha[i - 1] !== '#') { let j = i; while (linha[j] === '#') j++; r.push([i, j]) }
  return r
}

/**
 * O Clawd, desenhado em píxeis e virado para quem vê, como uma figura de papel com espessura.
 * Fica de pé no ponto (x, y, z); `k` é a largura de cada píxel em blocos. Como no Claude Code, cada píxel é o dobro de alto. Devolve o retângulo que ocupa no ecrã.
 * `olhos` é 'abertos', 'fechados' ou 'contentes'; `bracos` levanta os braços; `olhar` desvia os olhos, de -1 a 1.
 */
export function desenharClawd(m, x, y, z, k, { olhos = 'abertos', bracos = [0, 0], olhar = [0, 0], sombra = true } = {}) {
  const g = m.g, P = k * m.q, H = 2 * P, [cx, cy] = m.ponto(x, y, z), e = P * .55, esq = cx - 8 * P
  if (sombra) {
    g.fillStyle = 'rgb(0 0 0 / .22)'
    g.beginPath(); g.ellipse(cx + e / 2, m.ponto(x, y, 0)[1], 8.5 * P, 2.2 * P, 0, 0, 7); g.fill()
  }
  const sitio = (i, r) => [esq + i * P, cy - (5 - r) * H - (r === 2 && (i < 2 || i > 13) ? bracos[i < 2 ? 0 : 1] * H * .5 : 0)]
  const pixel = (a, b, l, h) => g.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(a + l) - Math.round(a)), Math.max(1, Math.round(b + h) - Math.round(b)))
  for (const [dx, dy, cor] of [[e, -e * .55, m.tom(BARRO, .62)], [0, 0, m.tom(BARRO, 1)]]) {               // primeiro o lado, depois a frente
    g.fillStyle = cor
    CLAWD.forEach((linha, r) => { for (let i = 0; i < 16; i++) if (linha[i] === '#' || (r === 1 && OLHOS.includes(i))) { const [a, b] = sitio(i, r); pixel(a + dx, b + dy, P, H) } })
  }
  g.fillStyle = m.tom(BARRO, 1.14)                        // a luz de cima
  pixel(esq + 2 * P, cy - 5 * H, 12 * P, H * .1)
  const [ox, oz] = olhar, alto = olhos === 'fechados' ? .22 : olhos === 'contentes' ? .4 : 1, desce = olhos === 'fechados' ? .62 : 0
  g.fillStyle = 'rgb(26 22 22)'
  for (const i of OLHOS) { const [a, b] = sitio(i, 1); pixel(a + ox * P * .3, b + desce * H - oz * H * .2, P, alto * H) }
  return [esq, cy - 5 * H - e - H, 16 * P + e, 5 * H + e + H]
}

export class Servidores extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.noite = .06
    this.imagens = {}
    this.armarios = 0
    this.maximo = ARMARIOS.length
    this.novos = new Map()            // armário -> quanto falta para acabar de subir
    this.minis = []
    this.nomes = []
    this.presentes = []               // tokens que o Clawd atira: { x, y, z, de, para, t, vida }
    this.teclas = []                  // teclas carregadas: { i, t }
    this.ganhos = []
    this.zs = []
    this.toques = []
    this.bracos = [0, 0]
    this.salto = { z: 0, v: 0 }
    this.contente = this.festa = this.escoa = 0
    this.piscar = 3
    this.fala = null
    this.rato = null
    this.dorme = true
    this.dias = []
    this.conteudos = []               // o que cada armário guarda: { nomes, de, ate, cor }
    this.quente = null                // o armário a aquecer: { i, golpes, vida }
    this.info = null                  // o armário que se abriu: { i, t, texto }
    this.dormentes = []               // os projetos parados, cada um a dormir em cima do seu armário: { nome, i, ocupa }
    this.mimo = false                 // estão a fazer festinhas ao Clawd
  }

  /** Os tokens de sempre, por ordem, divididos pelos armários: cada um sabe de que projetos e dias são os seus. */
  arrumar(obras) {
    const c = []
    let soma = 0
    for (const [dia, nome, , n] of obras) {
      for (let i = Math.floor(soma / POR_ARMARIO), fim = soma + n; i * POR_ARMARIO < fim && i < ARMARIOS.length; i++) {
        const daqui = Math.min(fim, (i + 1) * POR_ARMARIO) - Math.max(soma, i * POR_ARMARIO), a = c[i] ??= { tokens: {}, partes: {}, de: dia, ate: dia }
        a.tokens[nome] = (a.tokens[nome] ?? 0) + daqui
        const k = `${dia}|${nome}`
        a.partes[k] = (a.partes[k] ?? 0) + daqui
        a.ate = dia
      }
      soma += n
    }
    this.conteudos = c.map(a => {
      const nomes = Object.entries(a.tokens).sort((x, y) => y[1] - x[1]).map(([n]) => n)
      const partes = Object.entries(a.partes).map(([k, tokens]) => { const [dia, nome] = k.split('|'); return { dia, nome, tokens } })
      return { nomes, partes, de: a.de, ate: a.ate, cor: FACHADAS[Math.abs(sementeDe(nomes[0])) % FACHADAS.length] }
    })
  }

  /** Um golpe no armário que está a aquecer. Devolve true quando fica frio. */
  arrefecer(i) {
    const q = this.quente
    if (!q || q.i !== i) return false
    q.golpes++
    q.bate = 1
    const [x, y] = ARMARIOS[i]
    this.pulverizar(x + 1, y + 2, 2, [170, 220, 255], 10, 1)
    if (q.golpes < 3) return false
    this.quente = null
    this.pulverizar(x + 1, y + 1, 4, [200, 235, 255], 30, 1.4)
    return true
  }

  abrir(i, texto) { this.info = { i, t: 4, texto } }

  /** O armário de cada projeto é o mais recente onde ele é o principal, ou senão onde aparece. */
  casa(nome) {
    for (const ok of [c => c.nomes[0] === nome, c => c.nomes.includes(nome)]) for (let i = Math.min(this.armarios, this.conteudos.length) - 1; i >= 0; i--) if (ok(this.conteudos[i])) return i
    return -1
  }

  dados({ total, dias, porMinuto, escritos, ativos, obras, projetos = [] }) {
    if (obras.length !== this.obras?.length || total !== this.total) this.arrumar(obras)
    this.obras = obras
    const n = Math.min(ARMARIOS.length, Math.floor(total / POR_ARMARIO))
    if (this.carregado && n > this.armarios) for (let i = this.armarios; i < n; i++) {
      this.novos.set(i, 1)
      this.pulverizar(ARMARIOS[i][0] + 1, ARMARIOS[i][1] + 1, 0, [150, 152, 158], 20, 1.2)
    }
    Object.assign(this, { armarios: n, total, dias, porMinuto, escritos, dorme: !porMinuto, carregado: true })
    // Um Clawd pequenino por cada sessão que está a trabalhar agora.
    const antes = new Map(this.minis.map(m => [m.chave, m]))
    this.minis = ativos.map((nome, i) => {
      const chave = `${nome}#${ativos.slice(0, i).filter(a => a === nome).length}`
      return antes.get(chave) ?? { chave, nome, s: Math.random() * 120, v: .7 + Math.random() * .6, fase: Math.random() * 7, salto: 0 }
    })
    this.nomes = [...new Set(ativos)]
    this.projetos = projetos
    // Os Clawds dos projetos que não estão a trabalhar dormem em cima do armário de cada um.
    const casas = projetos.filter(p => !p.aAndar).map(p => ({ nome: p.nome, i: this.casa(p.nome) })).filter(d => d.i >= 0)
    this.dormentes = casas.map(d => ({ ...d, lado: casas.filter(o => o.i === d.i).indexOf(d) }))
    this.mudou = true
  }

  limites() { return { e: -Y - 1, d: X + 1, c: -PAREDE * 1.12 - 1, b: (X + Y) / 2 + 2 } }

  posMini(m) {
    const { x0, y0, x1, y1 } = VOLTA, a = x1 - x0, b = y1 - y0
    let s = ((m.s % (2 * (a + b))) + 2 * (a + b)) % (2 * (a + b))
    if (s < a) return [x0 + s, y0]
    if ((s -= a) < b) return [x1, y0 + s]
    if ((s -= b) < a) return [x1 - s, y1]
    return [x0, y1 - (s - a)]
  }

  /** Debaixo do rato: o Clawd, um Clawd pequeno, um token no chão ou um armário. */
  procurar(px, py) {
    const n = this.nitidez, x = px * n, y = py * n, dar = (o, a, b, c) => { const [u, v] = this.ponto(a, b, c); return { o, x: u / n, y: v / n } }
    for (const p of this.presentes) if (!p.voa && this.dentro(x, y, p.x - .7, p.y - .7, 0, 1.4, 1.4, 1.6)) return dar({ tipo: 'presente', p }, p.x, p.y, 1.2)
    const em = r => r && x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]
    for (const m of this.minis) { const [a, b] = this.posMini(m); if (em(m.ocupa)) return dar({ tipo: 'mini', m }, a, b, 1.8) }
    for (const d of this.dormentes) if (em(d.ocupa)) { const [a, b] = ARMARIOS[d.i]; return dar({ tipo: 'dormente', d }, a + 1, b + 1, 5.4) }
    for (let i = this.armarios - 1; i >= 0; i--) {
      const [a, b] = ARMARIOS[i]
      if (b > 35 && this.dentro(x, y, a, b, 0, 2, 2, 4)) return dar({ tipo: 'armario', i }, a + 1, b + 1, 4)
    }
    const { x: gx, y: gy, l, c } = GIGANTE
    if (em(this.ocupa)) return dar({ tipo: 'clawd' }, gx + l / 2, gy + c - 4, 14 + this.salto.z)
    for (let i = this.armarios - 1; i >= 0; i--) { const [a2, b] = ARMARIOS[i]; if (this.dentro(x, y, a2, b, 0, 2, 2, 4)) return dar({ tipo: 'armario', i }, a2 + 1, b + 1, 4) }
    return null
  }

  /** Clicaram no Clawd: salta, fica contente e diz qualquer coisa. Cinco cliques seguidos dão festa. */
  tocar(frase) {
    const agora = this.tempo
    this.toques = [...this.toques.filter(t => agora - t < 2.5), agora]
    if (!this.salto.z) this.salto.v = 9
    this.contente = 1.8
    if (this.toques.length >= 5) { this.toques = []; this.festa = 3.5; frase = 'Isto é que é festa!' }
    this.fala = { texto: frase, t: 4 }
    this.mudou = true
  }

  saltarMini(m) { m.salto = 1; m.fala = 2.5 }

  /** O Clawd responde a uma pergunta. `festa` e `mimo` fazem-no dançar ou ficar todo contente. */
  dizer(texto, { festa, coracoes } = {}) {
    this.pensa = false
    this.fala = { texto, t: Math.max(4, texto.length / 11) }
    if (!this.salto.z) this.salto.v = 6
    this.contente = 1.5
    if (festa) this.festa = 3.5
    if (coracoes) for (let k = 0; k < 10; k++) this.zs.push({ texto: '♥', x: 22 + Math.random() * 18, y: 26, z: 12 + Math.random() * 4, t: -Math.random() * .5, coracao: true })
    this.mudou = true
  }

  /** Apanharam um token que o Clawd tinha atirado. */
  /** Um número a subir por cima de um armário. */
  ganharEm(i, texto) { const [x, y] = ARMARIOS[i]; this.ganhos.push({ texto, x, y, z: 4.5, t: 0 }) }

  apanhar(p, texto) {
    this.presentes = this.presentes.filter(o => o !== p)
    this.pulverizar(p.x, p.y, .5, OURO, 18, 1)
    this.ganhos.push({ texto, x: p.x - .5, y: p.y - .5, z: 1, t: 0 })
  }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
    const t = this.tempo, ritmo = this.dorme ? 0 : Math.min(1, .25 + (this.porMinuto ?? 0) / 2e6)
    this.escoa += dt * (1.5 + 6 * ritmo)
    for (const [i, f] of this.novos) f > 0 ? this.novos.set(i, f - dt * 1.5) : this.novos.delete(i)

    // A escrever: as teclas acendem-se ao ritmo dos tokens que o Claude escreve.
    const teclar = this.dorme ? 0 : 1.5 + Math.min(10, (this.escritos ?? 0) / 2500)
    if (Math.random() < dt * teclar) {
      this.teclas.push({ i: Math.floor(Math.random() * TECLADO.l * TECLADO.c), t: .3 })
      this.bracos[this.teclas.length % 2] = 1
    }
    for (const k of this.teclas) k.t -= dt
    this.teclas = this.teclas.filter(k => k.t > 0)
    const festa = this.festa > 0
    this.bracos = this.bracos.map((b, i) => festa ? 1 + Math.sin(t * 14 + i * 3) : Math.max(0, b - dt * 5))

    // Saltos: quando lhe tocam, e muitos quando há festa.
    if (festa) {
      this.festa -= dt
      if (!this.salto.z && this.salto.v <= 0) this.salto.v = 7
      if (Math.random() < dt * 30) this.pulverizar(14 + Math.random() * 32, 18 + Math.random() * 12, 11, [OURO, BARRO, [120, 200, 255], [120, 230, 140]][Math.floor(Math.random() * 4)], 2, 1.6)
      if (Math.random() < dt * 3) this.zs.push({ texto: '♪', x: 16 + Math.random() * 28, y: 30, z: 11, t: 0, nota: true })
    }
    const s = this.salto
    if (s.v || s.z) { s.v -= 28 * dt; s.z = Math.max(0, s.z + s.v * dt); if (!s.z && s.v < 0) s.v = 0 }
    this.contente = Math.max(0, this.contente - dt)
    if (this.fala && (this.fala.t -= dt) <= 0) this.fala = null
    if ((this.piscar -= dt) < -.14) this.piscar = 2.5 + Math.random() * 4

    // A dormir, sobem Zzz. Acordado, de vez em quando atira um token para o chão.
    if (this.dorme && Math.random() < dt * .9) this.zs.push({ texto: Math.random() < .3 ? 'Z' : 'z', x: 34 + Math.random() * 4, y: 26, z: 15, t: 0 })
    for (const z of this.zs) z.t += dt / 2.6
    this.zs = this.zs.filter(z => z.t < 1)
    if (!this.dorme && this.presentes.length < 3 && Math.random() < dt / 11) {
      const lados = [[16 + Math.random() * 28, 35.2 + Math.random() * 1.6], [11 + Math.random() * 2, 16 + Math.random() * 18], [47 + Math.random() * 2, 16 + Math.random() * 18]]
      const para = lados[Math.floor(Math.random() * 3)]
      this.presentes.push({ de: [30, 26, 11], para, x: 30, y: 24, z: 11, t: 0, voa: true, vida: 10 })
      this.bracos = [1.6, 1.6]
    }
    for (const p of this.presentes) {
      if (p.voa) {
        p.t += dt / .9
        const f = Math.min(1, p.t)
        p.x = p.de[0] + (p.para[0] - p.de[0]) * f
        p.y = p.de[1] + (p.para[1] - p.de[1]) * f
        p.z = p.de[2] * (1 - f) + Math.sin(f * Math.PI) * 6
        if (f === 1) { p.voa = false; p.z = 0; this.pulverizar(p.x, p.y, .2, OURO, 6, .6) }
      } else {
        p.vida -= dt
        p.z = Math.abs(Math.sin(this.tempo * 3 + p.de[0])) * .25
      }
    }
    this.presentes = this.presentes.filter(p => p.vida > 0)
    for (const m of this.minis) {
      m.s += dt * m.v * (this.dorme ? .4 : 1)
      m.salto = Math.max(0, m.salto - dt * 1.6)
      if (m.fala) m.fala = Math.max(0, m.fala - dt)
    }
    // De vez em quando um armário aquece. Arrefece sozinho, mas quem o arrefecer primeiro ganha tokens.
    if (!this.dorme && !this.quente && this.armarios && Math.random() < dt / 35) {
      this.quente = { i: Math.floor(Math.random() * this.armarios), golpes: 0, vida: 30, bate: 0 }
      if (!this.fala) this.fala = { texto: `O armário ${this.quente.i + 1} está a aquecer!`, t: 3 }
    }
    if (this.quente) {
      const q = this.quente, [x, y] = ARMARIOS[q.i]
      q.bate = Math.max(0, q.bate - dt * 5)
      if ((q.vida -= dt) <= 0) this.quente = null
      else if (Math.random() < dt * 6) this.pulverizar(x + .5 + Math.random(), y + 1, 4.2, [90, 90, 96], 1, .5)
    }
    if (this.info && (this.info.t -= dt) <= 0) this.info = null
    for (const d of this.dormentes) {
      if (d.acordado > 0) d.acordado -= dt
      else if (Math.random() < dt * .05) { const [x, y] = ARMARIOS[d.i]; this.zs.push({ texto: 'z', x: x + .6, y: y + 1, z: 5.6, t: 0 }) }
    }
    // Festinhas: corações a subir e o Clawd todo contente.
    if (this.mimo) {
      this.contente = Math.max(this.contente, .4)
      if (Math.random() < dt * 8) this.zs.push({ texto: '♥', x: 22 + Math.random() * 18, y: 26, z: 13 + Math.random() * 2, t: 0, coracao: true })
    }
    for (const g of this.ganhos) g.t += dt / 1.2
    this.ganhos = this.ganhos.filter(g => g.t < 1)
  }

  // -------------------------------------------------------------- desenhar

  sala() {
    const b = []
    for (let z = 0; z < PAREDE + 1; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      if (z === 0) b.push([x, y, 0, 'pedra', 'piso'])
      else if (!x || !y) b.push([x, y, z, z === 1 || z === PAREDE ? 'barro' : 'carvaoLiso'])
    }
    const i = this.montar(b, X, Y, PAREDE + 1), g = i.tela.getContext('2d'), { q, h } = this
    const p = (x, y) => [(x - y + Y) * q, (x + y) * q / 2 + PAREDE * h]
    g.fillStyle = this.tom([40, 42, 50])                  // os cabos, no chão
    for (const { pontos } of CABOS) for (let k = 1; k < pontos.length; k++) {
      const [[a, b2], [c, d]] = [pontos[k - 1], pontos[k]], w = .3
      const [x0, x1, y0, y1] = [Math.min(a, c) - w, Math.max(a, c) + w, Math.min(b2, d) - w, Math.max(b2, d) + w]
      g.beginPath(); for (const v of [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)]) g.lineTo(...v); g.fill()
    }
    return i
  }

  armario(i) {
    const quente = this.quente?.i === i, v = quente ? 'Quente' : this.dorme ? 'Dorme' : String((Math.floor(this.tempo * (1.5 + 5 * Math.min(1, (this.porMinuto ?? 0) / 2e6))) + i * 7) % 3)
    const img = this.imagens[`rack${v}`] ??= this.montar([0, 1, 2, 3].flatMap(z => [[0, 0, z], [1, 0, z], [0, 1, z], [1, 1, z]].map(([x, y]) => [x, y, z, `rack${v}`])), 2, 2, 4)
    const [x, y] = ARMARIOS[i], sobe = this.novos.get(i), treme = quente ? Math.sin(this.tempo * 40) * .06 * (1 + this.quente.bate * 3) : 0
    this.colar(img, x + treme, y - treme, 0, sobe === undefined ? 1 : Math.max(.02, 1 - sobe))
    const c = this.conteudos[i]                           // a etiqueta da cor do projeto que lá está
    if (c && sobe === undefined) this.caixa(x + .25, y + 1.72, 4, 1.5, .28, .06, c.cor)
    if (quente) this.luzir(x + 1, y + 2, 2.4, 4, .45 + Math.sin(this.tempo * 9) * .15)
    for (const d of this.dormentes) if (d.i === i && sobe === undefined) d.ocupa = desenharClawd(this, x + 1 + d.lado * .7, y + 1 + d.lado * .3, 4, .11, { olhos: d.acordado > 0 ? 'abertos' : 'fechados', sombra: false })
  }

  teclado() {
    const { x, y, l, c } = TECLADO
    this.colar(this.imagens.teclado ??= this.montar(Array.from({ length: l * c * 2 }, (_, n) => [n % l, Math.floor(n / l) % c, n >= l * c ? 1 : 0, n >= l * c ? 'tecla' : 'escuro']), l, c, 2), x, y)
    for (const k of this.teclas) this.caixa(x + k.i % l + .1, y + Math.floor(k.i / l) + .1, 1.75, .8, .8, .3, [255, 150, 90], true)
  }

  /** O Clawd grande, no meio da sala: salta, escreve, olha para o rato e dorme. */
  clawd() {
    const { x, y, l, c } = GIGANTE, z = this.salto.z + (this.dorme ? 0 : Math.abs(Math.sin(this.tempo * 6)) * .25)
    let olhar = [Math.sin(this.tempo * .4) * .6, 0]
    const [cx, cy] = this.ponto(x + l / 2, y + c - 4, z + 5)
    if (this.rato) olhar = [Math.max(-1, Math.min(1, (this.rato[0] - cx) / (this.q * 22))), Math.max(-1, Math.min(1, (cy - this.rato[1]) / (this.q * 14)))]
    if (this.pensa) olhar = [Math.sin(this.tempo * 1.5) * .8, 1]
    const olhos = this.dorme && !this.pensa ? 'fechados' : this.contente > 0 || this.festa > 0 ? 'contentes' : this.piscar < 0 ? 'fechados' : 'abertos'
    const respira = this.dorme ? Math.sin(this.tempo * 1.6) * .15 : 0
    this.ocupa = desenharClawd(this, x + l / 2, y + c - 4, z + respira, S, { olhos, olhar, bracos: this.bracos })
  }

  mini(m) {
    const [a, b] = this.posMini(m), salto = m.salto ? Math.sin(m.salto * Math.PI) * 1.6 : 0
    const passo = this.quieto ? 0 : Math.abs(Math.sin(this.tempo * 7 * m.v + m.fase)) * .3
    m.ocupa = desenharClawd(this, a, b, salto + passo, PEQUENO, { olhos: this.dorme ? 'fechados' : 'abertos', bracos: this.dorme ? [0, 0] : [Math.sin(this.tempo * 8 + m.fase) * .6 + .6, Math.cos(this.tempo * 8 + m.fase) * .6 + .6] })
  }

  /** As paredes: à esquerda o total de sempre, ao fundo os tokens de cada dia. */
  paredes() {
    const g = this.g, claro = '#f4f1e6'
    const fundo = (u0, z0) => (u, z) => this.ponto(u0 + u, 1, z)
    const titulo = 'TOKENS POR DIA', lt = .32
    escreverTexto(g, fundo(X / 2 - larguraTexto(titulo) * lt / 2, 0), titulo, lt, 10.9, claro)
    const dias = (this.dias ?? []).slice(-30), maior = Math.max(1, ...dias.map(d => d[1])), passo = 44 / Math.max(1, dias.length)
    dias.forEach(([, n], i) => {
      const x0 = 8 + i * passo, x1 = x0 + passo * .7, z1 = 5.3 + 4.3 * n / maior
      g.fillStyle = i === dias.length - 1 ? `rgb(${OURO.join(' ')})` : this.tom(BARRO)
      g.beginPath(); for (const [a, z] of [[x0, 5.3], [x1, 5.3], [x1, z1], [x0, z1]]) g.lineTo(...this.ponto(a, 1, z)); g.fill()
    })
    const total = (this.total ?? 0).toLocaleString('pt-PT').replace(/\D/g, ' '), ln = .72, lr = .3, rotulo = 'TOKENS NO TOTAL'
    const lado = (l, texto) => (u, z) => this.ponto(1, Y / 2 + larguraTexto(texto) * l / 2 - u, z)
    escreverTexto(g, lado(ln, total), total, ln, 7.6, `rgb(${OURO.join(' ')})`)
    escreverTexto(g, lado(lr, rotulo), rotulo, lr, 10.9, claro)
  }

  desenhar() {
    this.noite = this.dorme ? .32 : .06
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens = {}
    this.mudou = false
    const g = this.g
    g.fillStyle = '#121418'
    g.fillRect(0, 0, this.L, this.A)
    this.colar(this.imagens.sala ??= this.sala(), 0, 0, -1)
    this.paredes()
    g.strokeStyle = 'rgb(255 196 72 / .3)'                // onde vão aparecer os próximos armários
    g.lineWidth = this.nitidez
    g.beginPath()
    for (let i = this.armarios; i < ARMARIOS.length; i++) {
      const [x, y] = ARMARIOS[i]
      const cantos = [[x, y], [x + 2, y], [x + 2, y + 2], [x, y + 2]].map(([a, b]) => this.ponto(a, b))
      cantos.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p))
      g.closePath()
    }
    g.stroke()
    if (!this.dorme) for (const cabo of CABOS) for (let k = 0; k < 4; k++) {               // tokens a correr nos cabos
      const [x, y] = ao(cabo, (this.escoa + k * cabo.comprido / 4) % cabo.comprido)
      this.caixa(x - .22, y - .22, .02, .44, .44, .14, OURO, true)
    }
    const objetos = [
      ...Array.from({ length: this.armarios }, (_, i) => ({ x0: ARMARIOS[i][0], y0: ARMARIOS[i][1], x1: ARMARIOS[i][0] + 2, y1: ARMARIOS[i][1] + 2, desenhar: () => this.armario(i) })),
      { x0: GIGANTE.x, y0: GIGANTE.y, x1: GIGANTE.x + GIGANTE.l, y1: GIGANTE.y + GIGANTE.c, desenhar: () => this.clawd() },
      { x0: TECLADO.x, y0: TECLADO.y, x1: TECLADO.x + TECLADO.l, y1: TECLADO.y + TECLADO.c, desenhar: () => this.teclado() },
      ...this.minis.map(m => { const [a, b] = this.posMini(m); return { x0: a - 1.6, y0: b - .6, x1: a + 1.6, y1: b + .6, desenhar: () => this.mini(m) } }),
      ...this.presentes.filter(p => !p.voa).map(p => ({ x0: p.x - .4, y0: p.y - .4, x1: p.x + .4, y1: p.y + .4, desenhar: () => this.token(p) })),
    ]
    for (const o of this.ordenar(objetos)) o.desenhar()
    for (const p of this.presentes) if (p.voa) this.token(p)
    this.desenharPoeira()
    this.subirGanhos(this.zs.filter(z => !z.nota && !z.coracao), '#d8e6ff', '#1a2030')
    this.subirGanhos(this.zs.filter(z => z.nota), '#ffd468')
    this.subirGanhos(this.zs.filter(z => z.coracao), '#ff7a8a', '#3a1018')
    this.subirGanhos(this.ganhos)
    // O nome de cada sessão por cima do seu Clawd. Quando lhe tocam, aparece num balão.
    const g2 = this.g, n = this.nitidez
    g2.font = `700 ${13 * n}px "Nimbus Sans Narrow", "Arial Narrow", sans-serif`
    g2.textAlign = 'center'
    g2.lineWidth = 4 * n
    g2.strokeStyle = 'rgb(18 20 24 / .85)'
    g2.fillStyle = '#f4f1e6'
    for (const m of this.minis) {
      const [a, b] = this.posMini(m), [u, v] = this.ponto(a, b, 4.6 + (m.salto ? Math.sin(m.salto * Math.PI) * 1.6 : 0))
      if (m.fala) { this.escrever(m.texto ?? m.nome, a, b, 5.6, '#191817', '#f4f1e6'); continue }
      g2.strokeText(m.nome, u, v); g2.fillText(m.nome, u, v)
    }
    if (this.quente && this.info?.i !== this.quente.i) { const [x, y] = ARMARIOS[this.quente.i]; this.escrever(`A aquecer! ${3 - this.quente.golpes}`, x + 1, y + 1, 5.2, '#fff', '#a8321e') }
    if (this.info) { const [x, y] = ARMARIOS[this.info.i]; this.escrever(this.info.texto, x + 1, y + 1, 5.2, '#191817', '#f4f1e6') }
    const cabeca = [GIGANTE.x + GIGANTE.l / 2, GIGANTE.y + GIGANTE.c - 4, 16.5 + this.salto.z]
    if (this.pensa) this.escrever('A pensar' + '.'.repeat(1 + Math.floor(this.tempo * 3) % 3).padEnd(3, ' '), ...cabeca, '#191817', '#f4f1e6')
    else if (this.fala) this.escrever(this.fala.texto, ...cabeca, '#191817', '#f4f1e6', 330)
  }

  token(p) {
    const pisca = !p.voa && p.vida < 2 && Math.floor(p.vida * 8) % 2
    if (pisca) return
    this.luzir(p.x, p.y, p.z + .4, 2.2, .45)
    this.caixa(p.x - .35, p.y - .35, p.z, .7, .7, .7, OURO, true)
  }
}
