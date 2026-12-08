// O underground, visto de cima: canos, rios e lava por baixo das ruas, e entre eles blocos que se podem partir.

import { Mundo, OURO, ruido } from './blocos.js'
import { largarEm, onde, passear } from './cidade.js'
import { blocosDe, sitioDe } from './minas.js'
import { LADO, PASSO, RUA, acaso, chave, sementeDe } from './planta.js'

const VISTAS = [
  { fundo: '#0d0e12', noite: .38, chao: 'pedregulho', rio: 'esgoto', espuma: [220, 212, 140], bicho: [112, 190, 70] },
  { fundo: '#0a0c16', noite: .46, chao: 'ardosia', rio: 'agua', espuma: [190, 220, 250], bicho: [150, 96, 206] },
  { fundo: '#170a08', noite: .42, chao: 'basalto', rio: 'lava', espuma: [255, 236, 150], bicho: [236, 104, 36] },
]
const ALTO = 5, MAX_BICHOS = 9
const MINERIOS = new Set(['carvao', 'ferro', 'ouro', 'diamante'])
const BRILHA = { ouro: .4, diamante: .55, cristal: .3, bau: .3 }
const textura = (tipo, andar) => MINERIOS.has(tipo) ? `${tipo}${andar}` : tipo === 'madeira' ? 'tronco' : tipo

export class Subsolo extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.celulas = new Map()
    this.ordem = []
    this.andarAtual = 0
    this.partidos = []
    this.vistos = 0               // quantos dos partidos já foram tirados do mapa
    this.lodos = []
    this.gente = []
    this.ratos = []
    this.mineiros = []
    this.bichos = []
    this.ganhos = []              // números a subir: { texto, x, y, z, t }
    this.imagens = new Map()
    this.mira = null              // o alvo debaixo do rato
    this.picada = { id: null, golpes: 0, precisa: 1 }
    this.escoa = 0
  }

  get vista() { return VISTAS[this.andarAtual] }

  /** `cidade` dá o mapa das ruas e `partidos` a lista de blocos já partidos hoje neste andar. */
  dados({ cidade, entupidos, partidos, dia, nivel, andar, mineiros }) {
    this.nivel = nivel
    const mapaNovo = this.ordem.length !== cidade.ordem.length
    if (mapaNovo) {
      this.celulas = new Map(cidade.ordem.map(c => [c.k, { gx: c.gx, gy: c.gy, k: c.k, sorte: c.sorte, gente: [], lodos: [] }]))
      this.ordem = [...this.celulas.values()]
      this.perto = [...this.ordem].sort((a, b) => Math.hypot(a.gx, a.gy) - Math.hypot(b.gx, b.gy))
      const uma = () => this.perto[Math.floor(Math.random() * this.perto.length * .7)]
      this.gente = Array.from({ length: 12 }, () => largarEm(this.nascer({ faixa: Math.random() < .5 ? .5 : RUA + .5, obreiro: true }), uma()))
      this.ratos = Array.from({ length: 30 }, () => largarEm({ eixo: Math.random() < .5 ? 'x' : 'y', faixa: Math.random() < .5 ? .7 : RUA + .3, sentido: 1, v: 2 + Math.random() * 3, rato: true }, uma()))
      this.mineiros = []
      if (!this.mexida) this.enquadrar()
    }
    if (mapaNovo || andar !== this.andarAtual || dia !== this.dia || partidos.length < this.vistos) {
      Object.assign(this, { andarAtual: andar, dia, vistos: 0, mira: null, bichos: [] })
      this.imagens.clear()
      for (const c of this.ordem) Object.assign(c, { blocos: null, foram: new Set(), sujo: true })
    }
    for (; this.vistos < partidos.length; this.vistos++) {
      const [k, id] = partidos[this.vistos].split(':'), c = this.celulas.get(k)
      if (!c) continue
      c.foram.add(id)
      if (c.blocos) c.blocos = c.blocos.filter(b => b.id !== id)
      c.sujo = true
    }
    while (this.mineiros.length < mineiros) this.empregar(this.mineiros.length)
    const antes = new Map(this.lodos.map(l => [l.id, l]))
    this.lodos = andar ? [] : entupidos.map(id => antes.get(id) ?? this.entupir(id))
    this.mudou = true
  }

  entupir(id) {
    const r = acaso(sementeDe(`lodo${id}`) * 31 + 11), c = this.perto[Math.floor(r() * this.perto.length * .6)], d = RUA + 1 + Math.floor(r() * 6), aoX = r() < .5
    return { especie: 'lodo', id, c, x: c.gx * PASSO + (aoX ? d : 1.5), y: c.gy * PASSO + (aoX ? 1.5 : d), z: -.3 }
  }

  /** Um mineiro fica a picar a parede da frente de um monte, do lado da rua. */
  empregar(i) {
    const c = this.perto[(i * 3 + 2) % this.perto.length], rua = this.celulas.get(chave(c.gx + 1, c.gy)) ?? c
    this.mineiros.push(this.nascer({ obreiro: true, parado: true, mineiro: true, eixo: 'y', sentido: 1, linha: rua.gx, faixa: .6, pos: rua.gy * PASSO + RUA + 2 + i % 4, c: rua }))
  }

  limites() {
    let e = 0, d = 0, c = 0, b = 0
    for (const { gx, gy } of this.ordem) {
      if (!this.tudo && (Math.abs(gx) > 1 || Math.abs(gy) > 1)) continue        // começa-se perto, no meio
      const x = gx * PASSO, y = gy * PASSO
      e = Math.min(e, x - y - PASSO); d = Math.max(d, x + PASSO - y); c = Math.min(c, (x + y) / 2); b = Math.max(b, (x + y) / 2 + PASSO)
    }
    return { e: e - 2, d: d + 2, c: c - 3, b: b + 4 }
  }

  blocos(c) { return c.blocos ??= blocosDe(this.andarAtual, this.dia, c.k).filter(b => !c.foram.has(b.id)) }

  /** O que está debaixo do rato. Primeiro os bichos e os entupimentos, depois o bloco da frente. */
  procurar(px, py) {
    const n = this.nitidez, x = px * n, y = py * n
    const dar = (o, a, b, c) => { const [u, v] = this.ponto(a, b, c); return { o, x: u / n, y: v / n } }
    for (const o of this.bichos) { const [a, b] = onde(o); if (this.dentro(x, y, a - .7, b - .7, -.2, 1.4, 1.4, 1.6)) return dar(o, a, b, 1.5) }
    for (const o of this.lodos) if (this.dentro(x, y, o.x - .1, o.y - .1, o.z, 1.2, 1.2, 1.2)) return dar(o, o.x + .5, o.y + .5, 1)
    for (let i = this.ordem.length - 1; i >= 0; i--) {
      const c = this.ordem[i], a = c.gx * PASSO + RUA, b = c.gy * PASSO + RUA
      if (!this.dentro(x, y, a, b, 0, LADO, LADO, ALTO)) continue
      const blocos = this.blocos(c)
      for (let j = blocos.length - 1; j >= 0; j--) {
        const p = blocos[j]
        if (this.dentro(x, y, a + p.x, b + p.y, p.z, 1, 1, 1)) return dar({ especie: 'bloco', id: `${c.k}:${p.id}`, tipo: p.tipo, x: a + p.x, y: b + p.y, z: p.z }, a + p.x, b + p.y, p.z + 1)
      }
    }
    return null
  }

  corDe(o) { return o.especie === 'bicho' ? this.vista.bicho : o.especie === 'lodo' ? [112, 120, 52] : { ouro: OURO, diamante: [110, 230, 226], ferro: [222, 180, 150], carvao: [50, 50, 54], bau: [176, 116, 52], cristal: [186, 130, 236], cogumelo: [200, 60, 50], terra: [134, 96, 67], musgo: [92, 124, 66] }[o.tipo] ?? [120, 120, 126] }

  /** Dá um golpe num alvo que aguenta `precisa`. Devolve true quando se parte. */
  bater(o, precisa) {
    if (this.picada.id !== o.id) this.picada = { id: o.id, golpes: 0, precisa }
    const p = this.picada, [x, y, z] = o.especie === 'bicho' ? [...onde(o), .6] : [o.x + .5, o.y + .5, o.z + .8], parte = ++p.golpes >= precisa
    p.bate = 1
    this.mudou = true
    this.pulverizar(x, y, z, this.corDe(o), parte ? 22 : 5, parte ? 1.2 : .8)
    if (!parte) return false
    this.picada = { id: null, golpes: 0, precisa: 1 }
    if (o.especie === 'bicho') this.bichos = this.bichos.filter(b => b !== o)
    return true
  }

  ganhar(texto, o) { const [x, y] = o.especie === 'bicho' ? onde(o) : [o.x, o.y]; this.ganhos.push({ texto, x, y, z: (o.z ?? 0) + 1, t: 0 }) }

  andar(dt) {
    this.tempo += dt
    this.escoa += dt * (this.andarAtual === 2 ? .5 : this.andarAtual ? 2 : .4 + 1.8 * this.nivel)
    this.andarPoeira(dt)
    for (const e of [...this.gente, ...this.ratos, ...this.bichos]) passear(e, dt, this.celulas)
    if (this.picada.bate > 0) this.picada.bate -= dt * 6
    for (const g of this.ganhos) g.t += dt / 1.3
    this.ganhos = this.ganhos.filter(g => g.t < 1)
    for (const m of this.mineiros) if (Math.random() < dt * 1.6) { const [x, y] = onde(m); this.pulverizar(x - .7, y, 1, this.corDe({ tipo: Math.random() < .3 ? 'ouro' : 'x' }), 3, .6) }
    if (this.bichos.length < MAX_BICHOS && Math.random() < dt / (this.bichos.length < 6 ? .8 : 8)) {
      const c = this.aVista?.[Math.floor(Math.random() * this.aVista.length)]
      if (c) this.bichos.push(largarEm({ especie: 'bicho', id: `b${this.tempo}`, eixo: Math.random() < .5 ? 'x' : 'y', faixa: 2, sentido: Math.random() < .5 ? 1 : -1, v: .8 + Math.random(), fase: Math.random() * 7, carro: false }, c))
    }
  }

  // -------------------------------------------------------------- desenhar

  chao(v) {
    const nome = `chao${v}`
    let i = this.imagens.get(nome)
    if (i) return i
    const b = [], r = acaso(v + 40), { chao, rio } = this.vista
    for (let z = 0; z < 2; z++) for (let y = 0; y < PASSO; y++) for (let x = 0; x < PASSO; x++) b.push([x, y, z, chao, x === 1 || x === 2 || y === 1 || y === 2 ? rio : r() < .08 ? ['terra', 'musgo', 'cinza'][this.andarAtual] : chao])
    this.imagens.set(nome, i = this.montar(b, PASSO, PASSO, 2))
    return i
  }

  lago() {
    let i = this.imagens.get('lago')
    if (!i) this.imagens.set('lago', i = this.montar(Array.from({ length: 16 }, (_, n) => [n % 4, n >> 2, 0, this.vista.rio]), 4, 4, 1))
    return i
  }

  pintar(c) {
    const blocos = this.blocos(c), ha = new Set(blocos.map(b => b.id))
    c.imagem = this.montar(blocos.map(b => [b.x, b.y, b.z, textura(b.tipo, this.andarAtual)]), LADO, LADO, ALTO, c.imagem?.tela)
    const g = c.imagem.tela.getContext('2d'), { q, h } = this
    for (const b of blocos) {                             // o brilho fica já na imagem, só no que se vê
      if (!BRILHA[b.tipo] || (ha.has(`${b.x}${b.y}${b.z + 1}`) && ha.has(`${b.x + 1}${b.y}${b.z}`) && ha.has(`${b.x}${b.y + 1}${b.z}`))) continue
      const r = (b.tipo === 'diamante' ? 2.4 : 1.8) * q
      g.globalAlpha = BRILHA[b.tipo]
      g.drawImage(this.ouro, (b.x - b.y + LADO) * q - r, (b.x + b.y + 1.2) * q / 2 + (ALTO - b.z - .6) * h - r, r * 2, r * 2)
    }
    g.globalAlpha = 1
    c.lago = sitioDe(this.andarAtual, c.k) === 'lago'
    c.sujo = false
  }

  rato(e) {
    const [x, y] = onde(e), aoX = e.eixo === 'x', [l, c] = aoX ? [.5, .26] : [.26, .5], s = e.sentido * .32
    this.caixa(x - l / 2, y - c / 2, 0, l, c, .24, [112, 104, 104])
    this.caixa(x + (aoX ? s : 0) - .11, y + (aoX ? 0 : s) - .11, .04, .22, .22, .2, [134, 124, 124])
  }

  bicho(e) {
    const [x, y] = onde(e), p = this.quieto ? 0 : Math.abs(Math.sin(this.tempo * 4 + e.fase)), l = 1.25 - p * .2, a = .8 + p * .3, z = p * .7, cor = this.vista.bicho
    const brilha = this.andarAtual > 0
    if (brilha) this.luzir(x, y, z + .5, 2.6, .35)
    this.caixa(x - l / 2, y - l / 2, z, l, l, a, cor, brilha)
    const olho = (u, v, c, d) => this.caixa(x + u, y + v, z + a * .5, c, d, .24, [20, 22, 26], true)
    olho(-.38, l / 2, .24, .02); olho(.1, l / 2, .24, .02)
    olho(l / 2, -.38, .02, .24); olho(l / 2, .1, .02, .24)
  }

  mineiro(e) {
    const [x, y] = onde(e), t = this.quieto ? .5 : (Math.sin(this.tempo * 6 + e.fase) + 1) / 2
    this.pessoa(e, x, y)
    this.caixa(x - .55, y - .05, .9 + t * .7, .5, .1, .1, [130, 96, 58])
    this.caixa(x - .65, y - .3, .85 + t * .75, .14, .6, .14, [206, 210, 214])
    this.luzir(x, y, 1.6, 2.6, .5)
  }

  desenhar() {
    const v = this.vista, g = this.g, m = PASSO * this.q, t = this.tempo
    this.noite = v.noite
    if (this.paleta.preparar(this.q, this.h, this.noite)) { this.imagens.clear(); for (const c of this.ordem) c.sujo = true }
    this.mudou = false
    g.fillStyle = v.fundo
    g.fillRect(0, 0, this.L, this.A)
    const aVista = this.aVista = this.ordem.filter(c => {
      const [a, b] = this.ponto(c.gx * PASSO + 5, c.gy * PASSO + 5)
      return a > -m && a < this.L + m && b > -m && b < this.A + m
    })
    const prazo = performance.now() + 6
    for (const c of aVista) if (!c.imagem || (c.sujo && !this.mudou)) { this.pintar(c); this.mudou = performance.now() > prazo }
    for (const c of this.ordem) c.gente.length = c.lodos.length = 0
    for (const e of this.andarAtual ? [] : [...this.gente, ...this.ratos]) e.c.gente.push(e)
    for (const e of [...this.mineiros, ...this.bichos]) e.c.gente.push(e)
    for (const o of this.lodos) o.c.gente.push(o)
    for (const c of aVista) this.colar(this.chao(c.sorte % 3), c.gx * PASSO, c.gy * PASSO, -2)
    g.fillStyle = this.andarAtual === 2 ? `rgb(${v.espuma.join(' ')})` : this.tom(v.espuma)      // a corrente, toda de uma vez
    g.beginPath()
    for (const c of aVista) for (let k = 0; k < 4; k++) {
      const x = c.gx * PASSO, y = c.gy * PASSO, p = (this.escoa + k * 2.5) % PASSO, d = 1.3 + k % 2 * .9
      for (const [a, b, l, f] of [[x + p, y + d, .7, .3], [x + d, y + p, .3, .7]]) {
        const [u, w] = this.ponto(a, b), q = this.q
        g.moveTo(u, w); g.lineTo(u + l * q, w + l * q / 2); g.lineTo(u + (l - f) * q, w + (l + f) * q / 2); g.lineTo(u - f * q, w + f * q / 2); g.closePath()
      }
    }
    g.fill()
    const fundura = e => { const [a, b] = e.especie === 'lodo' ? [e.x + .5, e.y + .5] : onde(e); return a + b }
    for (const c of aVista) {
      const x = c.gx * PASSO, y = c.gy * PASSO
      if (c.sorte % 2 && this.andarAtual < 2) {           // archotes no passeio
        this.caixa(x + RUA + .4, y + RUA + .4, 0, .18, .18, 1.1, [130, 96, 58])
        this.caixa(x + RUA + .36, y + RUA + .36, 1.1, .26, .26, .26, [255, 200, 90], true)
        this.luzir(x + RUA + .5, y + RUA + .5, 1.3, 5, .6 + Math.sin(t * 9 + c.sorte) * .05)
      }
      for (const e of c.gente.sort((a, b) => fundura(a) - fundura(b))) {
        if (e.especie === 'lodo') this.bloco('lodo', e.x, e.y, e.z)
        else if (e.especie === 'bicho') this.bicho(e)
        else if (e.rato) this.rato(e)
        else if (e.mineiro) this.mineiro(e)
        else { const [a, b] = onde(e); this.pessoa(e, a, b); this.luzir(a, b, 1.6, 2.6, .5) }
      }
      this.colar(c.imagem, x + RUA, y + RUA)
      if (c.lago) this.colar(this.lago(), x + RUA + 2, y + RUA + 2, -.1)
    }
    if (this.mira) this.apontado(this.mira)
    this.desenharPoeira()
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    for (const o of this.ganhos) {
      const [a, b] = this.ponto(o.x + .5, o.y + .5, o.z), n = this.nitidez
      g.globalAlpha = Math.min(1, 2 - o.t * 2)
      g.font = `700 ${20 * n}px "Nimbus Sans Narrow", "Arial Narrow", sans-serif`
      g.strokeStyle = '#1c1408'
      g.lineWidth = 5 * n
      g.strokeText(o.texto, a, b - (14 + o.t * 46) * n)
      g.fillStyle = '#ffd468'
      g.fillText(o.texto, a, b - (14 + o.t * 46) * n)
    }
    g.globalAlpha = 1
  }

  /** O contorno do que se vai partir, com as rachas dos golpes que já levou. */
  apontado(o) {
    const g = this.g, l = o.especie === 'bicho' ? 1.4 : 1, [x, y, z] = o.especie === 'bicho' ? [onde(o)[0] - .7, onde(o)[1] - .7, 0] : [o.x, o.y, o.z], p = (a, b, c) => this.ponto(x + a * l, y + b * l, z + c * l)
    const linha = (...c) => { g.beginPath(); for (const v of c) g.lineTo(...p(...v)); g.stroke() }
    g.lineJoin = 'round'
    for (const [cor, grosso] of [['rgb(0 0 0 / .8)', 4], ['#fff', 1.6]]) {
      g.strokeStyle = cor
      g.lineWidth = grosso * this.nitidez
      linha([0, 0, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1])
      linha([0, 1, 1], [1, 1, 1], [1, 0, 1])
      linha([1, 1, 1], [1, 1, 0])
    }
    if (this.picada.id !== o.id || !this.picada.golpes) return
    const [a, b] = p(.5, .5, .5), s = Math.max(1, Math.round(this.q / 8))
    g.fillStyle = 'rgb(0 0 0 / .7)'
    for (let i = 0; i < 30 * this.picada.golpes / this.picada.precisa; i++) g.fillRect(Math.round(a + (ruido(i, 1, 2, 3) - .5) * this.q * 1.5), Math.round(b + (ruido(i, 4, 5, 6) - .5) * this.q * 1.2), s * 2, s)
  }
}
