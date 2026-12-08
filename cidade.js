// A cidade de tokens, vista de cima e de lado. Cada bloco são 250 mil tokens e cada prédio é de um projeto.
// Os tokens caem no armazém, a central gasta-os, e é essa eletricidade que acende as janelas.

import { brilho, ceuPara, misturar, rgb, solEm } from './estrada.js'
import { LADO, PASSO, Planta, RUA, acaso, sementeDe } from './planta.js'

const FACHADAS = [[229, 160, 148], [236, 200, 117], [143, 180, 207], [160, 194, 158], [236, 229, 216], [213, 154, 91], [199, 105, 74], [181, 163, 201], [122, 168, 168]]
const ROUPAS = [[214, 64, 52], [52, 104, 176], [240, 238, 228], [70, 140, 92], [236, 178, 60], [150, 84, 150], [60, 60, 70]]
const PELES = [[244, 208, 178], [214, 164, 122], [150, 100, 70], [96, 62, 44]]
const CARROS = [[200, 48, 40], [232, 232, 228], [44, 96, 160], [240, 184, 48], [60, 66, 72]]
const OURO = [255, 196, 72]
const ALTO = 1.12                 // altura de um bloco, para meia largura 1
const TANQUE = 15                 // altura do armazém, em blocos
const QUEDA = 1.1                 // segundos que um bloco demora a descer
const chave = (gx, gy) => `${gx},${gy}`
const ruido = (a, b, c, d) => acaso(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ d)()

export class Cidade {
  constructor(tela, quieto) {
    this.tela = tela
    this.x = tela.getContext('2d', { alpha: false })
    this.quieto = quieto
    this.planta = new Planta()
    this.agora = () => new Date()
    this.nitidez = Math.min(devicePixelRatio || 1, 2)
    this.celulas = new Map()      // "gx,gy" -> { gx, gy, lote, arvores }
    this.ordem = []               // as células, de trás para a frente
    this.postos = 0               // quantos blocos da história já estão no sítio
    this.aCair = []               // { lote, i, t }
    this.energia = { guardados: 0, cabem: 1, gasto: 1 }
    this.ritmo = 0                // tokens por minuto
    this.ativos = new Set()
    this.gente = []
    this.carros = []
    this.impulsos = []            // eletricidade a andar pelos cabos
    this.chuva = []               // tokens a cair no armazém
    this.fumo = []
    this.tempo = this.porCair = 0
    this.mexida = false           // a pessoa mexeu na vista: já não se ajusta sozinha
    this.zoom = 1
    this.centro = [0, 0]
    this.ouro = brilho(OURO)
    this.L = this.A = 0
  }

  // -------------------------------------------------------------- dados

  dados({ obras, energia, porMinuto, projetos, soltas }) {
    const primeira = !this.planta.historia.length
    const lotes = this.planta.lotes.size
    this.planta.construir(obras)
    this.energia = { ...energia }
    this.ritmo = porMinuto
    this.ativos = new Set([...projetos.filter(p => p.aAndar).map(p => `false${p.nome}`), ...soltas.filter(p => p.aAndar).map(p => `true${p.nome}`)])
    if (this.planta.lotes.size !== lotes || primeira) this.urbanizar()
    if (primeira) this.crescer()
  }

  /** Volta ao terreno vazio e constrói tudo outra vez, em poucos segundos. */
  crescer() {
    for (const l of this.planta.lotes.values()) { l.feitos = 0; l.sujo = true }
    this.aCair = []
    this.postos = 0
    this.pressa = this.planta.historia.length / 9
    if (this.quieto) this.acabar()
  }

  /** Sem animações: fica logo tudo construído. */
  acabar() {
    this.pressa = Infinity
    this.obras(1)
    this.mudou = true
  }

  get dia() { return this.pressa ? this.planta.historia[Math.max(0, this.postos - 1)]?.dia : null }
  get comLuz() { return this.energia.guardados > 0 }

  urbanizar() {
    const { lotes } = this.planta, cantos = [[0, 0], [1, 0], ...[...lotes.values()].map(l => [l.gx, l.gy])]
    for (const [gx, gy] of cantos) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      const k = chave(gx + a, gy + b)
      if (!this.celulas.has(k)) this.celulas.set(k, { gx: gx + a, gy: gy + b, gente: [] })
    }
    for (const [k, c] of this.celulas) {
      c.lote = lotes.get(k)
      if (c.lote && c.lote.feitos === undefined) { c.lote.feitos = 0; c.lote.sujo = true }
      if (c.arvores) continue
      const r = acaso(sementeDe(k) + 99)
      c.arvores = Array.from({ length: 3 + Math.floor(r() * 5) }, () => [RUA + .8 + r() * 5.4, RUA + .8 + r() * 5.4, .7 + r() * .6, r()])
        .sort((a, b) => a[0] + a[1] - b[0] - b[1])
    }
    this.ordem = [...this.celulas.values()].sort((a, b) => a.gx + a.gy - b.gx - b.gy || a.gx - b.gx)
    this.povoar()
    if (!this.mexida) this.enquadrar()
  }

  povoar() {
    const r = Math.random, ruas = this.ordem.filter(c => c.lote || (!c.gy && (c.gx === 0 || c.gx === 1)))
    const nascer = (lista, quantos, fazer) => {
      while (lista.length < quantos) {
        const c = ruas[Math.floor(r() * ruas.length)]
        lista.push({ eixo: r() < .5 ? 'x' : 'y', linha: 0, pos: 0, ...fazer(), c })
        const e = lista.at(-1)
        e.linha = e.eixo === 'x' ? c.gy : c.gx            // anda ao longo do eixo, na rua `linha`
        e.pos = (e.eixo === 'x' ? c.gx : c.gy) * PASSO + r() * PASSO
      }
    }
    const blocos = this.planta.historia.length
    const um = l => l[Math.floor(r() * l.length)]
    nascer(this.gente, Math.min(160, 24 + Math.round(blocos / 170)), () => ({
      faixa: r() < .5 ? .3 : RUA - .3, sentido: r() < .5 ? 1 : -1, v: .7 + r() * .7, roupa: um(ROUPAS), pele: um(PELES), fase: r() * 7, noctivago: r(), obreiro: r() < .16,
    }))
    nascer(this.carros, Math.min(36, 4 + Math.round(blocos / 900)), () => {
      const faixa = r() < .5 ? 1 : 2
      return { faixa, sentido: faixa === 1 ? 1 : -1, v: 3 + r() * 2, cor: um(CARROS), carro: true }
    })
  }

  // -------------------------------------------------------------- vista

  medir() {
    const { clientWidth: L, clientHeight: A } = this.tela
    if (!L || (L === this.L && A === this.A)) return
    this.L = L
    this.A = A
    this.tela.width = Math.round(L * this.nitidez)
    this.tela.height = Math.round(A * this.nitidez)
    this.mexida ? this.aplicar() : this.enquadrar()
  }

  limites() {
    let e = 0, d = 0, c = 0, b = 0
    for (const { gx, gy } of this.celulas.values()) {
      const x = gx * PASSO, y = gy * PASSO
      e = Math.min(e, x - y - PASSO); d = Math.max(d, x + PASSO - y)
      c = Math.min(c, (x + y) / 2 - 10); b = Math.max(b, (x + y) / 2 + PASSO)
    }
    return { e: e - 2, d: d + 2, c, b: b + 3 }
  }

  enquadrar() {
    if (!this.L) return
    const { e, d, c, b } = this.limites(), largo = this.L > 1020
    const esq = largo ? 380 : 0, cima = 70, baixo = largo ? 16 : Math.min(330, this.A * .42)     // o painel e as abas
    this.zoom = Math.max(1.2, Math.min((this.L - esq) / (d - e), (this.A - cima - baixo) / (b - c)))
    this.centro = [esq + (this.L - esq) / 2 - (e + d) / 2 * this.zoom, cima + (this.A - cima - baixo) / 2 - (c + b) / 2 * this.zoom]
    this.mexida = false
    this.aplicar()
  }

  aplicar() {
    for (const c of this.celulas.values()) c.arvoredo = null
    for (const l of this.planta.lotes.values()) l.sujo = true
    this.mudou = true
  }

  aproximar(vezes, px = this.L / 2, py = this.A / 2) {
    const antes = this.zoom
    this.zoom = Math.min(26, Math.max(1.2, antes * vezes))
    const f = this.zoom / antes
    this.centro = [px - (px - this.centro[0]) * f, py - (py - this.centro[1]) * f]
    this.mexida = true
    this.aplicar()
  }

  arrastar(dx, dy) {
    this.centro[0] += dx
    this.centro[1] += dy
    this.mexida = this.mudou = true
  }

  ponto(x, y, z = 0) { return [this.centro[0] + (x - y) * this.zoom, this.centro[1] + ((x + y) / 2 - z * ALTO) * this.zoom] }

  /** O que está debaixo do rato: um lote, 'armazem', 'central' ou null. */
  procurar(px, py) {
    for (let i = this.ordem.length - 1; i >= 0; i--) {
      const { gx, gy, lote } = this.ordem[i], especial = !gy && (gx === 0 ? 'armazem' : gx === 1 ? 'central' : null)
      if (!especial && !lote?.feitos) continue
      const alto = especial ? (gx ? 9 : TANQUE) : lote.forma[lote.feitos - 1][2] + 1
      const [cx, cy] = this.ponto(gx * PASSO + RUA + LADO / 2, gy * PASSO + RUA + LADO / 2), meia = LADO * this.zoom
      const fora = Math.abs(px - cx)
      if (fora > meia) continue
      const folga = (meia - fora) / 2
      if (py < cy + folga && py > cy - folga - alto * ALTO * this.zoom) return { o: especial || lote, x: cx, y: cy - meia / 2 - alto * ALTO * this.zoom }
    }
    return null
  }

  // -------------------------------------------------------------- andar

  obras(dt) {
    const { historia } = this.planta
    if (this.pressa) {
      for (let n = Math.min(historia.length - this.postos, Math.ceil(this.pressa * dt)); n > 0; n--) {
        const { lote } = historia[this.postos++]
        lote.feitos++
        lote.sujo = true
      }
      if (this.postos === historia.length) this.pressa = 0
      return
    }
    // Ao vivo, os blocos descem um a um. Se vierem muitos de uma vez, descem mais depressa.
    this.porCair -= dt
    if (this.postos < historia.length && this.porCair <= 0) {
      const { lote } = historia[this.postos++]
      this.aCair.push({ lote, i: lote.feitos + this.aCair.filter(b => b.lote === lote).length, t: 0 })
      this.porCair = Math.min(.8, 3 / (historia.length - this.postos + 1))
    }
    for (const b of this.aCair) b.t += dt / QUEDA
    while (this.aCair[0]?.t >= 1) {
      const { lote } = this.aCair.shift()
      lote.feitos++
      lote.sujo = true
    }
  }

  passear(e, dt) {
    const antes = e.pos, depois = antes + e.sentido * e.v * dt
    const k = Math.round((antes - e.faixa) / PASSO), esquina = k * PASSO + e.faixa
    const daqui = (linha, pos, eixo) => this.celulas.get(eixo === 'x' ? chave(Math.floor(pos / PASSO), linha) : chave(linha, Math.floor(pos / PASSO)))
    if ((antes - esquina) * (depois - esquina) < 0 && Math.random() < .45) {
      const eixo = e.eixo === 'x' ? 'y' : 'x', pos = e.linha * PASSO + e.faixa
      if (daqui(k, pos, eixo)) {                          // vira na esquina, sem dar saltos
        e.eixo = eixo
        e.pos = pos
        e.linha = k
        if (!e.carro && Math.random() < .5) e.sentido *= -1
        e.c = daqui(e.linha, e.pos, e.eixo)
        return
      }
    }
    const c = daqui(e.linha, depois, e.eixo)
    if (c) {
      e.pos = depois
      e.c = c
    } else if (e.carro) {                                 // fim da rua: inversão de marcha
      e.faixa = 3 - e.faixa
      e.sentido *= -1
    } else e.sentido *= -1
  }

  andar(dt) {
    this.tempo += dt
    this.obras(dt)
    const { energia: en } = this
    en.guardados = Math.min(en.cabem, Math.max(0, en.guardados + (this.ritmo - en.gasto) / 60 * dt))
    for (const e of this.gente) this.passear(e, dt)
    for (const e of this.carros) this.passear(e, dt)

    // Tokens a cair no armazém: quanto mais depressa o Claude os gasta, mais chovem.
    if (this.ritmo && Math.random() < dt * Math.min(14, 1 + this.ritmo / 2e5)) this.chuva.push({ a: Math.random() * 7, r: Math.sqrt(Math.random()) * 2.1, z: TANQUE + 22, v: 0 })
    const nivel = this.nivel
    for (const t of this.chuva) { t.v += 22 * dt; t.z -= t.v * dt }
    this.chuva = this.chuva.filter(t => t.z > nivel)

    // Eletricidade: sai da central e vai pelas ruas até um prédio.
    const { lotes } = this.planta
    if (this.comLuz && lotes.size && this.impulsos.length < Math.min(90, 12 + lotes.size) && Math.random() < dt * 25) {
      const l = [...lotes.values()][Math.floor(Math.random() * lotes.size)]
      if (l.feitos) this.impulsos.push({ gx: l.gx, gy: l.gy, s: 0, primeiroX: Math.random() < .5 })
    }
    for (const i of this.impulsos) i.s += dt * 11
    this.impulsos = this.impulsos.filter(i => i.s < (Math.abs(i.gx - 1) + Math.abs(i.gy)) * PASSO)
    if (this.comLuz && Math.random() < dt * 5) this.fumo.push({ q: Math.random() < .5 ? 0 : 1, t: 0, d: Math.random() - .5 })
    for (const f of this.fumo) f.t += dt / 4
    this.fumo = this.fumo.filter(f => f.t < 1)
  }

  get nivel() { return .6 + (TANQUE - 1.2) * this.energia.guardados / this.energia.cabem }

  // -------------------------------------------------------------- desenhar

  tom(c, f = 1, a = 1) {
    const n = this.noite
    return rgb([c[0] * f * (1 - n * .74), c[1] * f * (1 - n * .67), c[2] * f * (1 - n * .46)].map(v => Math.min(255, v)), a)
  }

  poligono(pontos, cor, x = this.x) {
    x.fillStyle = cor
    x.beginPath()
    for (const [a, b] of pontos) x.lineTo(a, b)
    x.fill()
  }

  losango(x0, y0, x1, y1, z, cor) {
    this.poligono([this.ponto(x0, y0, z), this.ponto(x1, y0, z), this.ponto(x1, y1, z), this.ponto(x0, y1, z)], cor)
  }

  caixa(x0, y0, z0, l, c, a, cor) {
    const x1 = x0 + l, y1 = y0 + c, z1 = z0 + a, p = (x, y, z) => this.ponto(x, y, z)
    this.poligono([p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)], this.tom(cor, .84))
    this.poligono([p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0), p(x1, y0, z0)], this.tom(cor, .66))
    this.losango(x0, y0, x1, y1, z1, this.tom(cor, 1.06))
  }

  /** Pinta o prédio de um lote numa imagem à parte. Só se repete quando ganha blocos ou muda a luz. */
  pintar(lote) {
    const q = this.zoom * this.nitidez, n = lote.feitos, f = lote.forma
    const alto = n ? f[n - 1][2] + 1 : 0
    const tela = lote.imagem ??= document.createElement('canvas')
    tela.width = Math.ceil(2 * LADO * q) + 2
    tela.height = Math.ceil((LADO + alto * ALTO) * q) + 2
    lote.alto = alto
    lote.zoom = this.zoom
    lote.sujo = false
    const x = tela.getContext('2d'), s = lote.semente
    const base = misturar(FACHADAS[Math.abs(sementeDe(lote.dono.nome)) % FACHADAS.length], [255, 250, 240], (Math.abs(s) % 5) * .07)
    const p = (a, b, c) => [(a - b + LADO) * q + 1, ((a + b) / 2 + (alto - c) * ALTO) * q + 1]
    const ha = new Uint8Array(512 * 4)
    const onde = (a, b, c) => a + b * 8 + c * 64
    for (let i = 0; i < n; i++) ha[onde(...f[i])] = 1
    const existe = (a, b, c) => a < LADO && b < LADO && ha[onde(a, b, c)]
    const telhado = lote.dono.solta ? [196, 98, 66] : [150, 152, 150]
    const acesas = this.comLuz ? .12 + this.noite * .56 : 0
    const linha = q > 4
    x.lineWidth = Math.max(.5, q * .07)
    for (let i = 0; i < n; i++) {
      const [a, b, c] = f[i], tinta = .95 + ruido(a, b, c, s) * .1
      const janela = (c % 2 === 1), faces = []
      if (!existe(a, b + 1, c)) faces.push([.84, [a, b + 1, c], [1, 0]])
      if (!existe(a + 1, b, c)) faces.push([.66, [a + 1, b, c], [0, 1]])
      for (const [luz, [u, v, w], [du, dv]] of faces) {
        const quadro = m => [p(u + du * m, v + dv * m, w + 1 - m), p(u + du * (1 - m), v + dv * (1 - m), w + 1 - m), p(u + du * (1 - m), v + dv * (1 - m), w + m), p(u + du * m, v + dv * m, w + m)]
        this.poligono(quadro(0), this.tom(base, luz * tinta), x)
        if (linha) { x.strokeStyle = this.tom(base, luz * .8); x.stroke() }
        if (!janela) continue
        const acesa = ruido(a + du * 9, b + dv * 9, c, s + 5) < acesas
        this.poligono(quadro(.2), acesa && this.noite > .15 ? rgb([255, 214 - ruido(a, b, c, 3) * 40, 130]) : this.tom([92, 122, 146], luz * 1.1), x)
      }
      if (!existe(a, b, c + 1)) {
        this.poligono([p(a, b, c + 1), p(a + 1, b, c + 1), p(a + 1, b + 1, c + 1), p(a, b + 1, c + 1)], this.tom(n === f.length ? telhado : base, 1.07 * tinta), x)
        if (linha) { x.strokeStyle = this.tom(n === f.length ? telhado : base, .88); x.stroke() }
      }
    }
  }

  chao(c) {
    const x = c.gx * PASSO, y = c.gy * PASSO, r = RUA, f = PASSO
    const falta = (a, b) => !this.celulas.has(chave(c.gx + a, c.gy + b))
    // A cidade assenta numa placa: só se vê a espessura onde ela acaba.
    const lado = (a, b, k) => this.poligono([this.ponto(...a), this.ponto(...b), this.ponto(...b, -2), this.ponto(...a, -2)], this.tom([128, 96, 66], k))
    if (falta(0, 1)) lado([x, y + f], [x + f, y + f], .9)
    if (falta(1, 0)) lado([x + f, y], [x + f, y + f], .7)
    this.losango(x - .03, y - .03, x + f + .03, y + f + .03, 0, this.tom([196, 190, 178]))          // passeio
    this.losango(x + .6, y - .03, x + r - .6, y + f + .03, 0, this.tom([92, 96, 102]))
    this.losango(x - .03, y + .6, x + f + .03, y + r - .6, 0, this.tom([92, 96, 102]))
    this.losango(x + r, y + r, x + f, y + f, 0, this.tom(c.lote?.feitos ? [176, 164, 142] : [126, 164, 92]))
    // O cabo da eletricidade vai no meio da rua.
    const cabo = this.comLuz ? rgb(OURO, .35 + this.noite * .4) : this.tom([60, 62, 66])
    const g = this.x
    g.strokeStyle = cabo
    g.lineWidth = Math.max(.6, this.zoom * .14)
    g.beginPath()
    g.moveTo(...this.ponto(x + r / 2, y)); g.lineTo(...this.ponto(x + r / 2, y + f))
    g.moveTo(...this.ponto(x, y + r / 2)); g.lineTo(...this.ponto(x + f, y + r / 2))
    g.stroke()
  }

  arvore(x, y, t, v) {
    const g = this.x, [a, b] = this.ponto(x, y), z = this.zoom * t
    g.fillStyle = this.tom([110, 78, 52])
    g.fillRect(a - z * .12, b - z * 1.1, z * .24, z * 1.1)
    for (const [dx, dy, r, k] of [[0, 1.75, 1, .86], [-.22, 2.05, .66, 1.06]]) {
      g.fillStyle = this.tom(misturar([88, 138, 72], [128, 156, 70], v), k)
      g.beginPath(); g.arc(a + dx * z, b - dy * z, r * z, 0, 7); g.fill()
    }
  }

  /** Desenha numa imagem à parte, com o ponto (x, y) do terreno em (a, b). */
  aparte(tela, largura, altura, centro, desenhar) {
    const { x, centro: antes } = this
    tela.width = Math.ceil(largura * this.nitidez)
    tela.height = Math.ceil(altura * this.nitidez)
    this.x = tela.getContext('2d')
    this.x.setTransform(this.nitidez, 0, 0, this.nitidez, 0, 0)
    this.centro = centro
    desenhar()
    this.x = x
    this.centro = antes
    return tela
  }

  jardim(c) {
    const z = this.zoom, l = 2 * (LADO + 2) * z, a = (LADO + 5) * z, [px, py] = this.ponto(c.gx * PASSO + RUA, c.gy * PASSO + RUA)
    c.arvoredo ??= this.aparte(document.createElement('canvas'), l, a,
      [this.centro[0] - px + l / 2, this.centro[1] - py + 4 * z], () => {
        for (const [x, y, t, v] of c.arvores) this.arvore(c.gx * PASSO + x, c.gy * PASSO + y, t, v)
      })
    this.x.drawImage(c.arvoredo, px - l / 2, py - 4 * z, c.arvoredo.width / this.nitidez, c.arvoredo.height / this.nitidez)
  }

  onde(e) { return e.eixo === 'x' ? [e.pos, e.linha * PASSO + e.faixa] : [e.linha * PASSO + e.faixa, e.pos] }

  pessoa(e) {
    if (e.noctivago < this.noite * .55) return            // à noite, mais de metade está em casa
    const g = this.x, [a, b] = this.ponto(...this.onde(e)), z = this.zoom, passo = Math.sin(this.tempo * e.v * 9 + e.fase)
    const salto = Math.abs(passo) * z * .07
    g.fillStyle = this.tom([50, 52, 66])
    g.fillRect(a - z * .2 + passo * z * .07, b - z * .5, z * .16, z * .5)
    g.fillRect(a + z * .04 - passo * z * .07, b - z * .5, z * .16, z * .5)
    g.fillStyle = this.tom(e.obreiro ? [246, 130, 38] : e.roupa)
    g.fillRect(a - z * .25, b - z * 1.1 - salto, z * .5, z * .66)
    g.fillStyle = this.tom(e.pele)
    g.beginPath(); g.arc(a, b - z * 1.33 - salto, z * .24, 0, 7); g.fill()
    g.fillStyle = e.obreiro ? this.tom([255, 214, 50]) : this.tom([70, 48, 36])
    g.beginPath(); g.arc(a, b - z * 1.38 - salto, z * .26, Math.PI, 0); g.fill()
    if (!this.comLuz && this.noite > .4) this.luzir(a + z * .3, b - z * .8, z * 2.4, .7)        // sem luz na cidade, levam lanternas
  }

  carro(e) {
    const [x, y] = this.onde(e), c = e.eixo === 'x' ? [1.7, .8] : [.8, 1.7]
    this.caixa(x - c[0] / 2, y - c[1] / 2, .12, c[0], c[1], .42, e.cor)
    this.caixa(x - c[0] * .28, y - c[1] * .28, .54, c[0] * .56, c[1] * .56, .34, [70, 88, 104])
    if (this.noite < .3) return
    const d = e.sentido * .95, [a, b] = e.eixo === 'x' ? this.ponto(x + d, y, .3) : this.ponto(x, y + d, .3)
    this.luzir(a, b, this.zoom * 2.6, this.noite * .8)
  }

  luzir(a, b, r, forca) {
    const g = this.x
    g.globalAlpha = forca
    g.drawImage(this.ouro, a - r, b - r, r * 2, r * 2)
    g.globalAlpha = 1
  }

  token(a, b, t) {                                        // um cubinho dourado
    const d = (pts, k) => this.poligono(pts.map(([u, v]) => [a + u * t, b + v * t]), rgb(OURO.map(c => Math.min(255, c * k))))
    d([[0, -1.1], [1, -.6], [0, -.1], [-1, -.6]], 1.15)
    d([[-1, -.6], [0, -.1], [0, 1], [-1, .5]], .88)
    d([[1, -.6], [0, -.1], [0, 1], [1, .5]], .68)
  }

  /** Os tokens guardados. São muitos cubinhos, por isso só se repetem quando o nível muda. */
  cheio(a, b0, R, e, nivel) {
    const z = this.zoom, alto = Math.ceil((TANQUE * ALTO + 8) * z), quando = [z, Math.round(nivel * 20)].join()
    if (quando !== this.tinha) {
      this.tinha = quando
      this.monte = this.aparte(this.monte ?? document.createElement('canvas'), 2 * R, alto, this.centro, () => {
        const g = this.x, y = h => alto - 4 * z - h * ALTO * z, luz = g.createLinearGradient(0, 0, 2 * R, 0)
        for (const [t, k] of [[0, .62], [.3, 1], [.62, .84], [1, .5]]) luz.addColorStop(t, rgb(OURO.map(c => c * k)))
        g.fillStyle = luz
        g.beginPath()
        g.ellipse(R, y(.5), R * .93, e * .93, 0, 0, Math.PI)
        g.ellipse(R, y(nivel), R * .93, e * .93, 0, Math.PI, 0)
        g.fill(); g.clip()
        for (let h = .9, i = 0; h < nivel; h += .62, i++) for (let k = -5; k <= 5; k++) {
          const u = (k + (i % 2) / 2) / 5.4
          if (Math.abs(u) < .95) this.token(R + u * R * .93, y(h) + Math.sqrt(1 - u * u) * e * .9, z * .25 * (.85 + ruido(i, k, 1, 1) * .3))
        }
      })
    }
    this.x.drawImage(this.monte, a - R, b0 - alto + 4 * z, this.monte.width / this.nitidez, this.monte.height / this.nitidez)
  }

  armazem() {
    const g = this.x, z = this.zoom, m = RUA + LADO / 2, R = 2.7 * z * 1.2, e = R / 2
    const [a, b0] = this.ponto(m, m), y = h => b0 - h * ALTO * z, nivel = this.nivel
    const oval = (h, r = 1) => { g.beginPath(); g.ellipse(a, y(h), R * r, e * r, 0, 0, 7) }
    const tubo = (de, ate, r = 1) => {
      g.beginPath()
      g.ellipse(a, y(de), R * r, e * r, 0, 0, Math.PI)
      g.ellipse(a, y(ate), R * r, e * r, 0, Math.PI, 0)
      g.closePath()
    }
    this.caixa(RUA + .2, RUA + .2, 0, LADO - .4, LADO - .4, .5, [168, 172, 174])
    if (this.energia.guardados) this.luzir(a, y(nivel / 2 + 1), z * 13, .25 + this.noite * .55)
    g.fillStyle = this.tom([196, 222, 232], 1, .3); tubo(.5, TANQUE); g.fill()
    if (this.energia.guardados) {
      this.cheio(a, b0, R, e, nivel)
      g.fillStyle = rgb([255, 224, 140]); oval(nivel, .93); g.fill()
    }
    g.save()
    g.beginPath(); g.rect(a - R, y(TANQUE + 40), 2 * R, y(nivel) - y(TANQUE + 40) + e); g.clip()
    for (const t of this.chuva) this.token(a + Math.cos(t.a) * t.r * z, y(t.z) + Math.sin(t.a) * t.r * z / 2, z * .42)
    g.restore()
    g.strokeStyle = this.tom([120, 128, 132]); g.lineWidth = Math.max(1, z * .3)
    for (const h of [.5, TANQUE / 3, TANQUE * 2 / 3]) { g.beginPath(); g.ellipse(a, y(h), R, e, 0, 0, Math.PI); g.stroke() }
    oval(TANQUE); g.stroke()
    g.fillStyle = rgb([255, 255, 255], .2 - this.noite * .1); g.fillRect(a - R * .68, y(TANQUE) + e * .7, R * .2, y(.5) - y(TANQUE))
  }

  central() {
    const g = this.x, z = this.zoom, x = PASSO + RUA, y = RUA
    this.caixa(x, y, 0, LADO, LADO, .2, [150, 152, 150])
    const torre = (u, v, i) => {
      const [a, b] = this.ponto(u, v, .2), h = 7.4 * ALTO * z, r = 1.75 * z, e = .5
      const luz = g.createLinearGradient(a - r, 0, a + r, 0)
      luz.addColorStop(0, this.tom([226, 222, 212], .95)); luz.addColorStop(.35, this.tom([236, 232, 222], 1.05)); luz.addColorStop(1, this.tom([226, 222, 212], .6))
      g.fillStyle = luz
      g.beginPath()
      g.moveTo(a - r, b); g.quadraticCurveTo(a - r * .5, b - h * .6, a - r * .74, b - h)
      g.lineTo(a + r * .74, b - h); g.quadraticCurveTo(a + r * .5, b - h * .6, a + r, b)
      g.ellipse(a, b, r, r * e, 0, 0, Math.PI)
      g.fill()
      g.fillStyle = this.tom([96, 92, 88]); g.beginPath(); g.ellipse(a, b - h, r * .74, r * .74 * e, 0, 0, 7); g.fill()
      for (const f of this.fumo) if (f.q === i) {
        g.fillStyle = this.tom([250, 250, 250], 1, .5 * (1 - f.t))
        g.beginPath(); g.arc(a + (f.d + f.t * 2.5) * z, b - h - f.t * 8 * z, (1 + f.t * 2) * z, 0, 7); g.fill()
      }
    }
    torre(x + 1.9, y + 2, 0)
    torre(x + 5, y + 2, 1)
    this.caixa(x + .5, y + 4.3, .2, 6, 2.3, 2.3, [204, 92, 62])
    for (let i = 0; i < 4; i++) {                         // janelas da sala das máquinas
      const u = x + 1 + i * 1.4, p = (a, h) => this.ponto(a, y + 6.6, h)
      this.poligono([p(u, 1.9), p(u + .9, 1.9), p(u + .9, .9), p(u, .9)], this.comLuz ? rgb([255, 226, 150]) : this.tom([60, 70, 80]))
    }
    if (this.comLuz) this.luzir(...this.ponto(x + 3.5, y + 6.6, 1.4), z * 6, .25 + this.noite * .5)
  }

  grua(lote, x, y) {
    const g = this.x, z = this.zoom, h = lote.alto + 6, [a, b] = this.ponto(x - .4, y - .4), topo = b - h * ALTO * z
    const giro = this.quieto ? .6 : this.tempo * .25 + lote.semente, dx = Math.cos(giro), dy = Math.sin(giro) / 2
    g.strokeStyle = this.tom([246, 176, 36]); g.lineWidth = Math.max(1, z * .28)
    g.beginPath()
    g.moveTo(a, b); g.lineTo(a, topo - z * 1.5)
    g.moveTo(a - dx * 3 * z, topo - dy * 3 * z); g.lineTo(a + dx * 8 * z, topo + dy * 8 * z)
    g.stroke()
    g.lineWidth = Math.max(.5, z * .08)
    g.beginPath()
    g.moveTo(a - dx * 3 * z, topo - dy * 3 * z); g.lineTo(a, topo - z * 1.5); g.lineTo(a + dx * 8 * z, topo + dy * 8 * z)
    g.moveTo(a + dx * 6 * z, topo + dy * 6 * z); g.lineTo(a + dx * 6 * z, topo + (dy * 6 + 2.4) * z)
    g.stroke()
    if (this.noite > .3) { g.fillStyle = '#ff4a38'; g.beginPath(); g.arc(a, topo - z * 1.5, Math.max(1, z * .22), 0, 7); g.fill() }
  }

  predio(c) {
    const { lote } = c, z = this.zoom, x = c.gx * PASSO + RUA, y = c.gy * PASSO + RUA
    if (!lote.imagem) this.pintar(lote)
    const k = z / lote.zoom / this.nitidez
    const emObras = !this.pressa && lote === lote.dono.lotes.at(-1) && this.ativos.has(`${lote.dono.solta}${lote.dono.nome}`)
    if (emObras) this.grua(lote, x, y)
    const [a, b] = this.ponto(x, y, lote.alto)
    if (lote.alto) this.x.drawImage(lote.imagem, a - LADO * z - k, b - k, lote.imagem.width * k, lote.imagem.height * k)
    for (const q of this.aCair) if (q.lote === lote) {
      const [u, v, w] = lote.forma[q.i], cor = FACHADAS[Math.abs(sementeDe(lote.dono.nome)) % FACHADAS.length]
      this.caixa(x + u, y + v, w + 16 * (1 - q.t ** 2), 1, 1, 1, misturar(cor, OURO, 1 - q.t))
    }
  }

  desenhar() {
    const g = this.x, altura = solEm(this.agora()).altura, ceu = ceuPara(altura)
    const noite = Math.round(Math.min(1, Math.max(0, (6 - altura) / 14)) * 25) / 25
    if (noite !== this.noite || this.comLuz !== this.tinhaLuz) this.aplicar()
    this.noite = noite
    this.tinhaLuz = this.comLuz
    this.mudou = false
    g.setTransform(this.nitidez, 0, 0, this.nitidez, 0, 0)

    for (const c of this.ordem) c.gente.length = 0
    for (const e of this.gente) e.c.gente.push(e)
    for (const e of this.carros) e.c.gente.push(e)
    const meio = RUA / 2
    for (const i of this.impulsos) {                      // da central até ao lote, pelo meio da rua
      const lx = Math.abs(i.gx - 1) * PASSO, ly = Math.abs(i.gy) * PASSO, sx = Math.sign(i.gx - 1), sy = Math.sign(i.gy)
      const px = i.primeiroX ? Math.min(i.s, lx) : Math.max(0, i.s - ly), py = i.primeiroX ? Math.max(0, i.s - lx) : Math.min(i.s, ly)
      const p = [PASSO + meio + px * sx, meio + py * sy]
      this.celulas.get(chave(Math.floor(p[0] / PASSO), Math.floor(p[1] / PASSO)))?.gente.push({ impulso: p })
    }

    const visivel = c => {
      const [a, b] = this.ponto(c.gx * PASSO + PASSO / 2, c.gy * PASSO + PASSO / 2), m = PASSO * this.zoom
      return a > -m && a < this.L + m && b > -m && b < this.A + m + 45 * this.zoom
    }
    const aVista = this.ordem.filter(visivel)
    let abertos = 0
    for (const l of this.planta.lotes.values()) if (l.feitos) abertos++
    const vista = [this.zoom, ...this.centro, noite, altura.toFixed(1), this.comLuz, abertos, this.ordem.length, this.L, this.A].join()
    if (vista !== this.vista) {
      this.vista = vista
      this.terra = this.aparte(this.terra ?? document.createElement('canvas'), this.L, this.A, this.centro, () => {
        const ar = this.x.createLinearGradient(0, 0, 0, this.A)
        ar.addColorStop(0, rgb(ceu.cima)); ar.addColorStop(.6, rgb(ceu.meio)); ar.addColorStop(1, rgb(ceu.fundo))
        this.x.fillStyle = ar
        this.x.fillRect(0, 0, this.L, this.A)
        for (const c of aVista) this.chao(c)
      })
    }
    g.drawImage(this.terra, 0, 0, this.L, this.A)
    // Só se pintam alguns prédios por imagem. Os outros esperam a vez, esticados do tamanho que tinham.
    const prazo = performance.now() + 5
    for (const c of aVista) if (c.lote?.sujo && c.lote.feitos) {
      this.pintar(c.lote)
      if (performance.now() > prazo) { this.mudou = true; break }
    }
    for (const c of aVista) {
      // Quem anda nas ruas de uma célula está sempre atrás do prédio dela e à frente dos anteriores.
      const fundura = e => { const [u, v] = e.impulso ?? this.onde(e); return u + v }
      for (const e of c.gente.sort((a, b) => fundura(a) - fundura(b))) {
        if (e.impulso) {
          const [a, b] = this.ponto(...e.impulso, .15)
          this.luzir(a, b, this.zoom * 2, .5 + this.noite * .5)
          this.token(a, b, this.zoom * .22)
        } else e.carro ? this.carro(e) : this.pessoa(e)
      }
      if (!c.gy && c.gx === 0) this.armazem()
      else if (!c.gy && c.gx === 1) this.central()
      else if (c.lote && (c.lote.feitos || this.aCair.some(q => q.lote === c.lote))) this.predio(c)
      else this.jardim(c)
    }
  }
}
