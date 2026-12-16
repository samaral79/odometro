// A cidade de tokens, à superfície. Cada bloco são 250 mil tokens e cada prédio é de um projeto.

import { FACHADAS, Mundo, OURO, ruido } from './blocos.js'
import { TORRE, escreverTexto, larguraTexto, montarCorpo, montarPe } from './fabrica.js'
import { desenharClawd } from './servidores.js'
import { CORES_ANDAR, meses } from './museu.js'
import { ceuPara, misturar, solEm } from './estrada.js'
import { BLOCO, ESPECIAIS, LADO, PASSO, Planta, RUA, acaso, chave, sementeDe } from './planta.js'

const CARROS = [[200, 48, 40], [232, 232, 228], [44, 96, 160], [240, 184, 48], [60, 66, 72]]
const ALTURAS = { cofre: 16, luz: 11, agua: 12 }
const SEDES = { openai: [1, -2], google: [-2, 1] }          // os vizinhos querem-se instalar mesmo ao lado da Anthropic
const CORES_GOOGLE = { G: [66, 133, 244], O: [234, 67, 53], o: [251, 188, 5], g: [66, 133, 244], L: [52, 168, 83], E: [234, 67, 53] }
const CANTO = '-1,-1'                                     // a célula da frente das quatro que a fábrica ocupa
const CASAS = 4                                           // por bairro
const CRESCER = 13                                        // segundos para ver a cidade toda a crescer
const suave = t => t * t * (3 - 2 * t)
const ressalto = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2     // passa um pouco do sítio e volta

/** Põe gente e carros a andar pelas ruas. Serve à cidade e ao underground. */
export function passear(e, dt, celulas, centro) {
  const antes = e.pos, depois = antes + e.sentido * e.v * dt
  const k = Math.round((antes - e.faixa) / PASSO), esquina = k * PASSO + e.faixa
  const daqui = (linha, pos, eixo) => celulas.get(eixo === 'x' ? chave(Math.floor(pos / PASSO), linha) : chave(linha, Math.floor(pos / PASSO)))
  const longe = centro && Math.abs(e.eixo === 'x' ? e.linha - centro[1] : e.linha - centro[0])
  if ((antes - esquina) * (depois - esquina) < 0 && Math.random() < (longe ? .8 : .45)) {
    const eixo = e.eixo === 'x' ? 'y' : 'x', pos = e.linha * PASSO + e.faixa
    if (daqui(k, pos, eixo)) {                            // vira na esquina, sem dar saltos
      e.sentido = e.carro ? e.sentido : longe ? Math.sign(centro[eixo === 'x' ? 0 : 1] - e.linha) || 1 : Math.random() < .5 ? 1 : -1
      Object.assign(e, { eixo, pos, linha: k, c: daqui(k, pos, eixo) })
      return
    }
  }
  const c = daqui(e.linha, depois, e.eixo)
  if (c) {
    e.pos = depois
    e.c = c
  } else {                                                // fim da rua: volta para trás
    if (e.carro) e.faixa = RUA - e.faixa
    e.sentido *= -1
  }
}
export const onde = e => e.eixo === 'x' ? [e.pos, e.linha * PASSO + e.faixa] : [e.linha * PASSO + e.faixa, e.pos]

export function largarEm(e, c) {
  e.linha = e.eixo === 'x' ? c.gy : c.gx
  e.pos = (e.eixo === 'x' ? c.gx : c.gy) * PASSO + Math.random() * PASSO
  e.c = c
  return e
}

export class Cidade extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.planta = new Planta()
    this.agora = () => new Date()
    this.celulas = new Map()      // "gx,gy" -> { gx, gy, lote, especial, nasce, gente }
    this.ordem = []               // as células, de trás para a frente
    this.postos = 0               // quantos blocos da história já saíram do cofre
    this.voos = []                // { lote, i, t } a caminho do sítio
    this.imagens = new Map()      // chão, jardins e centrais já montados
    this.gente = []
    this.carros = []
    this.impulsos = []            // eletricidade a andar pelos cabos
    this.chuva = []               // tokens a cair no cofre
    this.fumo = []
    this.ativos = new Set()
    this.ritmo = this.porCair = this.relogio = 0
    this.economia = null
    this.meses = 1
  }

  // -------------------------------------------------------------- dados

  dados({ obras, porMinuto, projetos, soltas, codex, dias = [] }, economia) {
    const primeira = !this.planta.historia.length, lotes = this.planta.lotes.size, tinhaSede = !!this.codex
    this.economia = economia
    this.codex = codex?.conversas ? codex : null
    this.meses = Math.min(25, Math.max(1, meses(dias).length))
    const refazer = !this.planta.serve(obras)             // senão, os mesmos tokens contavam duas vezes
    if (refazer) Object.assign(this, { planta: new Planta(), postos: 0, voos: [] })
    this.planta.construir(obras)
    this.ritmo = porMinuto
    this.ativos = new Set([...projetos.filter(p => p.aAndar).map(p => `false${p.nome}`), ...soltas.filter(p => p.aAndar).map(p => `true${p.nome}`)])
    if (refazer || this.planta.lotes.size !== lotes || !this.ordem.length || tinhaSede !== !!this.codex) this.urbanizar()
    else this.povoar()
    if (primeira) this.crescer()
    else if (refazer) this.acabar()
  }

  get blocos() { return this.planta.historia.length }
  get dia() { return this.crescendo ? this.planta.historia[Math.max(0, this.postos - 1)]?.dia : null }
  get predios() { let n = 0; for (const l of this.planta.lotes.values()) if (l.feitos) n++; return n }

  /** Volta ao terreno vazio e constrói tudo outra vez, em poucos segundos. */
  crescer() {
    for (const l of this.planta.lotes.values()) Object.assign(l, { feitos: 0, lancados: 0, sujo: true, salto: 0, voando: 0 })
    for (const c of this.celulas.values()) c.nasce = c.especial ? 0 : Infinity
    this.voos = []
    this.postos = this.relogio = 0
    this.crescendo = true
    if (this.quieto) this.acabar()
  }

  /** Sem animações: fica logo tudo construído. */
  acabar() {
    const { historia } = this.planta
    for (; this.postos < historia.length; this.postos++) { const l = historia[this.postos].lote; l.lancados = ++l.feitos; l.sujo = true }
    for (const c of this.celulas.values()) c.nasce = -9
    this.crescendo = false
    this.mudou = true
  }

  /** O lote livre mais perto de onde a empresa quer ficar. Muda-se se lá for parar um prédio. */
  sitioDaSede([x, y], tirado) {
    const { ocupados } = this.planta
    for (let raio = 0; ; raio++) {
      let melhor = null
      for (let gx = x - raio; gx <= x + raio; gx++) for (let gy = y - raio; gy <= y + raio; gy++) {
        const longe = Math.hypot(gx - x, gy - y), k = chave(gx, gy)
        if (longe <= raio + .5 && !ocupados.has(k) && k !== tirado && (!melhor || longe < melhor.longe)) melhor = { k, longe }
      }
      if (melhor) return melhor.k
    }
  }

  urbanizar() {
    const { lotes } = this.planta
    for (const c of this.celulas.values()) if (c.especial === 'openai' || c.especial === 'google') c.especial = undefined
    const sede = this.codex && this.sitioDaSede(SEDES.openai), google = this.sitioDaSede(SEDES.google, sede)
    for (const k of [...Object.keys(ESPECIAIS), ...lotes.keys(), ...(sede ? [sede] : []), google]) {
      const [gx, gy] = k.split(',').map(Number)
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        const v = chave(gx + a, gy + b)
        if (!this.celulas.has(v)) this.celulas.set(v, this.terreno(gx + a, gy + b))
      }
    }
    if (sede) this.celulas.get(sede).especial = 'openai'
    this.celulas.get(google).especial = 'google'
    for (const [k, c] of this.celulas) {
      c.lote = lotes.get(k)
      if (c.lote && c.lote.feitos === undefined) Object.assign(c.lote, { feitos: 0, lancados: 0, sujo: true, salto: 0, voando: 0, sorte: ruido(c.gx, c.gy, 3, 7) })
    }
    this.alojar()
    this.ordem = [...this.celulas.values()].sort((a, b) => a.gx + a.gy - b.gx - b.gy || (b.k === CANTO) - (a.k === CANTO) || a.gx - b.gx)      // a fábrica antes dos vizinhos que estão à frente
    this.povoar()
    if (!this.mexida) this.enquadrar()
  }

  /** Espalha as casas compradas no jogo pelos jardins mais perto do centro. Se faltar espaço, o terreno aumenta. */
  alojar() {
    const casas = this.economia?.casas ?? 0, bairros = Math.ceil(casas / CASAS), livres = () => [...this.celulas.values()].filter(c => !c.lote && !c.especial)
    while (livres().length < bairros + 8) for (const { gx, gy } of [...this.celulas.values()]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = chave(gx + a, gy + b)
      if (!this.celulas.has(v)) this.celulas.set(v, this.terreno(gx + a, gy + b))
    }
    for (const c of this.celulas.values()) c.antes = c.casas ?? 0
    for (const c of this.celulas.values()) c.casas = 0
    livres().sort((a, b) => Math.hypot(a.gx, a.gy) - Math.hypot(b.gx, b.gy) || a.gx - b.gx || a.gy - b.gy).slice(0, bairros)
      .forEach((c, i) => { c.casas = Math.min(CASAS, casas - i * CASAS) })
    if (this.casas !== undefined && casas > this.casas) for (const c of this.celulas.values()) {
      if (c.casas <= c.antes) continue
      c.salto = 1
      this.pulverizar(c.gx * PASSO + 6.5, c.gy * PASSO + 6.5, 1, [176, 136, 84], 40, 1.6)
    }
    this.casas = casas
  }

  terreno(gx, gy) { const k = chave(gx, gy); return { gx, gy, k, gente: [], sorte: Math.abs(sementeDe(k)), especial: ESPECIAIS[k], nasce: this.tempo } }

  /** Há mais gente na rua quando a cidade tem mais moradores. */
  povoar() {
    if ((this.economia?.casas ?? 0) !== this.casas) return this.urbanizar()
    const moradores = this.economia?.moradores ?? this.blocos / 4
    const ruas = this.ordem.filter(c => c.lote || c.especial || c.casas), uma = () => ruas[Math.floor(Math.random() * ruas.length)]
    const n = Math.min(170, 10 + Math.round(moradores / 37))
    this.gente.length = Math.min(this.gente.length, n)
    while (this.gente.length < n) {
      this.gente.push(largarEm(this.nascer({ faixa: Math.random() < .5 ? .35 : RUA - .35, obreiro: Math.random() < .14 }), uma()))
    }
    for (const n = Math.min(34, 4 + Math.round(this.blocos / 900)); this.carros.length < n;) {
      const faixa = Math.random() < .5 ? 1 : 2
      this.carros.push(largarEm({ eixo: Math.random() < .5 ? 'x' : 'y', faixa, sentido: faixa === 1 ? 1 : -1, v: 3 + Math.random() * 2, cor: CARROS[Math.floor(Math.random() * CARROS.length)], carro: true }, uma()))
    }
  }

  volume() {
    let x0 = 0, y0 = 0, x1 = PASSO, y1 = PASSO
    for (const { gx, gy } of this.celulas.values()) {
      x0 = Math.min(x0, gx * PASSO); y0 = Math.min(y0, gy * PASSO); x1 = Math.max(x1, gx * PASSO + PASSO); y1 = Math.max(y1, gy * PASSO + PASSO)
    }
    return [x0, y0, -3, x1, y1, TORRE.alto + 6]
  }

  /** O chão todo e o telhado da fábrica, que é a única coisa muito alta. */
  pontosDaVista() {
    const [x0, y0, , x1, y1] = this.volume(), p = [[-TORRE.lado / 2, -TORRE.lado / 2, TORRE.alto + 4]]
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [-3, 10]) p.push([x, y, z])
    return p
  }

  /** O que está debaixo do rato: { o: lote, 'cofre', 'luz' ou 'agua', x, y } ou null. */
  procurar(px, py) {
    px *= this.nitidez; py *= this.nitidez
    let perto = Infinity, achado = null
    for (const { gx, gy, k, lote, especial, casas } of this.ordem) {
      if (especial === 'fabrica') {                       // as quatro células são um prédio só
        const t = k === CANTO && this.dentro(px, py, -TORRE.lado, -TORRE.lado, 0, TORRE.lado, TORRE.lado, TORRE.alto)
        if (t && t < perto) { perto = t; achado = { o: 'fabrica', topo: [-TORRE.lado / 2, -TORRE.lado / 2, TORRE.alto] } }
        continue
      }
      if (!especial && !lote?.feitos && !casas) continue
      const alto = especial === 'openai' ? this.sedeAlto : especial === 'google' ? this.googleAlto : especial ? ALTURAS[especial] : casas ? 4 : lote.forma[lote.feitos - 1][2] + 1, x = gx * PASSO + RUA, y = gy * PASSO + RUA
      const t = this.dentro(px, py, x, y, 0, LADO, LADO, alto)
      if (t && t < perto) { perto = t; achado = { o: especial || (casas ? { casas } : lote), topo: [x + LADO / 2, y + LADO / 2, alto] } }
    }
    if (!achado) return null
    const [a, b] = this.ponto(...achado.topo)
    return { o: achado.o, x: a / this.nitidez, y: b / this.nitidez }
  }

  // -------------------------------------------------------------- andar

  lancar() {
    const { lote } = this.planta.historia[this.postos++], primeiro = !lote.lancados
    this.voos.push({ lote, i: lote.lancados++, t: 0 })
    lote.voando++
    if (!primeiro) return
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {       // o terreno sobe antes de lá chegarem os blocos
      const v = this.celulas.get(chave(lote.gx + a, lote.gy + b))
      if (v?.nasce === Infinity) v.nasce = this.tempo + (Math.abs(a) + Math.abs(b)) * .09
    }
  }

  obras(dt) {
    const { historia } = this.planta, faltam = historia.length - this.postos
    if (this.crescendo) {                                 // começa devagar, acelera e acaba devagar
      this.relogio += dt
      const ate = Math.min(historia.length, Math.ceil(historia.length * suave(Math.min(1, this.relogio / CRESCER))))
      while (this.postos < ate) this.lancar()
      if (this.postos === historia.length) for (const c of this.celulas.values()) if (c.nasce === Infinity) c.nasce = this.tempo + Math.random() * .5
      if (this.postos === historia.length && !this.voos.length) this.crescendo = false
    } else if (faltam && (this.porCair -= dt) <= 0) {     // ao vivo sai um de cada vez
      this.lancar()
      this.porCair = Math.min(.8, 3 / faltam)
    }
    const demora = this.crescendo ? 1 : 2.2
    for (const v of this.voos) v.t += dt / demora
    let n = 0
    for (; this.voos[n]?.t >= 1; n++) {
      const { lote, i } = this.voos[n], [u, v, w] = lote.forma[i]
      lote.feitos++
      lote.voando--
      lote.sujo = true
      if (!this.crescendo || i % 60 === 0) {
        lote.salto = 1
        this.pulverizar(lote.gx * PASSO + RUA + u + .5, lote.gy * PASSO + RUA + v + .5, w + .6, FACHADAS[this.corDe(lote)], this.crescendo ? 4 : 14)
      }
    }
    if (n) this.voos.splice(0, n)
    for (const l of this.planta.lotes.values()) if (l.salto > 0) l.salto -= dt * 2.4
    for (const c of this.ordem) if (c.salto > 0) c.salto -= dt * 1.6
  }

  andar(dt) {
    this.tempo += dt
    this.obras(dt)
    this.andarPoeira(dt)
    const ec = this.economia
    if (!ec) return
    for (const e of this.gente) {
      e.zangada = e.paciencia > ec.feliz / .93
      passear(e, dt * (e.zangada ? 1.5 : 1), this.celulas, e.zangada ? [1, 1] : null)      // quem está chateado vai para o centro protestar
    }
    for (const e of this.carros) passear(e, dt, this.celulas)

    if (this.ritmo && Math.random() < dt * Math.min(14, 1 + this.ritmo / 2e5)) this.chuva.push({ u: 1.5 + Math.random() * 4, v: 1.5 + Math.random() * 4, t: 0 })
    for (const t of this.chuva) t.t += dt / 1.7
    this.chuva = this.chuva.filter(t => t.t < 1)

    const { lotes } = this.planta
    if (ec.luz.nivel > .04 && this.impulsos.length < Math.min(90, 12 + lotes.size) * ec.luz.nivel && Math.random() < dt * 25) {
      const l = [...lotes.values()][Math.floor(Math.random() * lotes.size)]
      if (l?.feitos && l.sorte < ec.luz.nivel) this.impulsos.push({ gx: l.gx, gy: l.gy, s: 0, primeiroX: Math.random() < .5 })
    }
    for (const i of this.impulsos) i.s += dt * 11
    this.impulsos = this.impulsos.filter(i => i.s < (Math.abs(i.gx - 1) + Math.abs(i.gy)) * PASSO)
    const on = ec.luz.ligadas.filter(Boolean).length
    if (Math.random() < dt * on) this.fumo.push({ q: Math.random() < .5 ? 0 : 1, t: 0, d: Math.random() - .5, l: .7 + Math.random() * .7 })
    for (const f of this.fumo) f.t += dt / 4
    this.fumo = this.fumo.filter(f => f.t < 1)
  }

  get cheio() { return this.economia ? this.economia.cofre / (this.economia.depositos * 60e6) : 0 }

  // -------------------------------------------------------------- desenhar

  corDe(lote) { return Math.abs(sementeDe(lote.dono.nome)) % FACHADAS.length }

  guardada(nome, fazer) {
    let i = this.imagens.get(nome)
    if (!i) this.imagens.set(nome, i = fazer())
    return i
  }

  chao(c) {
    const luz = +(this.economia?.luz.nivel > .04), agua = this.economia?.agua.nivel > .5, obra = c.lote?.lancados ? 1 : c.especial ? 2 : 0, v = c.sorte % 3
    return this.guardada(`chao${luz}${agua}${obra}${v}`, () => {
      const b = [], r = acaso(v + 5)
      for (let z = 0; z < 3; z++) for (let y = 0; y < PASSO; y++) for (let x = 0; x < PASSO; x++) {
        const rx = x < RUA, ry = y < RUA, meioX = x === 1, meioY = y === 1
        b.push([x, y, z, z === 0 ? (r() < .12 ? 'carvao' : 'pedra') : z === 1 ? 'terra'
          : rx || ry ? (meioX && meioY ? `caboXY${luz}` : meioX && rx ? `caboY${luz}` : meioY && ry ? `caboX${luz}` : rx && ry ? 'asfalto' : 'passeio')
          : obra === 1 ? 'passeio' : obra === 2 ? 'laje' : agua ? (r() < .3 ? 'flores' : 'relva') : 'seca'])
      }
      return this.montar(b, PASSO, PASSO, 3)
    })
  }

  jardim(c) {
    const v = c.sorte % 6
    return this.guardada(`jardim${v}`, () => {
      const b = [], r = acaso(v * 31 + 4)
      for (const [x, y] of [[1, 1], [5, 2], [2, 5], [5, 5]]) {
        if (r() < .3) continue
        const alto = 2 + Math.floor(r() * 2), folha = r() < .2 ? 'outono' : 'folhas'
        for (let z = 0; z < alto; z++) b.push([x, y, z, 'tronco'])
        for (let z = alto; z < alto + 2; z++) for (let a = -1; a < 2; a++) for (let d = -1; d < 2; d++) if (z === alto || !a || !d) b.push([x + a, y + d, z, folha])
      }
      return this.montar(b.sort((a, d) => a[2] - d[2] || a[0] + a[1] - d[0] - d[1]), LADO, LADO, 6)
    })
  }

  /** Um bairro de casas de madeira, das que se compram no jogo. */
  bairro(c) {
    const luz = this.noite > .15 && c.sorte % 10 / 10 < (this.economia.luz.nivel - .04), n = c.casas
    return this.guardada(`bairro${n}${luz}`, () => {
      const b = []
      for (const [a, d] of [[0, 0], [4, 0], [0, 4], [4, 4]].slice(0, n)) for (let z = 0; z < 4; z++) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
        const canto = x !== 1 && y !== 1
        if (z < 2) b.push([a + x, d + y, z, canto ? 'tronco' : !z && x === 1 ? 'porta' : z ? luz ? 'casaAcesa' : 'casa' : 'tabuas', 'tabuas'])
        else if (z === 2 || (x === 1 && y === 1)) b.push([a + x, d + y, z, 'telha'])
      }
      return this.montar(b.sort((p, q) => p[2] - q[2] || p[0] + p[1] - q[0] - q[1]), LADO, LADO, 4)
    })
  }

  /** Pinta o prédio de um lote. Só se repete quando ganha blocos ou muda a luz. */
  pintar(lote) {
    const n = lote.feitos, f = lote.forma, s = lote.semente, cor = `${this.corDe(lote)}${Math.abs(s) % 3}`
    const pronto = n === f.length, acesas = lote.acesa && this.noite > .15 ? .15 + this.noite * .55 : 0, b = []
    for (let i = 0; i < n; i++) {
      const [x, y, z] = f[i]
      b.push([x, y, z, (z % 2 ? ruido(x, y, z, s + 5) < acesas ? 'a' : 'j' : 'f') + cor, pronto ? lote.dono.solta ? 'telha' : 'laje' : `f${cor}`])
    }
    lote.alto = n ? f[n - 1][2] + 1 : 0
    lote.imagem = this.montar(b, LADO, LADO, lote.alto, lote.imagem?.tela)
    lote.sujo = false
  }

  cofre(x, y) {
    const ouro = Math.round(this.cheio * 13 * 25), camadas = Math.floor(ouro / 25), sobra = ouro % 25, alto = 14
    const base = this.guardada('cofre', () => {
      const b = []
      for (let v = 0; v < LADO; v++) for (let u = 0; u < LADO; u++) b.push([u, v, 0, 'ferro'])
      return this.montar(b, LADO, LADO, 1)
    })
    this.colar(base, x, y)
    const pilar = (u, v) => this.caixa(x + u, y + v, 1, .5, .5, alto, [150, 156, 160])
    const trave = (u, v, l, c, z) => this.caixa(x + u, y + v, z, l, c, .4, [150, 156, 160])
    pilar(.5, .5); pilar(6, .5); pilar(.5, 6)
    trave(.5, .5, 6, .5, alto + .6); trave(.5, .5, .5, 6, alto + .6)
    if (ouro) this.luzir(x + 3.5, y + 3.5, camadas / 2 + 1, 15, .12 + this.noite * .5)
    const monte = this.guardada('ouro', () => {
      const b = []
      for (let z = 0; z < 13; z++) for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) b.push([u, v, z, 'ouro'])
      return Array.from({ length: 14 }, (_, n) => n && this.montar(b.slice(0, n * 25), 5, 5, n))
    })
    if (camadas) this.colar(monte[Math.min(13, camadas)], x + 1, y + 1, 1)
    for (let i = 0; i < sobra; i++) this.bloco('ouro', x + 1 + i % 5, y + 1 + Math.floor(i / 5), camadas + 1)
    const topo = 1 + this.cheio * 13, d = RUA + TORRE.lado / 2
    for (const { u, v, t } of this.chuva) {               // saem do telhado da fábrica e caem aqui dentro
      const falta = 1 - Math.min(1, t * 1.35), z = t < .74 ? TORRE.alto + Math.sin(t / .74 * Math.PI) * 7 - t / .74 * 34 : (TORRE.alto - 34) + (topo - TORRE.alto + 34) * ((t - .74) / .26) ** 1.4
      this.caixa(x + u - .3 - falta * (u + d), y + v - .3 - falta * (v + d), z, .6, .6, .6, OURO, true)
    }
    const vidro = (cor, alfa, n, ...c) => this.poligono(c.map(([a, b, z]) => [x + a, y + b, z]), cor, n, false, alfa)
    vidro([214, 236, 246], .2 - this.noite * .08, [0, 1, 0], [.5, 6.5, 1], [6.5, 6.5, 1], [6.5, 6.5, alto + 1], [.5, 6.5, alto + 1])
    vidro([180, 210, 226], .16 - this.noite * .06, [1, 0, 0], [6.5, .5, 1], [6.5, 6.5, 1], [6.5, 6.5, alto + 1], [6.5, .5, alto + 1])
    vidro([214, 236, 246], .2 - this.noite * .08, [0, -1, 0], [.5, .5, 1], [6.5, .5, 1], [6.5, .5, alto + 1], [.5, .5, alto + 1])
    vidro([180, 210, 226], .16 - this.noite * .06, [-1, 0, 0], [.5, .5, 1], [.5, 6.5, 1], [.5, 6.5, alto + 1], [.5, .5, alto + 1])
    for (const z of [5, 9.6, alto + .6]) { trave(.5, 6, 6, .5, z); trave(6, .5, .5, 5.5, z) }
    pilar(6, 6)
  }

  /** Cada célula da fábrica tem um pé. O corpo põe-se por cima, quando já está desenhado o que passa por baixo. */
  fabrica(c, x, y) {
    this.colar(this.guardada('pe', () => montarPe(this)), x, y)
    if (c.k !== CANTO) return
    const comLuz = this.economia?.luz.nivel > .04
    this.colar(this.guardada(`torre${comLuz}`, () => montarCorpo(this, comLuz)), -TORRE.lado, -TORRE.lado, TORRE.pes)
    if (this.ritmo) this.luzir(-TORRE.lado / 2, -TORRE.lado / 2, TORRE.alto, 8, .5 + Math.sin(this.tempo * 5) * .15)
    // No telhado está o Clawd. Acena quando o Claude está a trabalhar, e dorme quando não está.
    const acena = this.ritmo && !this.quieto ? [Math.max(0, Math.sin(this.tempo * 6)) * 1.5, Math.max(0, Math.cos(this.tempo * 6)) * 1.5] : [0, 0]
    desenharClawd(this, -TORRE.lado / 2, -TORRE.lado / 2, TORRE.alto, .2, { olhos: this.ritmo ? 'abertos' : 'fechados', bracos: acena })
  }

  // A sede da OpenAI: um átrio de vidro e uma torre preta que cresce com o que o Codex gastou neste computador,
  // um andar por cada 9 blocos (2,25 milhões de tokens). Acende o farol quando o Codex está a trabalhar.
  get andaresSede() { return Math.max(1, Math.min(54, Math.ceil(this.codex.tokens / BLOCO / 9))) }
  get sedeAlto() { return this.codex ? this.andaresSede + 4 : 0 }

  sedeOpenai(x, y) {
    const andares = this.andaresSede, acesa = this.noite > .15 ? .2 + this.noite * .4 : 0, viva = this.codex.aAndar
    this.colar(this.guardada(`openai${andares}${acesa}${viva}`, () => {
      const b = []
      for (let v = 1; v < 6; v++) for (let u = 1; u < 6; u++) {
        const canto = (u === 1 || u === 5) && (v === 1 || v === 5), borda = u === 1 || u === 5 || v === 1 || v === 5
        for (let z = 0; z < 2; z++) if (borda) b.push([u, v, z, canto ? 'branco' : acesa || viva ? 'vidroAceso' : 'vidroNegro'])
        b.push([u, v, 2, 'carvaoLiso', 'branco'])                   // a faixa do nome
      }
      for (let z = 3; z < 3 + andares; z++) for (let v = 2; v < 5; v++) for (let u = 2; u < 5; u++) {
        b.push([u, v, z, ruido(u, v, z, 41) < acesa * .55 ? 'vidroAceso' : 'vidroNegro', 'vidroNegro'])
      }
      for (let v = 2; v < 5; v++) for (let u = 2; u < 5; u++) b.push([u, v, 3 + andares, 'branco'])
      const l = 4.6 / larguraTexto('OPENAI')
      return this.montar(b, LADO, LADO, 4 + andares, null, () => {
        escreverTexto(this, (u, z) => [1.2 + u, 6.04, z], 'OPENAI', l, 2.5, [244, 244, 242], [0, 1, 0])
        escreverTexto(this, (u, z) => [6.04, 5.8 - u, z], 'OPENAI', l, 2.5, [244, 244, 242], [1, 0, 0])
      })
    }), x, y)
    if (viva) this.luzir(x + 3.5, y + 3.5, 4.6 + andares, 5, .45 + Math.sin(this.tempo * 4) * .2)
  }

  // O museu da Google: um andar por cada mês de tokens, cada um com a sua risca de cor. Lá dentro, cada andar é um mês.
  get googleAlto() { return 3 + 2 * this.meses }

  sedeGoogle(x, y) {
    const n = this.meses, acesa = this.noite > .15 ? .2 + this.noite * .4 : 0
    this.colar(this.guardada(`google${n}${acesa}`, () => {
      const b = [], borda = (u, v) => u === 1 || u === 5 || v === 1 || v === 5
      for (let v = 1; v < 6; v++) for (let u = 1; u < 6; u++) {
        const coluna = (u + v) % 2 === 0                         // a entrada é uma colunata
        for (let z = 0; z < 2; z++) if (borda(u, v)) b.push([u, v, z, coluna ? 'branco' : acesa ? 'vidroAceso' : 'vidroNegro'])
        b.push([u, v, 2, 'branco'])                               // a faixa do nome
        for (let a = 0; a < n; a++) {
          if (borda(u, v)) b.push([u, v, 3 + 2 * a, ruido(u, v, a, 43) < .3 + acesa * .6 ? 'vidroAceso' : 'vidroNegro'])
          b.push([u, v, 4 + 2 * a, CORES_ANDAR[a % 4]])
        }
      }
      const l = 4.6 / larguraTexto('GOOGLE')
      const escrever = (sitio, normal) => {                       // cada letra com a sua cor
        let a = 0
        for (const letra of 'GOOgLE') {
          escreverTexto(this, (u, z) => sitio(a * l + u, z), letra, l, 2.5, CORES_GOOGLE[letra], normal)
          a += larguraTexto(letra) + 1
        }
      }
      return this.montar(b, LADO, LADO, 3 + 2 * n, null, () => {
        escrever((u, z) => [1.2 + u, 6.04, z], [0, 1, 0])
        escrever((u, z) => [6.04, 5.8 - u, z], [1, 0, 0])
      })
    }), x, y)
  }

  central(x, y) {
    const viva = this.economia?.luz.nivel > .04
    this.colar(this.guardada(`central${viva}`, () => {
      const b = []
      for (let z = 0; z < 10; z++) for (let v = 0; v < 7; v++) for (let u = 0; u < 7; u++) {
        const torre = v < 3 && (u < 3 || u > 3), canto = (u % 4 !== 1) && v !== 1, oco = z === 9 && u % 4 === 1 && v === 1
        if (torre && !oco && (!canto || z < 2)) b.push([u, v, z, z === 7 ? 'tijolo' : 'betao', 'betao'])
        else if (v > 3 && z < 4) b.push([u, v, z, z === 1 || z === 2 ? (u + v) % 2 ? viva ? 'janelao' : 'janelaoEscuro' : 'tijolo' : 'tijolo', 'laje'])
      }
      return this.montar(b, 7, 7, 10)
    }), x, y)
    for (const f of this.fumo) {                          // fumo de cubos
      const l = f.l * (1 + f.t * 1.6), g = this.g
      g.globalAlpha = .75 * (1 - f.t)
      this.caixa(x + (f.q ? 5.5 : 1.5) + f.d + f.t * 2 - l / 2, y + 1.5 - f.t * 2 - l / 2, 10 + f.t * 9, l, l, l, [236, 236, 236])
      g.globalAlpha = 1
    }
    if (viva) this.luzir(x + 3.5, y + 7, 2, 6, .2 + this.noite * .5)
  }

  aguas(x, y) {
    const ha = this.economia?.agua.nivel > .04
    this.colar(this.guardada(`aguas${ha}`, () => {
      const b = []
      for (let z = 0; z < 11; z++) for (let v = 0; v < 7; v++) for (let u = 0; u < 7; u++) {
        const pe = u < 4 && v < 4 && u % 3 === 0 && v % 3 === 0
        if (z === 0 && (u > 3 || v > 3)) b.push([u, v, z, 'azulejo', (u === 6 || v === 6 || (u === 4 && v < 4) || (v === 4 && u < 4) || (u === 4 && v === 4)) ? 'azulejo' : ha ? 'agua' : 'betao'])
        else if (pe && z < 5) b.push([u, v, z, 'ferro'])
        else if (u < 4 && v < 4 && z >= 5 && z < 9) b.push([u, v, z, z === 5 || z === 8 ? 'ferro' : ha ? 'agua' : 'escuro'])
        else if (u > 0 && u < 3 && v > 0 && v < 3 && (z === 9 || z < 5)) b.push([u, v, z, z === 9 ? 'telha' : 'azulejo'])
      }
      return this.montar(b, 7, 7, 11)
    }), x, y)
    if (!ha || this.quieto) return
    for (let i = 0; i < 9; i++) {                         // repuxo no tanque
      const t = (this.tempo * .9 + i / 9) % 1, a = i * 2.4
      this.caixa(x + 5.4 + Math.cos(a) * t * .9, y + 5.4 + Math.sin(a) * t * .9, 1 + 9 * t * (1 - t), .22, .22, .22, [170, 210, 250])
    }
  }

  carro(e) {
    const [x, y] = onde(e), aoX = e.eixo === 'x', [l, c] = aoX ? [1.7, .85] : [.85, 1.7]
    this.caixa(x - l / 2, y - c / 2, .15, l, c, .45, e.cor)
    this.caixa(x - l * .28, y - c * .28, .6, l * .56, c * .56, .36, [70, 88, 104])
    if (this.noite < .3) return
    const d = e.sentido * .9
    this.luzir(x + (aoX ? d : 0), y + (aoX ? 0 : d), .4, 2.4, this.noite * .8)
  }

  /** Grua e andaimes no prédio que está a crescer. */
  grua(lote, x, y, frente) {
    const alto = lote.alto + 7, amarelo = [246, 182, 36]
    if (!frente) {
      for (let z = 0; z < alto; z += 2) this.caixa(x - .9, y + 3.1, z, .5, .5, 1.9, z % 4 ? amarelo : [250, 206, 96])
      for (const [u, v] of [[-.25, -.25], [7, -.25], [-.25, 7]]) this.caixa(x + u, y + v, 0, .22, .22, lote.alto + 1.5, [176, 136, 84])
      return
    }
    this.caixa(x + 7, y + 7, 0, .22, .22, lote.alto + 1.5, [176, 136, 84])
    for (let z = 2; z < lote.alto + 1.5; z += 4) { this.caixa(x - .2, y + 7, z, 7.3, .18, .18, [176, 136, 84]); this.caixa(x + 7, y - .2, z, .18, 7.3, .18, [160, 122, 76]) }
    this.caixa(x - 3.4, y + 3.1, alto, 11, .5, .5, amarelo)
    this.caixa(x - 3.4, y + 2.9, alto - .9, 1, .9, .9, [90, 94, 100])
    const u = this.quieto ? 3 : 3.2 + Math.sin(this.tempo * .7 + lote.semente) * 2.8, corda = 2.2 + (this.quieto ? 0 : Math.sin(this.tempo * 1.1) * .8)
    this.caixa(x + u, y + 3.3, alto - corda, .08, .08, corda, [40, 40, 44])
    this.caixa(x + u - .35, y + 3, alto - corda - .7, .7, .7, .7, OURO, true)
  }

  /** Os blocos saem do cofre em arco e descem a direito no sítio. */
  voo(v) {
    const { lote } = v, [a, b, c] = lote.forma[v.i], x = lote.gx * PASSO + RUA + a, y = lote.gy * PASSO + RUA + b
    if (v.t >= .62) return [x, y, c + 11 * (1 - ((v.t - .62) / .38) ** 2)]
    const s = suave(v.t / .62)
    return [6 + (x - 6) * s, 6 + (y - 6) * s, 15 + (c + 11 - 15) * s + Math.sin(Math.PI * s) * 9]
  }

  predio(c) {
    const { lote } = c, x = c.gx * PASSO + RUA, y = c.gy * PASSO + RUA
    if (!lote.imagem) this.pintar(lote)
    const emObras = !this.crescendo && lote === lote.dono.lotes.at(-1) && this.ativos.has(`${lote.dono.solta}${lote.dono.nome}`)
    if (emObras) this.grua(lote, x, y, false)
    if (lote.alto) this.colar(lote.imagem, x, y, 0, lote.salto > 0 ? 1 + Math.sin(lote.salto * 9) * lote.salto * .05 : 1)
    if (lote.voando) {
      const cor = `f${this.corDe(lote)}${Math.abs(lote.semente) % 3}`
      for (const v of this.voos) if (v.lote === lote && v.t >= .62) this.bloco(cor, ...this.voo(v))
    }
    if (emObras) this.grua(lote, x, y, true)
  }

  desenhar() {
    const altura = solEm(this.agora()).altura, ceu = ceuPara(altura), ec = this.economia
    this.noite = Math.round(Math.min(1, Math.max(0, (6 - altura) / 14)) * 20) / 20
    if (this.paleta.preparar(this.q, this.h, this.noite)) {
      this.imagens.clear()
      for (const l of this.planta.lotes.values()) l.sujo = true
    }
    this.mudou = false
    this.pintarFundo([ceu.cima, ceu.meio, ceu.fundo].map(c => c.map(Math.round)))

    for (const c of this.ordem) c.gente.length = 0
    for (const e of this.gente) e.c.gente.push(e)
    for (const e of this.carros) e.c.gente.push(e)
    for (const i of this.impulsos) {                      // da central até ao lote, pelo meio da rua
      const lx = Math.abs(i.gx - 1) * PASSO, ly = Math.abs(i.gy) * PASSO, sx = Math.sign(i.gx - 1), sy = Math.sign(i.gy)
      const px = i.primeiroX ? Math.min(i.s, lx) : Math.max(0, i.s - ly), py = i.primeiroX ? Math.max(0, i.s - lx) : Math.min(i.s, ly)
      const p = [PASSO + 1.5 + px * sx, 1.5 + py * sy]
      this.celulas.get(chave(Math.floor(p[0] / PASSO), Math.floor(p[1] / PASSO)))?.gente.push({ impulso: p })
    }

    const aVista = this.ordem.filter(c => this.tempo >= c.nasce && this.visivel(c.gx * PASSO + 5, c.gy * PASSO + 5, 8, c.k === CANTO ? 50 : 24))
    // Só se pintam alguns prédios por imagem. Os outros esperam a vez, esticados do tamanho que tinham.
    const prazo = performance.now() + 5
    for (const { lote } of aVista) {
      if (!lote?.feitos) continue
      const acesa = lote.sorte < (ec?.luz.nivel ?? 1) - .04
      if (acesa !== lote.acesa) { lote.acesa = acesa; lote.sujo = true }
      if (lote.sujo && !this.mudou) { this.pintar(lote); this.mudou = performance.now() > prazo }
    }
    const subir = c => { const t = (this.tempo - c.nasce) / .7; return this.quieto || t >= 1 ? 0 : (ressalto(Math.max(0, t)) - 1) * 26 }
    for (const c of aVista) this.colar(this.chao(c), c.gx * PASSO, c.gy * PASSO, -3 + subir(c))
    const razoes = this.razoes?.length ? this.razoes : ['luz']
    for (const c of aVista) {
      // Quem anda nas ruas de uma célula está sempre atrás do prédio dela e à frente dos anteriores.
      const fundura = e => { const [u, v] = e.impulso ?? onde(e); return u + v }, assente = !subir(c)
      if (assente) for (const e of c.gente.sort((a, b) => fundura(a) - fundura(b))) {
        if (e.impulso) {
          this.luzir(...e.impulso, .2, 1.8, .4 + this.noite * .5)
          this.caixa(e.impulso[0] - .17, e.impulso[1] - .17, .05, .34, .34, .34, OURO, true)
        } else if (e.carro) this.carro(e)
        else if (e.zangada || e.noctivago >= this.noite * .55) {           // à noite, mais de metade está em casa
          const [x, y] = onde(e)
          this.pessoa(e, x, y, 0, e.zangada ? razoes[Math.floor(e.fase) % razoes.length] : null)
          if (ec?.luz.nivel < .3 && this.noite > .4) this.luzir(x + .3, y, 1, 2.2, .7)      // sem luz na cidade, levam lanternas
        }
      }
      const x = c.gx * PASSO + RUA, y = c.gy * PASSO + RUA
      if (ec?.esgoto.nivel < .6 && c.sorte % 3 === 0 && assente) {         // o esgoto entupido sai para a rua
        const l = (1 - ec.esgoto.nivel) * 2.4
        this.caixa(x - 1.5 - l / 2, y + 2, 0, l, l * 1.4, .08, [112, 134, 48])
        const t = (this.tempo * .4 + c.sorte % 7 / 7) % 1
        if (!this.quieto) this.caixa(x - 1.5, y + 2.5, t * 3, .3, .3, .3, misturar([130, 160, 60], [200, 210, 150], t))
      }
      if (c.especial === 'cofre') this.cofre(x, y)
      else if (c.especial === 'luz') this.central(x, y)
      else if (c.especial === 'agua') this.aguas(x, y)
      else if (c.especial === 'fabrica') this.fabrica(c, x, y)
      else if (c.especial === 'openai') this.sedeOpenai(x, y)
      else if (c.especial === 'google') this.sedeGoogle(x, y)
      else if (c.lote?.feitos || c.lote?.voando) this.predio(c)
      else if (c.casas) this.colar(this.bairro(c), x, y, subir(c), c.salto > 0 ? 1 + Math.sin(c.salto * 14) * c.salto * .15 : 1)
      else this.colar(this.jardim(c), x, y, subir(c))
    }
    for (const v of this.voos) if (v.t < .62) this.bloco('ouro', ...this.voo(v))
    this.desenharPoeira()
    // No fim, para nenhum prédio tapar quanto há no cofre.
    if (this.letreiro) this.escrever(this.letreiro, RUA + LADO / 2, RUA + LADO / 2, ALTURAS.cofre + 1)
  }
}
