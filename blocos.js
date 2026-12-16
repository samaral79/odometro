// O mundo de blocos: texturas de 8 x 8 feitas à mão, cubos, pessoas e a câmara que anda à volta.
// O desenho em 3D é do motor, em motor.js. Aqui fica o que as cenas usam para dizer o que há.

import { misturar, rgb } from './estrada.js'
import { FACES, Monte, Motor, mat } from './motor.js'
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
  branco: (u, v, face, r) => grao([236, 236, 234], .02)(u, v, face, r).map(c => c * (face !== 'c' && v === 7 ? .9 : 1)),
  vidroNegro: (u, v, face, r) => face === 'c' ? grao([34, 36, 40], .04)(u, v, face, r) : !u || v === 7 ? [196, 198, 200] : u + v === 6 || u + v === 7 ? [86, 94, 104] : grao([26, 30, 36], .05)(u, v, face, r),
  vidroAceso: (u, v, face, r) => face === 'c' ? grao([34, 36, 40], .04)(u, v, face, r) : !u || v === 7 ? [196, 198, 200] : acesa([232, 238, 250]),
  // As riscas do museu, com a aresta de baixo um pouco mais escura, como o branco.
  ...Object.fromEntries([['riscaAzul', [74, 112, 160]], ['riscaTijolo', [184, 84, 66]], ['riscaOcre', [214, 164, 62]], ['riscaSalva', [86, 138, 100]]]
    .map(([nome, cor]) => [nome, (u, v, face, r) => grao(cor, .03)(u, v, face, r).map(c => c * (face !== 'c' && v === 7 ? .86 : 1))])),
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

/** As texturas todas, numa lista de [u, v, cor] por face, para o atlas do motor. */
function pintarTextura(nome, face) {
  const r = acaso(sementeDe(face + nome)), pintar = TEXTURAS[nome], px = []
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    const c = pintar(u, v, face, r)
    px.push([u, v, [...c.slice(0, 3).map(n => Math.max(0, Math.min(255, Math.round(n)))), c[3]]])
  }
  return px
}

/** Só diz às cenas quando a noite mudou, porque algumas guardam imagens com as janelas acesas. */
class Paleta {
  preparar(q, h, noite) {
    if (noite === this.noite) return false
    this.noite = noite
    return true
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

const SOL = (() => { const v = [-.34, .58, .74], n = Math.hypot(...v); return v.map(c => c / n) })()
const FOV = 32 * Math.PI / 180
const SEM_SOMBRA = new URLSearchParams(location.search).get('sombras') === 'nao'      // para computadores lentos
const RUMO = Math.PI / 4, INCLINA = Math.PI / 6          // de onde se via antes: do canto de x e y, 30° acima do chão

/**
 * O que a cidade, as centrais e o underground têm em comum. Cada cena diz o que há e o motor desenha em 3D.
 * Por cima do 3D fica a tela 2D de sempre, para os letreiros e os balões.
 */
export class Mundo {
  constructor(tela, quieto) {
    this.tela = tela
    this.g = tela.getContext('2d')
    this.motor = Motor.de(tela)
    if (!this.motor.atlas) this.motor.preparar(Object.keys(TEXTURAS), pintarTextura)
    this.quieto = quieto
    this.nitidez = Math.min(devicePixelRatio || 1, 2)
    this.paleta = new Paleta()
    this.alvo = [0, 0, 0]                                 // para onde a câmara olha
    this.rumo = RUMO
    this.inclina = INCLINA
    this.distancia = 80
    this.rodaLivre = true                                 // as salas só se veem dos lados que não têm parede
    this.q = 8                                            // mais ou menos meio bloco, em píxeis, no sítio para onde se olha
    this.h = 9
    this.noite = 0
    this.L = this.A = this.tempo = 0
    this.mexida = false                                   // a pessoa mexeu na vista: já não se ajusta sozinha
    this.mudou = true
    this.poeira = []
    this.forma = null                                     // com `girar`, as caixas rodam à volta de um ponto
    this.dentroDe = null                                  // com `montar`, as caixas vão para a malha em vez de para este quadro
    this.comecar()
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
    this.olhar()
    this.mudou = true
  }

  /** O espaço que a cena ocupa: [x0, y0, z0, x1, y1, z1]. Cada cena diz o seu. */
  volume() { return [0, 0, 0, 30, 30, 10] }

  /** Os pontos que têm de ficar à vista quando se mostra tudo. Por omissão, os cantos do volume. */
  pontosDaVista() {
    const [x0, y0, z0, x1, y1, z1] = this.volume(), p = []
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) p.push([x, y, z])
    return p
  }

  /** O centro da parte do ecrã que não fica tapada pelo painel nem pelas abas, e o tamanho dela. */
  livre() {
    const n = this.nitidez, largo = this.L / n > 1020
    const esq = largo ? 380 * n : 0, cima = 70 * n, baixo = largo ? 16 * n : Math.min(400 * n, this.A * .5)
    return { x: esq + (this.L - esq) / 2, y: cima + (this.A - cima - baixo) / 2, l: this.L - esq, a: this.A - cima - baixo }
  }

  /** Volta a fazer as contas da câmara. */
  olhar() {
    if (!this.L) return
    const { rumo: t, inclina: f, distancia: d, alvo } = this, ct = Math.cos(t), st = Math.sin(t), cf = Math.cos(f), sf = Math.sin(f)
    // A vista de sempre tinha o x a ir para a direita e o y para a esquerda: é um espelho de um mundo normal, e assim continua.
    const tras = [cf * ct, cf * st, sf], direita = [st, -ct, 0], cima = [-sf * ct, -sf * st, cf]
    this.olho = alvo.map((a, k) => a + tras[k] * d)
    Object.assign(this, { tras, direita, cima })
    const livre = this.livre(), dx = (livre.x - this.L / 2) / (this.L / 2), dy = -(livre.y - this.A / 2) / (this.A / 2)
    const lente = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, dx, dy, 0, 1])
    const perto = Math.max(.3, d * .03), longe = d * 3 + 400
    this.vp = mat.mult(lente, mat.mult(mat.perspetiva(FOV, this.L / this.A, perto, longe), mat.vista(direita, cima, tras, this.olho)))
    this.inv = mat.inversa(this.vp)
    this.focal = this.A / 2 / Math.tan(FOV / 2)
    this.q = this.focal / d / 1.118
    this.h = this.q * 1.12
  }

  /** Mostra tudo, de frente e sem ficar nada por baixo do painel nem das abas. */
  enquadrar() {
    if (!this.L) return
    const [x0, y0, z0, x1, y1, z1] = this.volume(), cantos = this.pontosDaVista()
    Object.assign(this, { alvo: [(x0 + x1) / 2, (y0 + y1) / 2, z0 + (z1 - z0) * .3], rumo: RUMO, inclina: INCLINA, mexida: false })
    this.distancia = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 1.6
    const livre = this.livre()
    for (let k = 0; k < 6; k++) {                          // aproxima-se aos poucos do tamanho certo
      this.olhar()
      const p = cantos.map(c => this.ponto(...c)), xs = p.map(v => v[0]), ys = p.map(v => v[1])
      const l = Math.max(...xs) - Math.min(...xs), a = Math.max(...ys) - Math.min(...ys)
      const meio = [(Math.max(...xs) + Math.min(...xs)) / 2 - livre.x, (Math.max(...ys) + Math.min(...ys)) / 2 - livre.y], e = this.focal / this.distancia
      this.alvo = this.alvo.map((v, i) => v + (this.direita[i] * meio[0] - this.cima[i] * meio[1]) / e)
      this.distancia *= Math.max(l / livre.l, a / livre.a) * 1.04
    }
    this.longe = Math.max(60, this.distancia * 2.5)
    this.olhar()
    this.mudou = true
  }

  /** Aproxima ou afasta, na direção do sítio onde está o rato. */
  aproximar(vezes, px, py) {
    const antes = this.distancia, d = Math.min(this.longe ?? 400, Math.max(4, antes / vezes))
    if (px !== undefined) {
      const chao = this.noChao(px * this.nitidez, py * this.nitidez, this.alvo[2])
      if (chao) this.alvo = this.alvo.map((v, i) => v + (chao[i] - v) * (1 - d / antes))
    }
    this.distancia = d
    this.olhar()
    this.mexida = this.mudou = true
  }

  /** Arrasta a cidade com o rato: o que está debaixo dele vai com ele. */
  arrastar(dx, dy) {
    const e = this.focal / this.distancia, n = this.nitidez, frente = [-Math.cos(this.rumo), -Math.sin(this.rumo), 0], s = Math.max(.35, Math.sin(this.inclina))
    this.alvo = this.alvo.map((v, i) => v - this.direita[i] * dx * n / e + frente[i] * dy * n / e / s)
    this.olhar()
    this.mexida = this.mudou = true
  }

  /** Roda à volta do sítio para onde se olha e inclina a vista. */
  orbitar(dx, dy) {
    this.rumoAlvo = undefined
    this.rumo -= dx * .009
    if (!this.rodaLivre) this.rumo = Math.min(Math.PI / 2 - .1, Math.max(.1, this.rumo))
    this.inclina = Math.min(1.45, Math.max(.1, this.inclina + dy * .006))
    this.olhar()
    this.mexida = this.mudou = true
  }

  /** Roda a vista devagar, de um oitavo de volta de cada vez. */
  virar(angulo) {
    const alvo = (this.rumoAlvo ?? this.rumo) + angulo
    this.rumoAlvo = this.rodaLivre ? alvo : Math.min(Math.PI / 2 - .1, Math.max(.1, alvo))
    this.mexida = this.mudou = true
  }

  ponto(x, y, z = 0) {
    const [a, b, , w] = mat.aplicar(this.vp, x, y, z)
    if (w <= 0) return [-1e6, -1e6]                       // atrás da câmara
    return [(a + 1) / 2 * this.L, (1 - b) / 2 * this.A]
  }

  /** Quantos píxeis tem um bloco a esta distância. */
  escala(x, y, z) { return this.focal / Math.max(.01, mat.aplicar(this.vp, x, y, z)[3]) }

  /** O raio que sai do olho por um píxel do ecrã: [origem, direção]. */
  raio(px, py) {
    const nx = px / this.L * 2 - 1, ny = 1 - py / this.A * 2, a = mat.aplicar(this.inv, nx, ny, -1), b = mat.aplicar(this.inv, nx, ny, 1)
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...d)
    return [a.slice(0, 3), d.map(v => v / n)]
  }

  noChao(px, py, z) {
    const [o, d] = this.raio(px, py)
    if (Math.abs(d[2]) < 1e-4) return null
    const t = (z - o[2]) / d[2]
    return t > 0 ? [o[0] + d[0] * t, o[1] + d[1] * t, z] : null
  }

  /** O rato (em píxeis da tela) está por cima desta caixa? Devolve a que distância, ou false. */
  dentro(px, py, x, y, z, l, c, a) { return this.cruzar(...this.raio(px, py), { x, y, z, l, c, a }) }

  /** O mesmo, para uma caixa rodada { x, y, z, l, c, a, cx, cy, angulo }, como as que `desenharClawd` devolve. */
  tocaEm(px, py, caixa) {
    if (!caixa) return false
    const [o, d] = this.raio(px, py), co = Math.cos(-caixa.angulo), si = Math.sin(-caixa.angulo)
    const rodar = (x, y) => [x * co - y * si, x * si + y * co], [ox, oy] = rodar(o[0] - caixa.cx, o[1] - caixa.cy)
    return this.cruzar([ox + caixa.cx, oy + caixa.cy, o[2]], [...rodar(d[0], d[1]), d[2]], caixa)
  }

  /** Onde um raio entra numa caixa, ou false se não lhe toca. */
  cruzar(o, d, { x, y, z, l, c, a }) {
    const lo = [x, y, z], hi = [x + l, y + c, z + a]
    let t0 = 0, t1 = Infinity
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue }
      let a1 = (lo[i] - o[i]) / d[i], a2 = (hi[i] - o[i]) / d[i]
      if (a1 > a2) [a1, a2] = [a2, a1]
      t0 = Math.max(t0, a1); t1 = Math.min(t1, a2)
      if (t0 > t1) return false
    }
    return t0 || 1e-6
  }

  /** Uma esfera com este centro e raio pode estar à vista? */
  visivel(x, y, z, r) {
    const w = mat.aplicar(this.vp, x, y, z)[3]
    if (w < -r) return false
    const [a, b] = this.ponto(x, y, z), m = r * this.focal / Math.max(1, w)
    return w <= 0 || (a > -m && a < this.L + m && b > -m && b < this.A + m)
  }

  // ------------------------------------------------ um quadro

  /** Começa um quadro: limpa a tela de cima e a lista do que há para desenhar. */
  comecar() {
    this.cena = { pecas: [], opaco: new Monte(), vidro: new Monte(), brilhos: [] }
    if (!this.L) return
    this.olhar()
    this.g.setTransform(1, 0, 0, 1, 0, 0)
    this.g.globalAlpha = 1
    this.g.clearRect(0, 0, this.L, this.A)
  }

  /** Acaba o quadro: o motor desenha tudo de uma vez, com as sombras do sol. */
  entregar() {
    if (!this.L) return
    const [x0, y0, z0, x1, y1, z1] = this.volume(), meio = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], R = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 2
    const olho = meio.map((v, i) => v + SOL[i] * R * 2), d = [SOL[1], -SOL[0], 0].map(v => v / Math.hypot(SOL[0], SOL[1]))
    const c = [SOL[1] * d[2] - SOL[2] * d[1], SOL[2] * d[0] - SOL[0] * d[2], SOL[0] * d[1] - SOL[1] * d[0]]
    const luz = mat.mult(mat.orto(R, R * .5, R * 3.5), mat.vista(d, c, SOL, olho))
    this.motor.desenhar({ ...this.cena, vp: this.vp, luz, sol: SOL, noite: this.noite, L: this.L, A: this.A, direita: this.direita, cima: this.cima, semSombra: SEM_SOMBRA })
  }

  /** Desenha a cena toda. */
  mostrar() {
    if (this.rumoAlvo !== undefined) {
      const falta = this.rumoAlvo - this.rumo
      if (Math.abs(falta) < .002 || this.quieto) { this.rumo = this.rumoAlvo; this.rumoAlvo = undefined }
      else this.rumo += falta * .2
      this.mudou = true
    }
    this.comecar()
    this.desenhar()
    this.entregar()
  }

  /** A cor por trás de tudo: uma só, ou [cima, meio, baixo] para um céu. */
  pintarFundo(cor) {
    const css = Array.isArray(cor) ? `linear-gradient(${rgb(cor[0])}, ${rgb(cor[1])} 60%, ${rgb(cor[2])})` : cor
    if (css !== this.motor.fundo) this.motor.tela.style.background = this.motor.fundo = css
  }

  // ------------------------------------------------ peças

  tom(c, f = 1, a = 1) { return rgb(tingir(c, f, this.noite), a) }

  /** Para onde vão as peças: para a malha que se está a montar, para o vidro ou para este quadro. */
  monte(alfa) { return this.dentroDe ?? (alfa < 1 ? this.cena.vidro : this.cena.opaco) }

  /** Roda as caixas que se desenharem dentro de `fazer`, à volta de (cx, cy). */
  girar(cx, cy, angulo, fazer) {
    const antes = this.forma
    this.forma = { cx, cy, c: Math.cos(angulo), s: Math.sin(angulo) }
    try { return fazer() } finally { this.forma = antes }
  }

  rodado(p) {
    const f = this.forma
    if (!f) return p
    const x = p[0] - f.cx, y = p[1] - f.cy
    return [f.cx + x * f.c - y * f.s, f.cy + x * f.s + y * f.c, p[2]]
  }

  bloco(nome, x, y, z) {
    const m = this.monte(1), uv = this.motor.uv
    for (const { n, face, cantos } of FACES) {
      const [u0, v0, u1, v1] = uv.get(face + nome)
      m.quadra(cantos.map(([a, b, c]) => this.rodado([x + a, y + b, z + c])), n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [1, 1, 1, 1], 0)
    }
  }

  /** Uma caixa lisa de qualquer tamanho. Com `brilha`, a noite não a escurece. A transparência vem de `g.globalAlpha`. */
  caixa(x, y, z, l, c, a, cor, brilha) {
    const alfa = this.g.globalAlpha, m = this.monte(alfa), [u, v] = this.motor.branco, k = [cor[0] / 255, cor[1] / 255, cor[2] / 255, alfa], f = this.forma
    for (const { n, cantos } of FACES) {
      const nor = f ? [n[0] * f.c - n[1] * f.s, n[0] * f.s + n[1] * f.c, n[2]] : n
      m.quadra(cantos.map(([i, j, w]) => this.rodado([x + i * l, y + j * c, z + w * a])), nor, [[u, v], [u, v], [u, v], [u, v]], k, brilha ? 1 : 0)
    }
  }

  /** Um polígono plano, com os cantos [x, y, z] e a normal `n` para onde está virado. */
  poligono(pontos, cor, n = [0, 0, 1], brilha = false, alfa = this.g.globalAlpha) {
    const m = this.monte(alfa), [u, v] = this.motor.branco, k = [cor[0] / 255, cor[1] / 255, cor[2] / 255, alfa]
    for (let i = 1; i < pontos.length - 1; i++) m.quadra([pontos[0], pontos[i], pontos[i + 1], pontos[i + 1]].map(p => this.rodado(p)), n, [[u, v], [u, v], [u, v], [u, v]], k, brilha ? 1 : 0)
  }

  luzir(x, y, z, raio, forca) { this.cena.brilhos.push([x, y, z, raio * .9, forca]) }

  /**
   * Junta muitos blocos [x, y, z, lado, cima] numa malha, só com as faces que se podem ver.
   * `extra()` pode juntar-lhe caixas e polígonos. Uma malha antiga, se a houver, é reaproveitada.
   */
  montar(blocos, l, c, alto, antiga, extra) {
    const ha = new Set(), k = (x, y, z) => x + y * 256 + z * 65536, uv = this.motor.uv, m = new Monte()
    for (const [x, y, z] of blocos) ha.add(k(x, y, z))
    for (const [x, y, z, lado, cima = lado] of blocos) for (const { n, face, cantos } of FACES) {
      if (ha.has(k(x + n[0], y + n[1], z + n[2])) || (n[2] < 0 && z === 0)) continue
      const [u0, v0, u1, v1] = uv.get(face + (n[2] > 0 ? cima : lado))
      m.quadra(cantos.map(([a, b, d]) => [x + a, y + b, z + d]), n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [1, 1, 1, 1], 0)
    }
    if (extra) {
      this.dentroDe = m
      try { extra() } finally { this.dentroDe = null }
    }
    return { malha: this.motor.enviar(m, antiga?.malha), l, c, alto }
  }

  /** Põe uma malha de `montar` com o canto de trás em (x, y, z). `estica` serve para os saltos. */
  colar(i, x, y, z = 0, estica = 1) { this.cena.pecas.push([i.malha, x, y, z, estica]) }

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
    const anda = this.quieto ? 0 : Math.sin(this.tempo * e.v * 8 + e.fase) * (e.parado ? 0 : 1)
    const salto = queixa && !this.quieto ? Math.abs(Math.sin(this.tempo * 7 + e.fase)) * .25 : 0
    const roupa = e.obreiro ? [246, 130, 38] : e.roupa, pele = queixa ? misturar(e.pele, [226, 44, 30], .6) : e.pele
    const topo = e.obreiro ? [255, 214, 50] : e.cabelo, s = z + salto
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
    for (const o of [-.13, .05]) peca(e.sentido > 0 ? .2 : -.22, o, 1.34, .02, .08, .08, [30, 30, 40])      // os olhos, para onde vai
    if (queixa) this.balao(queixa, x, y, s + 1.9)
  }

  balao(queixa, x, y, z) {
    const g = this.g, [cor, ...linhas] = ICONES[queixa], s = Math.max(Math.round(this.nitidez * 1.5), Math.round(this.escala(x, y, z) / 10)), [px, py] = this.ponto(x, y, z)
    const a = Math.round(px - 3.5 * s), b = Math.round(py - 9 * s)
    g.fillStyle = '#fffdf4'
    g.fillRect(a, b, 7 * s, 7 * s)
    g.fillRect(a + 3 * s, b + 7 * s, s, s)
    g.fillStyle = rgb(cor)
    linhas.forEach((l, v) => [...l].forEach((c, u) => { if (c === '#') g.fillRect(a + (u + 1) * s, b + (v + 1) * s, s, s) }))
  }
}
