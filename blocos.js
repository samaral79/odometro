// O motor de blocos: texturas de 8 x 8 feitas à mão, cubos, pessoas e a câmara.
// Tudo é desenhado em píxeis do ecrã, com cubos de tamanho inteiro, para os blocos encaixarem sem falhas.

import { brilho, misturar, rgb } from './estrada.js'
import { acaso, sementeDe } from './planta.js'

export const OURO = [255, 196, 72]
export const FACHADAS = [[229, 160, 148], [236, 200, 117], [143, 180, 207], [160, 194, 158], [236, 229, 216], [213, 154, 91], [199, 105, 74], [181, 163, 201], [122, 168, 168]]
const ROUPAS = [[214, 64, 52], [52, 104, 176], [240, 238, 228], [70, 140, 92], [236, 178, 60], [150, 84, 150], [60, 140, 150]]
const PELES = [[244, 208, 178], [214, 164, 122], [150, 100, 70], [96, 62, 44]]
const CABELOS = [[70, 48, 36], [32, 28, 28], [196, 150, 84], [150, 76, 40], [190, 190, 190]]
const N = 8                                               // píxeis de lado de uma textura
const SOMBRA = { c: 1.06, e: .84, d: .66 }                // cima, lado esquerdo, lado direito

export const ruido = (a, b, c, d) => acaso(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ d)()

// ---------------------------------------------------------------- texturas

const grao = (cor, f = .1) => (u, v, face, r) => { const k = 1 - f + 2 * f * r(); return cor.map(c => c * k) }
const terra = grao([134, 96, 67], .14), pedra = grao([130, 131, 134], .08), asfalto = grao([84, 87, 94], .06), verde = grao([112, 164, 78], .12), seca = grao([186, 166, 92], .1)
const acesa = c => [...c, 1]                              // o quarto número diz que brilha de noite
const relvado = cima => (u, v, face, r) => face === 'c' || v < 2 + (u * 5 % 3 === 1) ? cima(u, v, face, r) : terra(u, v, face, r)
const cabo = (aoX, aoY, liga) => (u, v, face, r) => face === 'c' && ((aoX && v > 2 && v < 5) || (aoY && u > 2 && u < 5))
  ? liga ? acesa(OURO.map(c => c * (.8 + r() * .2))) : [52, 54, 60] : asfalto(u, v, face, r)

const TEXTURAS = {
  terra, pedra, asfalto,
  relva: relvado(verde), seca: relvado(seca),
  flores: (u, v, face, r) => face === 'c' && r() < .07 ? [[240, 90, 80], [250, 220, 90], [245, 245, 245]][Math.floor(r() * 3)] : TEXTURAS.relva(u, v, face, r),
  passeio: (u, v, face, r) => grao([190, 186, 176], .04)(u, v, face, r).map(c => c * (!u || !v ? .88 : 1)),
  pedregulho: (u, v, face, r) => grao([126, 127, 128], .1)(u, v, face, r).map(c => c * ((u + (v >> 2) * 2) % 4 === 0 || v % 4 === 0 ? .72 : 1.05)),
  tijolo: (u, v, face, r) => v % 4 === 3 || (u + (v >> 2) * 4) % 8 === 3 ? [184, 172, 160] : grao([176, 82, 60], .08)(u, v, face, r),
  tabuas: (u, v, face, r) => grao([176, 136, 84], .07)(u, v, face, r).map(c => c * (v % 4 === 3 ? .7 : 1)),
  tronco: (u, v, face, r) => grao([108, 80, 50], .06)(u, v, face, r).map(c => c * (u % 3 === 0 ? .78 : 1)),
  folhas: (u, v, face, r) => grao([84, 138, 62], .16)(u, v, face, r).map(c => c * (r() < .16 ? .66 : 1)),
  outono: (u, v, face, r) => grao([196, 134, 56], .16)(u, v, face, r).map(c => c * (r() < .16 ? .7 : 1)),
  ouro: (u, v, face, r) => acesa(misturar(OURO, [255, 244, 190], !u || !v ? .75 : r() * .25).map(c => c * (u === 7 || v === 7 ? .74 : 1))),
  diamante: (u, v, face, r) => misturar([74, 206, 204], [206, 255, 250], !u || !v ? .7 : (u + v) % 5 === 0 ? .5 : r() * .2).map(c => c * (u === 7 || v === 7 ? .76 : 1)),
  ferro: (u, v, face, r) => grao([202, 206, 208], .03)(u, v, face, r).map(c => c * (u === 7 || v === 7 ? .82 : 1)),
  escuro: grao([66, 70, 78], .08),
  cobre: (u, v, face, r) => grao([200, 116, 78], .06)(u, v, face, r).map(c => c * (v % 2 ? .84 : 1)),
  betao: grao([210, 207, 198], .035),
  azulejo: (u, v, face, r) => grao([92, 168, 176], .05)(u, v, face, r).map(c => c * (u % 4 === 3 || v % 4 === 3 ? 1.2 : 1)),
  agua: (u, v, face, r) => misturar([52, 112, 206], [120, 176, 240], (u + v * 3) % 7 === 0 ? .7 : r() * .2),
  cogumelo: (u, v, face, r) => (u % 5 === 1 || u % 5 === 2) && v % 4 === 1 ? [240, 232, 216] : grao([196, 50, 42], .08)(u, v, face, r),
  esgoto: (u, v, face, r) => misturar([126, 120, 40], [186, 176, 76], (u + v * 3) % 7 === 0 ? .6 : r() * .25),
  lodo: (u, v, face, r) => u > 1 && u < 6 && v > 1 && v < 6 ? grao([88, 72, 40], .16)(u, v, face, r) : grao([118, 128, 58], .1)(u, v, face, r),
  carvao: (u, v, face, r) => [[1, 1], [2, 1], [5, 2], [5, 3], [2, 5], [3, 5], [6, 6]].some(([a, b]) => a === u && b === v) ? [40, 40, 44] : pedra(u, v, face, r),
  janelao: (u, v, face, r) => face !== 'c' && u > 0 && u < 7 && v > 1 && v < 6 ? acesa([255, 224, 150]) : TEXTURAS.tijolo(u, v, face, r),
  janelaoEscuro: (u, v, face, r) => face !== 'c' && u > 0 && u < 7 && v > 1 && v < 6 ? [60, 72, 84] : TEXTURAS.tijolo(u, v, face, r),
  porta: (u, v, face, r) => face !== 'c' && u > 1 && u < 6 && v > 1 ? (u === 5 && v === 5 ? [240, 200, 90] : [112, 74, 44]) : TEXTURAS.tabuas(u, v, face, r),
  casa: (u, v, face, r) => face !== 'c' && u > 1 && u < 6 && v > 1 && v < 6 ? [120, 160, 186] : TEXTURAS.tabuas(u, v, face, r),
  casaAcesa: (u, v, face, r) => face !== 'c' && u > 1 && u < 6 && v > 1 && v < 6 ? acesa([255, 220, 140]) : TEXTURAS.tabuas(u, v, face, r),
  telha: (u, v, face, r) => grao([200, 100, 68], .07)(u, v, face, r).map(c => c * (v % 4 === 3 ? .8 : 1)),
  laje: grao([154, 156, 156], .05),
  fornalha: (u, v, face, r) => face !== 'c' && u > 0 && u < 7 && v > 2 && v < 7 ? acesa([255, 120 + r() * 110, 40]) : TEXTURAS.pedregulho(u, v, face, r),
  apagada: (u, v, face, r) => face !== 'c' && u > 0 && u < 7 && v > 2 && v < 7 ? [36, 34, 36] : TEXTURAS.pedregulho(u, v, face, r),
}
Object.assign(TEXTURAS, {
  piso: (u, v, face, r) => face !== 'c' ? grao([120, 124, 132], .05)(u, v, face, r) : !u || !v ? [118, 122, 130] : u % 2 && v % 2 && (u + v) % 4 === 2 ? [88, 92, 100] : grao([182, 186, 192], .02)(u, v, face, r),
  tecla: (u, v, face, r) => !u || !v || u === 7 || v === 7 ? [70, 72, 78] : face === 'c' ? [226, 224, 218] : [176, 174, 168],
  rackQuente: (u, v, face, r) => face === 'e' && u > 3 && u < 7 && !(v % 2) ? acesa([255, 60 + ruido(u, v, 3, 1) * 60, 40]) : TEXTURAS.rack0(u, v, face === 'e' ? 'x' : face, r),
  rackDorme: (u, v, face, r) => face !== 'e' ? TEXTURAS.rack0(u, v, face, r) : u === 6 && v === 2 ? acesa([150, 40, 30]) : TEXTURAS.rack0(u, v, 'x', r),
  marfim: (u, v, face, r) => grao([240, 236, 224], .025)(u, v, face, r).map(c => c * (face !== 'c' && (v === 7 || !u) ? .92 : 1)),
  marfimJanela: (u, v, face, r) => face !== 'c' && u > 1 && u < 6 && v > 0 && v < 7 ? (u + v === 6 ? [140, 150, 156] : [84, 92, 100]) : TEXTURAS.marfim(u, v, face, r),
  marfimAceso: (u, v, face, r) => face !== 'c' && u > 1 && u < 6 && v > 0 && v < 7 ? acesa([255, 218, 142]) : TEXTURAS.marfim(u, v, face, r),
  barro: grao([217, 119, 87], .05),
  carvaoLiso: grao([40, 39, 37], .05),
  musgo: (u, v, face, r) => face === 'c' || v < 2 + (u * 5 % 3 === 1) ? grao([88, 122, 62], .14)(u, v, face, r) : grao([86, 80, 78], .1)(u, v, face, r),
  cinza: grao([96, 88, 88], .12),
  ardosia: (u, v, face, r) => grao([84, 86, 100], .09)(u, v, face, r).map(c => c * (v % 3 === 2 && r() < .6 ? .78 : 1)),
  basalto: (u, v, face, r) => grao([74, 66, 70], .1)(u, v, face, r).map(c => c * (face !== 'c' && u % 3 === 0 ? .74 : 1)),
  lava: (u, v, face, r) => acesa(misturar([232, 84, 20], [255, 210, 80], (u + v * 3) % 7 === 0 ? .8 : r() * .4)),
  cristal: (u, v, face, r) => acesa(misturar([142, 84, 206], [232, 196, 255], (u + v) % 4 === 0 ? .7 : r() * .25).map(c => c * (face === 'd' ? .8 : 1))),
  bau: (u, v, face, r) => face !== 'c' && v === 3 && u > 2 && u < 5 ? acesa([255, 214, 90]) : grao([170, 112, 50], .05)(u, v, face, r).map(c => c * (!u || u === 7 || !v || v === 7 || v === 3 ? .55 : 1)),
})
// Cada minério aparece na rocha do seu andar.
const PINTAS = [[1, 2], [2, 2], [2, 1], [5, 4], [6, 4], [5, 5], [1, 6], [2, 6], [5, 1]]
for (const [nome, cor, brilha] of [['carvao', [36, 36, 40]], ['ferro', [226, 178, 144]], ['ouro', [255, 206, 84], 1], ['diamante', [120, 244, 238], 1]]) {
  ['pedra', 'ardosia', 'basalto'].forEach((rocha, andar) => {
    TEXTURAS[nome + andar] = (u, v, face, r) => PINTAS.some(([a, b]) => a === u && b === v) ? brilha ? acesa(cor) : cor : TEXTURAS[rocha](u, v, face, r)
  })
}
// Os armários dos servidores: a frente tem luzinhas, e cada variante acende umas diferentes.
for (let n = 0; n < 3; n++) TEXTURAS[`rack${n}`] = (u, v, face, r) => {
  if (face === 'c') return grao([46, 48, 54], .05)(u, v, face, r)
  if (face === 'd') return v % 2 ? [30, 32, 36] : [50, 52, 58]
  if (!u || u === 7) return [72, 74, 80]
  if (v % 2) return [26, 28, 32]
  if (face === 'e' && u > 3 && u < 7 && ruido(u, v, n, 9) < .55) return acesa([[80, 224, 110], [90, 170, 255], [255, 170, 60]][Math.floor(ruido(v, u, n, 4) * 3)])
  return [44, 46, 52]
}
for (const liga of [0, 1]) for (const [nome, x, y] of [['X', 1, 0], ['Y', 0, 1], ['XY', 1, 1]]) TEXTURAS[`cabo${nome}${liga}`] = cabo(x, y, liga)
// Cada fachada tem três tons, e em cada um há parede (f), janela às escuras (j) e janela acesa (a).
FACHADAS.forEach((cor, i) => {
  for (let tom = 0; tom < 3; tom++) {
    const parede = (u, v, face, r) => grao(misturar(cor, [255, 250, 240], tom * .14), .035)(u, v, face, r).map(c => c * (face !== 'c' && (v === 7 || !u) ? .88 : 1))
    const vidro = (u, v, face) => face !== 'c' && u > 1 && u < 6 && v > 1 && v < 6
    TEXTURAS[`f${i}${tom}`] = parede
    TEXTURAS[`j${i}${tom}`] = (u, v, face, r) => vidro(u, v, face) ? (u + v === 5 || u + v === 6 ? [150, 180, 200] : [88, 118, 142]) : parede(u, v, face, r)
    TEXTURAS[`a${i}${tom}`] = (u, v, face, r) => vidro(u, v, face) ? acesa(u + v < 6 ? [255, 236, 176] : [255, 208, 120]) : parede(u, v, face, r)
  }
})

const tingir = (c, f, n) => [c[0] * f * (1 - n * .74), c[1] * f * (1 - n * .67), c[2] * f * (1 - n * .46)].map(v => Math.min(255, v))

/** Guarda cada cubo já desenhado. Desenhar um cubo passa a ser copiar uma imagem. */
class Paleta {
  constructor() { this.cubos = new Map(); this.faces = new Map() }

  preparar(q, h, noite) {
    if (noite !== this.noite) this.faces.clear()
    if (noite === this.noite && q === this.q) return false
    this.cubos.clear()
    Object.assign(this, { q, h, noite })
    return true
  }

  face(nome, face) {
    const k = face + nome
    let tela = this.faces.get(k)
    if (tela) return tela
    this.faces.set(k, tela = document.createElement('canvas'))
    tela.width = tela.height = N
    const x = tela.getContext('2d'), r = acaso(sementeDe(k)), pintar = TEXTURAS[nome]
    for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
      const c = pintar(u, v, face, r)
      x.fillStyle = rgb(c[3] && this.noite > .15 ? c.slice(0, 3).map(n => n * (face === 'd' ? .92 : 1)) : tingir(c, SOMBRA[face], this.noite))
      x.fillRect(u, v, 1, 1)
    }
    return tela
  }

  /** `m` diz que faces se veem: 1 cima, 2 esquerda, 4 direita. */
  cubo(nome, m, cima = nome) {
    const k = `${nome}|${cima}|${m}`
    let tela = this.cubos.get(k)
    if (tela) return tela
    const { q, h } = this, s = .6 / q
    this.cubos.set(k, tela = document.createElement('canvas'))
    tela.width = 2 * q
    tela.height = q + h + 1
    const x = tela.getContext('2d')
    x.imageSmoothingEnabled = false
    const por = (t, ...m) => { x.setTransform(...m); x.drawImage(t, -s, -s, 1 + 2 * s, 1 + 2 * s) }
    if (m & 2) por(this.face(nome, 'e'), q, q / 2, 0, h, 0, q / 2)
    if (m & 4) por(this.face(nome, 'd'), q, -q / 2, 0, h, q, q)
    if (m & 1) por(this.face(cima, 'c'), q, q / 2, -q, q / 2, q, 0)
    return tela
  }
}

// ---------------------------------------------------------------- balões das pessoas chateadas

const ICONES = {
  luz: [[240, 170, 20], '..##.', '.##..', '#####', '..##.', '.##..'],
  agua: [[40, 120, 220], '..#..', '.###.', '#####', '#####', '.###.'],
  esgoto: [[96, 128, 30], '.#..#', '#..#.', '.#..#', '#..#.', '.#..#'],
  impostos: [[200, 130, 10], '.###.', '##.##', '#.#.#', '##.##', '.###.'],
}

// ---------------------------------------------------------------- mundo

/** O que a cidade, as centrais e o underground têm em comum. */
export class Mundo {
  constructor(tela, quieto) {
    this.tela = tela
    this.g = tela.getContext('2d', { alpha: false })
    this.quieto = quieto
    this.nitidez = Math.min(devicePixelRatio || 1, 2)
    this.paleta = new Paleta()
    this.ouro = brilho(OURO)
    this.centro = [0, 0]
    this.q = this.fino = 8                                // meia largura de um bloco, em píxeis
    this.h = 9
    this.noite = 0
    this.L = this.A = this.tempo = 0
    this.mexida = false                                   // a pessoa mexeu na vista: já não se ajusta sozinha
    this.mudou = true
    this.poeira = []
  }

  // ------------------------------------------------ câmara

  medir() {
    const L = Math.round(this.tela.clientWidth * this.nitidez), A = Math.round(this.tela.clientHeight * this.nitidez)
    if (!L) return
    if (this.tela.width !== L || this.tela.height !== A) { this.tela.width = L; this.tela.height = A }
    if (L === this.L && A === this.A) return
    this.L = L
    this.A = A
    if (!this.mexida) this.enquadrar()
    this.mudou = true
  }

  /** Mostra tudo, sem ficar nada por baixo do painel nem das abas. */
  enquadrar() {
    if (!this.L) return
    const { e, d, c, b } = this.limites(), n = this.nitidez, largo = this.L / n > 1020
    const esq = largo ? 380 * n : 0, cima = 70 * n, baixo = largo ? 16 * n : Math.min(400 * n, this.A * .5)
    this.ampliar(Math.floor(Math.min((this.L - esq) / (d - e), (this.A - cima - baixo) / (b - c)) + .15))
    this.centro = [esq + (this.L - esq) / 2 - (e + d) / 2 * this.q, cima + (this.A - cima - baixo) / 2 - (c + b) / 2 * this.q].map(Math.round)
    this.mexida = false
  }

  ampliar(q) {
    this.fino = Math.min(44 * this.nitidez, Math.max(2, q))
    this.q = Math.round(this.fino)
    this.h = Math.max(2, Math.round(this.q * 1.12))
    this.mudou = true
  }

  aproximar(vezes, px, py) {
    const x = px === undefined ? this.L / 2 : px * this.nitidez, y = py === undefined ? this.A / 2 : py * this.nitidez, antes = this.q
    this.ampliar(this.fino * vezes)
    const f = this.q / antes
    this.centro = [x - (x - this.centro[0]) * f, y - (y - this.centro[1]) * f].map(Math.round)
    this.mexida = true
  }

  arrastar(dx, dy) {
    this.centro = [this.centro[0] + Math.round(dx * this.nitidez), this.centro[1] + Math.round(dy * this.nitidez)]
    this.mexida = this.mudou = true
  }

  ponto(x, y, z = 0) { return [this.centro[0] + (x - y) * this.q, this.centro[1] + (x + y) * this.q / 2 - z * this.h] }

  /** Um ponto do ecrã está por cima desta caixa? */
  dentro(px, py, x, y, z, l, c, a) {
    const [cx, cy] = this.ponto(x + l / 2, y + c / 2, z), meia = (l + c) / 2 * this.q, fora = Math.abs(px - cx)
    if (fora > meia) return false
    const folga = (meia - fora) / 2
    return py < cy + folga && py > cy - folga - a * this.h
  }

  // ------------------------------------------------ peças

  tom(c, f = 1, a = 1) { return rgb(tingir(c, f, this.noite), a) }

  bloco(nome, x, y, z, m = 7, cima) {
    const [a, b] = this.ponto(x, y, z)
    this.g.drawImage(this.paleta.cubo(nome, m, cima), Math.round(a - this.q), Math.round(b - this.h))
  }

  /** Uma caixa lisa de qualquer tamanho. Com `brilha`, a noite não a escurece. */
  caixa(x, y, z, l, c, a, cor, brilha) {
    const g = this.g, { q, h } = this, [px, py] = this.ponto(x, y, z + a), t = brilha ? (k, f) => rgb(k.map(v => Math.min(255, v * f))) : (k, f) => this.tom(k, f)
    const ex = px - c * q, ey = py + c * q / 2, dx = px + l * q, dy = py + l * q / 2, bx = px + (l - c) * q, by = py + (l + c) * q / 2, f = a * h
    g.fillStyle = t(cor, .84)
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(bx, by); g.lineTo(bx, by + f); g.lineTo(ex, ey + f); g.fill()
    g.fillStyle = t(cor, .66)
    g.beginPath(); g.moveTo(dx, dy); g.lineTo(bx, by); g.lineTo(bx, by + f); g.lineTo(dx, dy + f); g.fill()
    g.fillStyle = t(cor, 1.06)
    g.beginPath(); g.moveTo(px, py); g.lineTo(dx, dy); g.lineTo(bx, by); g.lineTo(ex, ey); g.fill()
  }

  luzir(x, y, z, raio, forca) {
    const [a, b] = this.ponto(x, y, z), r = raio * this.q
    this.g.globalAlpha = Math.min(1, forca)
    this.g.drawImage(this.ouro, a - r, b - r, r * 2, r * 2)
    this.g.globalAlpha = 1
  }

  /** Junta muitos blocos [x, y, z, lado, cima] numa só imagem. Só se pintam as faces que se veem. */
  montar(blocos, l, c, alto, tela = document.createElement('canvas')) {
    const { q, h } = this, ha = new Set(), k = (x, y, z) => x + y * 64 + z * 4096
    for (const [x, y, z] of blocos) ha.add(k(x, y, z))
    tela.width = (l + c) * q
    tela.height = Math.ceil((l + c) * q / 2) + alto * h + 1
    const g = tela.getContext('2d')
    for (const [x, y, z, lado, cima] of blocos) {
      const m = !ha.has(k(x, y, z + 1)) | !ha.has(k(x, y + 1, z)) << 1 | !ha.has(k(x + 1, y, z)) << 2
      if (m) g.drawImage(this.paleta.cubo(lado, m, cima), (x - y + c - 1) * q, Math.floor((x + y) * q / 2) + (alto - z - 1) * h)
    }
    return { tela, q, ox: c * q, oy: alto * h }
  }

  /** Põe uma imagem de `montar` com o canto de trás em (x, y, z). `estica` serve para os saltos. */
  colar(i, x, y, z = 0, estica = 1) {
    const [a, b] = this.ponto(x, y, z), k = this.q / i.q
    if (k === 1 && estica === 1) this.g.drawImage(i.tela, Math.round(a - i.ox), Math.round(b - i.oy))
    else {
      const chao = i.tela.height - i.oy, alto = i.tela.height * k * estica
      this.g.drawImage(i.tela, a - i.ox * k, b + chao * k - alto, i.tela.width * k, alto)
    }
  }

  /** Um letreiro espetado num ponto. Devolve onde ficou, para se poder clicar nele. */
  escrever(texto, x, y, z, letra = '#ffc448', fundo = '#1c2a22', largura = 0) {
    const g = this.g, n = this.nitidez, [a, b] = this.ponto(x, y, z)
    g.font = `700 ${18 * n}px "Nimbus Sans Narrow", "Arial Narrow", sans-serif`
    // Com `largura`, o texto parte-se em várias linhas, como num balão de banda desenhada.
    const linhas = []
    for (const palavra of texto.split(' ')) {
      const junta = linhas.length ? `${linhas.at(-1)} ${palavra}` : palavra
      if (largura && linhas.length && g.measureText(junta).width > largura * n) linhas.push(palavra)
      else linhas[Math.max(0, linhas.length - 1)] = junta
    }
    const alto = (6 + 22 * linhas.length) * n, l = Math.round(Math.max(...linhas.map(s => g.measureText(s).width)) + 20 * n)
    const e = Math.round(a - l / 2), c = Math.round(b - alto - 6 * n)
    g.fillStyle = fundo
    g.fillRect(e, c, l, alto)
    g.fillRect(Math.round(a - 3 * n), c + alto, 6 * n, 6 * n)
    g.fillStyle = letra
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    linhas.forEach((s, i) => g.fillText(s, a, c + (15 + 22 * i) * n))
    return [e, c, l, alto]
  }

  /** Números a subir, como "+418 mil": { texto, x, y, z, t }, com t de 0 a 1. */
  subirGanhos(ganhos, cor = '#ffd468', contorno = '#1c1408') {
    const g = this.g, n = this.nitidez
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.font = `700 ${20 * n}px "Nimbus Sans Narrow", "Arial Narrow", sans-serif`
    g.lineWidth = 5 * n
    g.strokeStyle = contorno
    g.fillStyle = cor
    for (const o of ganhos) {
      const [a, b] = this.ponto(o.x + .5, o.y + .5, o.z), y = b - (14 + o.t * 46) * n
      g.globalAlpha = Math.min(1, 2 - o.t * 2)
      g.strokeText(o.texto, a, y)
      g.fillText(o.texto, a, y)
    }
    g.globalAlpha = 1
  }

  /**
   * Põe por ordem de desenho caixas que estão no chão: { x0, y0, x1, y1 }. Uma caixa que fica atrás de outra,
   * num dos eixos, desenha-se primeiro. Serve quando há objetos grandes e pequenos misturados.
   */
  ordenar(objetos) {
    const antes = objetos.map(() => [])
    for (let i = 0; i < objetos.length; i++) for (let j = i + 1; j < objetos.length; j++) {
      const a = objetos[i], b = objetos[j]
      const aAtras = a.x1 <= b.x0 || a.y1 <= b.y0, bAtras = b.x1 <= a.x0 || b.y1 <= a.y0
      if (aAtras && !bAtras) antes[j].push(i)
      else if (bAtras && !aAtras) antes[i].push(j)
    }
    const visto = new Uint8Array(objetos.length), ordem = []
    const visitar = i => { if (visto[i]) return; visto[i] = 1; for (const k of antes[i]) visitar(k); ordem.push(objetos[i]) }
    objetos.forEach((_, i) => visitar(i))
    return ordem
  }

  pulverizar(x, y, z, cor, quantos, forca = 1) {
    if (this.quieto) return
    for (let i = 0; i < quantos && this.poeira.length < 400; i++) this.poeira.push({
      x, y, z, vx: (Math.random() - .5) * 5 * forca, vy: (Math.random() - .5) * 5 * forca, vz: (2 + Math.random() * 4) * forca, t: 0, cor, lado: .12 + Math.random() * .2, chao: z - .5,
    })
  }

  andarPoeira(dt) {
    for (const p of this.poeira) {
      p.t += dt
      p.vz -= 16 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z = Math.max(p.chao, p.z + p.vz * dt)
    }
    this.poeira = this.poeira.filter(p => p.t < .8)
  }

  desenharPoeira() { for (const p of this.poeira) { const l = p.lado * (1 - p.t / .9); this.caixa(p.x - l / 2, p.y - l / 2, p.z, l, l, l, p.cor) } }

  // ------------------------------------------------ pessoas

  nascer(extra) {
    const r = Math.random, um = l => l[Math.floor(r() * l.length)]
    return { eixo: r() < .5 ? 'x' : 'y', sentido: r() < .5 ? 1 : -1, v: .8 + r() * .8, roupa: um(ROUPAS), pele: um(PELES), cabelo: um(CABELOS), fase: r() * 7, paciencia: r(), noctivago: r(), ...extra }
  }

  /** Uma pessoa de blocos. `queixa` é o que falta: fica vermelha, levanta os braços e mostra-o num balão. */
  pessoa(e, x, y, z = 0, queixa = null) {
    const g = this.g, { q, h } = this, anda = this.quieto ? 0 : Math.sin(this.tempo * e.v * 8 + e.fase) * (e.parado ? 0 : 1)
    const salto = queixa && !this.quieto ? Math.abs(Math.sin(this.tempo * 7 + e.fase)) * .25 : 0
    const roupa = e.obreiro ? [246, 130, 38] : e.roupa, pele = queixa ? misturar(e.pele, [226, 44, 30], .6) : e.pele
    const topo = e.obreiro ? [255, 214, 50] : e.cabelo, s = z + salto
    if (q < 9) {                                          // ao longe bastam quatro retângulos
      const [a, b] = this.ponto(x, y, s), p = (c, dx, dy, l, al) => { g.fillStyle = this.tom(c); g.fillRect(Math.round(a + dx * q), Math.round(b - dy * h), Math.max(1, Math.round(l * q)), Math.max(1, Math.round(al * h))) }
      p([48, 56, 96], -.22, .6, .44, .6)
      p(roupa, -.3, 1.2, .6, .6)
      p(pele, -.24, 1.65, .48, .45)
      p(topo, -.24, 1.72, .48, .18)
    } else {
      const aoX = e.eixo === 'x', peca = (dx, dy, dz, l, c, a, cor) => aoX ? this.caixa(x + dx, y + dy, s + dz, l, c, a, cor) : this.caixa(x + dy, y + dx, s + dz, c, l, a, cor)
      const d = anda * .16
      peca(-.11 + d, -.22, 0, .22, .2, .6, [48, 56, 96])
      peca(-.11 - d, .02, 0, .22, .2, .6, [56, 64, 110])
      const braco = queixa ? 1.05 : .62
      peca(-.09 - d, -.38, braco, .18, .15, .55, queixa ? pele : roupa)
      peca(-.14, -.23, .6, .28, .46, .6, roupa)
      peca(-.09 + d, .23, braco, .18, .15, .55, queixa ? pele : roupa)
      peca(-.21, -.21, 1.2, .42, .42, .34, pele)
      peca(-.23, -.23, 1.5, .46, .46, .14, topo)
      if (e.sentido > 0) for (const o of [-.13, .05]) peca(.2, o, 1.34, .02, .08, .08, [30, 30, 40])      // os olhos, se vier para cá
    }
    if (queixa) this.balao(queixa, x, y, s + 1.9)
  }

  balao(queixa, x, y, z) {
    const g = this.g, [cor, ...linhas] = ICONES[queixa], s = Math.max(Math.round(this.nitidez * 1.5), Math.round(this.q / 9)), [px, py] = this.ponto(x, y, z)
    const a = Math.round(px - 3.5 * s), b = Math.round(py - 9 * s)
    g.fillStyle = '#fffdf4'
    g.fillRect(a, b, 7 * s, 7 * s)
    g.fillRect(a + 3 * s, b + 7 * s, s, s)
    g.fillStyle = rgb(cor)
    linhas.forEach((l, v) => [...l].forEach((c, u) => { if (c === '#') g.fillRect(a + (u + 1) * s, b + (v + 1) * s, s, s) }))
  }
}
