// Por dentro de um armário de servidores. Cada gaveta guarda os tokens de um projeto num dia,
// e o Clawd desse projeto dorme aqui quando não está a trabalhar. Todos os dias há um token esquecido numa gaveta.

import { FACHADAS, Mundo, OURO, ruido } from './blocos.js'
import { escreverTexto, larguraTexto } from './fabrica.js'
import { sementeDe } from './planta.js'
import { desenharClawd } from './servidores.js'

const X = 18, Y = 15, PAREDE = 9
const W = 8, D = 5, AX = 6, AY = 2                        // o armário: largura, fundo e onde está
const GAVETAS = 14
const SAI = 3                                             // quanto sai uma gaveta aberta
const CAMA = { x: 1.5, y: 10, l: 3.4, c: 2.2 }

/** As partes de um armário, por dia. Se forem muitas, as mais antigas juntam-se numa gaveta só. */
function gavetas(partes) {
  const l = [...partes].sort((a, b) => a.dia.localeCompare(b.dia) || b.tokens - a.tokens)
  if (l.length <= GAVETAS) return l
  const velhas = l.splice(0, l.length - GAVETAS + 1)
  return [{ dia: velhas[0].dia, ate: velhas.at(-1).dia, nome: 'Vários', tokens: velhas.reduce((s, p) => s + p.tokens, 0) }, ...l]
}

export class Armario extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.noite = .08
    this.imagens = {}
    this.i = -1
    this.partes = []
    this.saidas = []                  // quanto está aberta cada gaveta, de 0 a SAI
    this.abertas = new Set()
    this.ganhos = []
    this.zs = []
    this.giro = 0
    this.fala = null
    this.acordado = 0
  }

  /** `dorminhoco` é o projeto que dorme aqui, se houver; `esquecido` diz se ainda há um token por encontrar hoje. */
  dados({ i, conteudo, dorminhoco, esquecido, dia, porMinuto }) {
    if (i !== this.i) {
      Object.assign(this, { i, saidas: [], abertas: new Set(), fala: null, acordado: 0 })
      this.imagens = {}
    }
    const partes = gavetas(conteudo?.partes ?? [])
    if (partes.length !== this.partes.length) this.imagens = {}
    Object.assign(this, { partes, conteudo, dorminhoco, esquecido, dia, porMinuto })
    this.H = Math.max(4, partes.length) + 1
    this.escondido = partes.length ? Math.abs(sementeDe(`${dia}|${i}`)) % partes.length : -1
    if (!this.mexida || this.tamanho !== this.H) { this.tamanho = this.H; this.enquadrar() }
    this.mudou = true
  }

  limites() { return { e: -Y - 1, d: X + 1, c: -Math.max(PAREDE, (this.H ?? 4) + 3) * 1.12 - 2, b: (X + Y) / 2 + 2 } }

  gaveta(j) { return { x: AX + 1, y: AY + 1 + (this.saidas[j] ?? 0), z: 1 + j, l: W - 2, c: D - 1, a: .82 } }

  /** Debaixo do rato: o token esquecido, uma gaveta ou o Clawd que dorme aqui. */
  procurar(px, py) {
    const n = this.nitidez, x = px * n, y = py * n, dar = (o, a, b, c) => { const [u, v] = this.ponto(a, b, c); return { o, x: u / n, y: v / n } }
    const j = this.escondido
    if (this.esquecido && this.abertas.has(j) && this.saidas[j] > SAI * .8) {
      const g = this.gaveta(j)
      if (this.dentro(x, y, g.x + 4.4, g.y + 1, g.z + .8, 1.2, 1.2, 1.4)) return dar({ tipo: 'esquecido' }, g.x + 5, g.y + 1.6, g.z + 2)
    }
    const c = this.leito
    if (c && x >= c[0] && x <= c[0] + c[2] && y >= c[1] && y <= c[1] + c[3]) return dar({ tipo: 'dorminhoco' }, CAMA.x + CAMA.l / 2, CAMA.y + 1, 3)
    const ordem = this.partes.map((_, k) => k).sort((a, b) => (this.saidas[b] ?? 0) - (this.saidas[a] ?? 0) || b - a)
    for (const k of ordem) {
      const g = this.gaveta(k)
      if (this.dentro(x, y, g.x, g.y, g.z, g.l, g.c, g.a)) return dar({ tipo: 'gaveta', j: k, parte: this.partes[k] }, g.x + g.l / 2, g.y + g.c, g.z + 1)
    }
    return null
  }

  alternar(j) { this.abertas.has(j) ? this.abertas.delete(j) : this.abertas.add(j); this.mudou = true }

  /** Encontraram o token esquecido. */
  achar(texto) {
    const g = this.gaveta(this.escondido)
    this.esquecido = false
    this.pulverizar(g.x + 5, g.y + 1.6, g.z + 1.4, OURO, 30, 1.3)
    this.ganhos.push({ texto, x: g.x + 4.5, y: g.y + 1, z: g.z + 2, t: 0 })
  }

  /** Acordaram o Clawd que dorme aqui: abre os olhos um bocadinho e diz qualquer coisa. */
  acordar(frase) { this.acordado = 3.5; this.fala = { texto: frase, t: 3.5 } }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
    this.giro += dt * (2 + 10 * Math.min(1, (this.porMinuto ?? 0) / 2e6))
    this.partes.forEach((_, j) => {
      const alvo = this.abertas.has(j) ? SAI : 0, s = this.saidas[j] ?? 0
      this.saidas[j] = s + (alvo - s) * Math.min(1, dt * 9)
    })
    if (this.fala && (this.fala.t -= dt) <= 0) this.fala = null
    this.acordado = Math.max(0, this.acordado - dt)
    if (this.dorminhoco && !this.acordado && Math.random() < dt * .7) this.zs.push({ texto: Math.random() < .3 ? 'Z' : 'z', x: CAMA.x + 2.2, y: CAMA.y + .6, z: 3.4, t: 0 })
    for (const z of this.zs) z.t += dt / 2.4
    this.zs = this.zs.filter(z => z.t < 1)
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
    return this.montar(b, X, Y, PAREDE + 1)
  }

  /** O armário em duas imagens: o fundo, que fica atrás das gavetas, e a frente com o tampo, que fica à frente delas. */
  movel() {
    const H = this.H, fundo = [], frente = []
    for (let z = 0; z <= H + 1; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      if (z === 0) fundo.push([x, y, z, 'escuro'])
      else if (z === H + 1) frente.push([x, y, z, 'carvaoLiso', 'rack0'])
      else if (!y || !x) fundo.push([x, y, z, x ? 'carvaoLiso' : 'rack1'])
      else if (x === W - 1 && y === D - 1) frente.push([x, y, z, 'escuro'])
    }
    return { fundo: this.montar(fundo, W, D, H + 2), frente: this.montar(frente, W, D, H + 2) }
  }

  desenharGaveta(j) {
    const g = this.gaveta(j), p = this.partes[j], cor = FACHADAS[Math.abs(sementeDe(p.nome)) % FACHADAS.length]
    const aberta = (this.saidas[j] ?? 0) > .3
    this.caixa(g.x, g.y, g.z, g.l, g.c, g.a, [56, 58, 64])
    if (aberta) {                                         // o ouro lá dentro: mais tokens, mais ouro
      const maior = Math.max(...this.partes.map(q => q.tokens)), n = 1 + Math.round(5 * p.tokens / maior)
      for (let k = 0; k < n; k++) this.caixa(g.x + .5 + (k % 3) * 1.1, g.y + .5 + Math.floor(k / 3) * 1.2, g.z + g.a, .8, .8, .55, OURO, true)
      if (j === this.escondido && this.esquecido) {
        const sobe = this.quieto ? 0 : Math.sin(this.tempo * 4) * .15
        this.luzir(g.x + 5, g.y + 1.6, g.z + 1.6, 3, .6)
        this.caixa(g.x + 4.6, g.y + 1.2, g.z + g.a + .3 + sobe, .9, .9, .9, [255, 230, 120], true)
      }
    }
    this.caixa(g.x + .2, g.y + g.c - .02, g.z + g.a - .16, 1.6, .06, .12, cor)                  // a etiqueta do projeto
    this.caixa(g.x + 2.4, g.y + g.c, g.z + .3, 1.4, .1, .14, [200, 204, 208])                   // o puxador
    for (let k = 0; k < 3; k++) {                         // luzinhas
      const acesa = !this.quieto && ruido(j, k, Math.floor(this.tempo * 4 + j), 2) < .6
      this.caixa(g.x + g.l - 1.4 + k * .4, g.y + g.c, g.z + .34, .22, .06, .14, acesa ? [[80, 224, 110], [90, 170, 255], [255, 170, 60]][k] : [40, 44, 48], acesa)
    }
  }

  /** As ventoinhas no tampo giram mais depressa quando o Claude está a trabalhar. */
  ventoinhas() {
    const g = this.g, z = this.H + 2
    for (const [cx, cy] of [[AX + 2.2, AY + 2.5], [AX + 5.2, AY + 2.5]]) {
      g.fillStyle = 'rgb(18 20 24)'
      g.beginPath()
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; g.lineTo(...this.ponto(cx + Math.cos(a) * 1.25, cy + Math.sin(a) * 1.25, z)) }
      g.fill()
      g.fillStyle = this.tom([150, 154, 160])
      for (let p = 0; p < 4; p++) {
        const a = this.giro + p * Math.PI / 2
        g.beginPath()
        for (const [r, d] of [[.2, -.18], [1.1, -.32], [1.1, .32], [.2, .18]]) g.lineTo(...this.ponto(cx + Math.cos(a + d) * r, cy + Math.sin(a + d) * r, z + .02))
        g.fill()
      }
    }
  }

  desenharCama() {
    const { x, y, l, c } = CAMA
    this.caixa(x, y, 0, l, c, .5, [110, 74, 44])
    this.caixa(x + .1, y + .1, .5, l - .2, c - .2, .3, [120, 150, 210])
    this.caixa(x + .2, y + .3, .8, .8, c - .6, .25, [240, 238, 230])
    if (!this.dorminhoco) { this.leito = null; return }
    this.leito = desenharClawd(this, x + l / 2 + .3, y + c / 2, .8, .2, { olhos: this.acordado ? 'abertos' : 'fechados', bracos: this.acordado && !this.quieto ? [Math.max(0, Math.sin(this.tempo * 8)) * 1.4, 0] : [0, 0] })
  }

  desenhar() {
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens = {}
    this.mudou = false
    const g = this.g
    g.fillStyle = '#121418'
    g.fillRect(0, 0, this.L, this.A)
    this.colar(this.imagens.sala ??= this.sala(), 0, 0, -1)
    const titulo = `ARMARIO ${this.i + 1}`, l = .3
    escreverTexto(g, (u, z) => this.ponto(1, Y / 2 + larguraTexto(titulo) * l / 2 - u, z), titulo, l, 6.6, `rgb(${OURO.join(' ')})`)
    if (!this.partes.length) { this.escrever('Este armário ainda está vazio', AX + W / 2, AY + D / 2, 2, '#191817', '#f4f1e6'); return }
    const m = this.imagens.movel ??= this.movel()
    this.colar(m.fundo, AX, AY)
    const abertas = this.partes.map((_, j) => j).filter(j => (this.saidas[j] ?? 0) > .05)
    for (let j = 0; j < this.partes.length; j++) if (!abertas.includes(j)) this.desenharGaveta(j)
    this.colar(m.frente, AX, AY)
    this.ventoinhas()
    for (const j of abertas) this.desenharGaveta(j)
    this.desenharCama()
    this.desenharPoeira()
    this.subirGanhos(this.zs, '#d8e6ff', '#1a2030')
    this.subirGanhos(this.ganhos)
    if (this.fala) this.escrever(this.fala.texto, CAMA.x + CAMA.l / 2, CAMA.y + 1, 3.4, '#191817', '#f4f1e6')
  }
}
