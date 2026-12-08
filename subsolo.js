// O underground: os canos do esgoto passam por baixo das ruas e entre eles há terra, pedra e minério de tokens.

import { Mundo, OURO, ruido } from './blocos.js'
import { largarEm, onde, passear } from './cidade.js'
import { LADO, PASSO, RUA, acaso, sementeDe } from './planta.js'

const GOLPES = 3                                          // cliques para partir um bloco

export class Subsolo extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.noite = .4
    this.celulas = new Map()
    this.ordem = []
    this.alvos = []               // { tipo: 'lodo' ou 'minerio', id, x, y, z, c, golpes }
    this.gente = []
    this.ratos = []
    this.imagens = new Map()
  }

  /** `cidade` dá o mapa das ruas, `entupidos` os entupimentos e `minerios` o que falta apanhar hoje. */
  dados({ cidade, entupidos, minerios, dia, nivel }) {
    this.nivel = nivel
    if (this.ordem.length !== cidade.ordem.length) {
      this.celulas = new Map(cidade.ordem.map(c => [c.k, { gx: c.gx, gy: c.gy, k: c.k, sorte: c.sorte, gente: [], alvos: [] }]))
      this.ordem = [...this.celulas.values()]
      this.centrais = this.ordem.filter(c => cidade.celulas.get(c.k).lote || cidade.celulas.get(c.k).especial)
      const uma = () => this.centrais[Math.floor(Math.random() * this.centrais.length)]
      this.gente = Array.from({ length: 14 }, () => largarEm(this.nascer({ faixa: Math.random() < .5 ? .5 : RUA + .5, obreiro: true }), uma()))
      this.ratos = Array.from({ length: 30 }, () => largarEm({ eixo: Math.random() < .5 ? 'x' : 'y', faixa: Math.random() < .5 ? .7 : RUA + .3, sentido: 1, v: 2 + Math.random() * 3 }, uma()))
      if (!this.mexida) this.enquadrar()
    }
    const quais = [...entupidos.map(id => ['lodo', id]), ...minerios.map(i => ['minerio', `${dia}/${i}`, i])]
    const chaveDe = ([tipo, id]) => tipo + id, agora = quais.map(chaveDe).join()
    if (agora === this.antes) return
    this.antes = agora
    const velhos = new Map(this.alvos.map(a => [a.tipo + a.id, a]))
    this.alvos = quais.map(q => velhos.get(chaveDe(q)) ?? this.colocar(...q))
    this.mudou = true
  }

  colocar(tipo, id, i) {
    const r = acaso(sementeDe(`${tipo}${id}`) * 31 + 11), c = this.centrais[Math.floor(r() * this.centrais.length)], d = 1 + Math.floor(r() * 6)
    const canto = [c.gx * PASSO, c.gy * PASSO], aoX = r() < .5
    const [u, v, z] = tipo === 'lodo' ? aoX ? [RUA + d, 1.5, -.3] : [1.5, RUA + d, -.3] : aoX ? [RUA + 6, RUA + d, 0] : [RUA + d, RUA + 6, 0]
    return { tipo, id, i, c, x: canto[0] + u, y: canto[1] + v, z, golpes: 0, bate: 0 }
  }

  limites() {
    let e = 0, d = 0, c = 0, b = 0
    for (const { gx, gy } of this.ordem) {
      if (!this.tudo && (Math.abs(gx) > 1 || Math.abs(gy) > 1)) continue        // começa-se perto, no meio
      const x = gx * PASSO, y = gy * PASSO
      e = Math.min(e, x - y - PASSO); d = Math.max(d, x + PASSO - y); c = Math.min(c, (x + y) / 2); b = Math.max(b, (x + y) / 2 + PASSO)
    }
    return { e: e - 2, d: d + 2, c: c - 2, b: b + 5 }
  }

  procurar(px, py) {
    const n = this.nitidez
    let melhor = null
    for (const o of this.alvos) {
      const [a, b] = this.ponto(o.x + .5, o.y + .5, o.z + .5), longe = Math.hypot(px * n - a, py * n - b)
      if (longe < Math.max(this.q * 1.25, 13 * n) && (!melhor || longe < melhor.longe)) melhor = { o, longe, x: a / n, y: b / n - this.h / n }
    }
    return melhor
  }

  /** Dá um golpe. Devolve true quando o bloco se parte. */
  bater(o) {
    o.golpes++
    o.bate = 1
    this.mudou = true
    const parte = o.golpes >= GOLPES
    this.pulverizar(o.x + .5, o.y + .5, o.z + 1, o.tipo === 'lodo' ? [112, 120, 52] : OURO, parte ? 26 : 7)
    return parte
  }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
    for (const e of this.gente) passear(e, dt, this.celulas)
    for (const e of this.ratos) passear(e, dt, this.celulas)
    for (const o of this.alvos) if (o.bate > 0) o.bate -= dt * 5
  }

  guardada(nome, fazer) {
    let i = this.imagens.get(nome)
    if (!i) this.imagens.set(nome, i = fazer())
    return i
  }

  chao(v) {
    return this.guardada(`chao${v}`, () => {
      const b = [], r = acaso(v + 40)
      for (let z = 0; z < 2; z++) for (let y = 0; y < PASSO; y++) for (let x = 0; x < PASSO; x++) {
        const cano = x === 1 || x === 2 || y === 1 || y === 2
        b.push([x, y, z, r() < .12 ? 'carvao' : 'pedra', cano ? 'esgoto' : 'pedregulho'])
      }
      return this.montar(b, PASSO, PASSO, 2)
    })
  }

  /** O que há entre os canos: montes, lagos de esgoto, grutas com cogumelos e minas antigas. */
  monte(c) {
    const tipo = c.sorte % 11 === 3 ? 'lago' : c.sorte % 7 === 2 ? 'gruta' : c.sorte % 9 === 4 ? 'mina' : 'monte', v = c.sorte % 5
    return this.guardada(tipo + v, () => {
      const b = [], por = (x, y, z, ...n) => b.push([x, y, z, ...n])
      for (let z = 0; z < 4; z++) for (let y = 1; y < LADO; y++) for (let x = 1; x < LADO; x++) {      // a primeira fila é passeio
        const s = ruido(x, y, z, v + 9), borda = x === 1 || y === 1 || x === 6 || y === 6, rocha = s < .12 ? 'carvao' : s < .35 ? 'pedregulho' : 'pedra'
        if (tipo === 'monte') {                           // atrás é mais baixo, para não tapar o cano
          const alto = Math.min(x, y) < 2 ? 1 : 2 + (Math.min(x, y) > 2 && ruido(x >> 1, y >> 1, 1, v) < .5)
          if (z < alto) por(x, y, z, z ? 'terra' : rocha, z ? ruido(x, y, 2, v) < .25 ? 'pedregulho' : 'terra' : 'pedra')
        } else if (tipo === 'lago') { if (z === 0) por(x, y, 0, 'pedregulho', borda ? 'pedregulho' : 'esgoto') }
        else if (tipo === 'gruta') {
          const pe = (x === 2 && y === 2) || (x === 5 && y === 4), chapeu = Math.abs(x - 2) < 2 && Math.abs(y - 2) < 2
          if (z === 0) por(x, y, 0, rocha, s < .4 ? 'relva' : 'terra')
          else if (pe && z < 3 - (x === 5)) por(x, y, z, 'betao')
          else if (chapeu && z === 3) por(x, y, z, 'cogumelo')
          else if (z === 2 && Math.abs(x - 5) < 2 && Math.abs(y - 4) < 2) por(x, y, z, 'cogumelo')
        } else if (z === 0) por(x, y, 0, rocha, y === 3 ? 'tabuas' : 'pedregulho')      // mina: traves de madeira e carris
        else if ((x === 1 || x === 5) && (y === 1 || y === 5) && z < 3) por(x, y, z, 'tronco')
        else if ((x === 1 || x === 5) && y > 0 && y < 6 && z === 3) por(x, y, z, 'tabuas')
      }
      return this.montar(b, LADO, LADO, 4)
    })
  }

  rato(e) {
    const [x, y] = onde(e), aoX = e.eixo === 'x', [l, c] = aoX ? [.5, .26] : [.26, .5], s = e.sentido * .32
    this.caixa(x - l / 2, y - c / 2, 0, l, c, .24, [112, 104, 104])
    this.caixa(x + (aoX ? s : 0) - .11, y + (aoX ? 0 : s) - .11, .04, .22, .22, .2, [134, 124, 124])
  }

  desenhar() {
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens.clear()
    this.mudou = false
    const g = this.g, t = this.quieto ? 0 : this.tempo, m = PASSO * this.q, corre = .4 + 1.8 * this.nivel
    g.fillStyle = '#0d0e12'
    g.fillRect(0, 0, this.L, this.A)
    const aVista = this.ordem.filter(c => {
      const [a, b] = this.ponto(c.gx * PASSO + 5, c.gy * PASSO + 5)
      return a > -m && a < this.L + m && b > -m && b < this.A + m
    })
    for (const c of this.ordem) c.gente.length = c.alvos.length = 0
    for (const e of this.gente) e.c.gente.push(e)
    for (const e of this.ratos) { e.rato = true; e.c.gente.push(e) }
    for (const o of this.alvos) o.c.alvos.push(o)
    for (const c of aVista) this.colar(this.chao(c.sorte % 3), c.gx * PASSO, c.gy * PASSO, -2)
    this.escoa = (this.escoa ?? 0) + corre * (t - (this.ultimo ?? t))
    this.ultimo = t
    for (const c of aVista) {
      const x = c.gx * PASSO, y = c.gy * PASSO
      for (let k = 0; k < 4; k++) {                       // espuma a correr nos canos
        const p = (this.escoa + k * 2.5) % PASSO
        this.caixa(x + p, y + 1.3 + k % 2 * .9, 0, .7, .3, .04, [220, 212, 140])
        this.caixa(x + 1.3 + k % 2 * .9, y + p, 0, .3, .7, .04, [220, 212, 140])
      }
      const coisas = [...c.gente, ...c.alvos.filter(o => o.tipo === 'lodo')], fundura = e => { const [u, v] = e.tipo ? [e.x + .5, e.y + .5] : onde(e); return u + v }
      for (const e of coisas.sort((a, b) => fundura(a) - fundura(b))) {
        if (e.tipo) this.alvo(e)
        else if (e.rato) this.rato(e)
        else {
          const [u, v] = onde(e)
          this.pessoa(e, u, v)
          this.luzir(u, v, 1.6, 2.6, .5)                  // lanterna no capacete
        }
      }
      this.colar(this.monte(c), x + RUA, y + RUA)
      for (const o of c.alvos) if (o.tipo === 'minerio') this.alvo(o)
      if (c.sorte % 2) {                                  // archotes
        this.caixa(x + RUA + 1.4, y + RUA + 1.4, 1, .18, .18, .8, [130, 96, 58])
        this.caixa(x + RUA + 1.36, y + RUA + 1.36, 1.8, .26, .26, .26, [255, 200, 90], true)
        this.luzir(x + RUA + 1.5, y + RUA + 1.5, 1.9, 8, .5 + Math.sin(t * 9 + c.sorte) * .05)
      }
    }
    this.desenharPoeira()
  }

  alvo(o) {
    const s = o.bate > 0 ? Math.sin(o.bate * 20) * .06 : 0, [a, b] = this.ponto(o.x + .5, o.y + .5, o.z + .5)
    this.bloco(o.tipo, o.x + s, o.y - s, o.z)
    if (o.tipo === 'minerio') this.luzir(o.x + .5, o.y + .5, o.z + .5, 2.6, .4)
    const g = this.g, p = Math.max(1, Math.round(this.q / 8))
    g.fillStyle = 'rgb(0 0 0 / .65)'
    for (let i = 0; i < o.golpes * 9; i++) g.fillRect(Math.round(a + (ruido(i, 1, 2, 3) - .5) * this.q * 1.5), Math.round(b + (ruido(i, 4, 5, 6) - .3) * this.q), p * 2, p)      // rachas
  }
}
