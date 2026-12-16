// A fábrica de tokens da Anthropic: o arranha-céus no meio da cidade e, por dentro, a casa da moeda.

import { Mundo, OURO, ruido } from './blocos.js'
import { PRENSAS } from './economia.js'
import { LADO } from './planta.js'

// ---------------------------------------------------------------- letras de blocos

const LETRAS = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  P: ['###.', '#..#', '###.', '#...', '#...'], I: ['#', '#', '#', '#', '#'], C: ['.###', '#...', '#...', '#...', '.###'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], E: ['###', '#..', '##.', '#..', '###'], S: ['.###', '#...', '.##.', '...#', '###.'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'], L: ['#..', '#..', '#..', '#..', '###'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  G: ['.###', '#...', '#.##', '#..#', '.###'], U: ['#..#', '#..#', '#..#', '#..#', '.##.'], B: ['###.', '#..#', '###.', '#..#', '###.'],
  J: ['..#', '..#', '..#', '#.#', '.#.'], F: ['###', '#..', '##.', '#..', '#..'], V: ['#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  Z: ['####', '...#', '.##.', '#...', '####'],
}
const letra = c => LETRAS[c.toUpperCase()]                  // o que não tem desenho conta como espaço

/** Quantos píxeis de largura tem um texto. */
export const larguraTexto = texto => [...texto].reduce((n, c) => n + (letra(c) ? letra(c)[0].length + 1 : 2), -1)

/**
 * Escreve numa parede, em blocos. `sitio(u, z)` diz onde fica, no mundo, um sítio dessa parede, e `n` para onde ela está virada.
 * `l` é o tamanho de um píxel e `cor` é [r, g, b]. Com `brilha`, as letras não escurecem de noite.
 */
export function escreverTexto(m, sitio, texto, l, meio, cor, n, brilha = true) {
  let x = 0
  for (const c of texto) {
    const desenho = letra(c)
    if (!desenho) { x += 2; continue }
    desenho.forEach((linha, v) => [...linha].forEach((p, u) => {
      if (p !== '#') return
      const a = (x + u) * l, z = meio + (2.5 - v) * l
      m.poligono([sitio(a, z), sitio(a + l, z), sitio(a + l, z - l), sitio(a, z - l)], cor, n, brilha, 1)
    }))
    x += desenho[0].length + 1
  }
}

const escreverNome = (m, sitio, largura, meio, cor, n, brilha) => escreverTexto(m, sitio, 'ANTHROPIC', largura / larguraTexto('ANTHROPIC'), meio, cor, n, brilha)
const CLARO = [244, 241, 230]

// ---------------------------------------------------------------- o arranha-céus

export const TORRE = { lado: 17, pes: 6, alto: 60 }        // assenta em quatro pés, e as ruas passam por baixo
const CORPO = TORRE.alto - TORRE.pes
const recuo = z => z < 40 ? 0 : z < 46 ? 2 : z < 50 ? 4 : 7
const LETREIRO = [31, 36]                                  // andares sem janelas, onde fica o nome

/** Um dos quatro pés, do tamanho de um lote. */
export function montarPe(mundo) {
  const b = []
  for (let z = 0; z < TORRE.pes; z++) for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) b.push([x, y, z, z === 0 || z === TORRE.pes - 1 ? 'barro' : 'marfim'])
  return mundo.montar(b, LADO, LADO, TORRE.pes)
}

export function montarCorpo(mundo, comLuz) {
  const b = [], L = TORRE.lado, acesas = comLuz && mundo.noite > .15 ? .25 + mundo.noite * .5 : 0
  for (let z = 0; z < CORPO; z++) {
    const r = recuo(z), nome = z >= LETREIRO[0] && z < LETREIRO[1], faixa = z === 0 || z === LETREIRO[0] - 1 || z === LETREIRO[1] || recuo(z + 1) !== r
    for (let y = r; y < L - r; y++) for (let x = r; x < L - r; x++) {
      const lado = nome ? 'carvaoLiso' : faixa ? 'barro' : r === 7 ? 'ouro' : z % 2 && (x + y) % 2 ? ruido(x, y, z, 77) < acesas ? 'marfimAceso' : 'marfimJanela' : 'marfim'
      b.push([x, y, z, lado, r === 7 ? 'ouro' : 'barro'])
    }
  }
  const meio = (LETREIRO[0] + LETREIRO[1]) / 2, brilha = !(mundo.noite > .3 && !comLuz)
  return mundo.montar(b, L, L, CORPO, null, () => {                         // o nome, nas quatro fachadas
    escreverNome(mundo, (u, z) => [.9 + u, L + .04, z], L - 1.8, meio, CLARO, [0, 1, 0], brilha)
    escreverNome(mundo, (u, z) => [L + .04, L - .9 - u, z], L - 1.8, meio, CLARO, [1, 0, 0], brilha)
    escreverNome(mundo, (u, z) => [L - .9 - u, -.04, z], L - 1.8, meio, CLARO, [0, -1, 0], brilha)
    escreverNome(mundo, (u, z) => [-.04, .9 + u, z], L - 1.8, meio, CLARO, [-1, 0, 0], brilha)
  })
}

// ---------------------------------------------------------------- a casa da moeda

const COLUNAS = 5, X = 33, Y = 17, PAREDE = 9
const lugar = i => [2.5 + (i % COLUNAS) * 6, 2 + Math.floor(i / COLUNAS) * 7]

export class Fabrica extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.noite = .06
    this.rodaLivre = false
    this.imagens = {}
    this.economia = { nivel: 1, pode: false, luz: 1, ritmo: 0 }
    this.golpe = Array(PRENSAS).fill(1)                   // 0 é a prensa em baixo, 1 é parada em cima
    this.fichas = []                                      // tokens no tapete: { x, fila }
    this.ganhos = []
    this.gente = Array.from({ length: 5 }, (_, i) => this.nascer({ eixo: 'x', obreiro: true, x: 4 + i * 6, y: 14.6 + i % 2 * 1.4, v: .8 + i * .12 }))
  }

  /** `ritmo` são os tokens por minuto que o Claude está a gastar: é o que faz andar as prensas. */
  dados(economia) {
    for (let i = this.economia.nivel; i < economia.nivel && this.L; i++) { const [x, y] = lugar(i); for (let z = 0; z < 5; z++) this.pulverizar(x + 2, y + 2, z, OURO, 16, 1.6) }
    this.economia = economia
    this.mudou = true
  }

  volume() { return [0, 0, -1, X, Y, PAREDE] }

  /** Debaixo do rato: { o: número da prensa, melhorar } ou null. */
  procurar(px, py) {
    const n = this.nitidez, x = px * n, y = py * n, p = this.placa
    if (p && x >= p[0] && x <= p[0] + p[2] && y >= p[1] && y <= p[1] + p[3] + 6 * n) return { o: this.economia.nivel, melhorar: true, x: (p[0] + p[2] / 2) / n, y: p[1] / n }
    for (let i = this.economia.nivel - 1; i >= 0; i--) {
      const [a, b] = lugar(i)
      if (!this.dentro(x, y, a, b, 0, 4, 4, 5.5)) continue
      const [u, v] = this.ponto(a, b, 5.6)
      return { o: i, x: u / n, y: v / n }
    }
    return null
  }

  bater(i, texto) {
    const [x, y] = lugar(i)
    this.golpe[i] = 0
    this.sair(i)
    this.pulverizar(x + 2, y + 3.4, 1.6, OURO, 9, .9)
    if (texto) this.ganhos.push({ texto, x: x + 1.5, y: y + 2, z: 5, t: 0 })
    this.mudou = true
  }

  sair(i) { if (!this.quieto && this.fichas.length < 90) this.fichas.push({ x: lugar(i)[0] + 2, fila: Math.floor(i / COLUNAS) }) }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
    const { nivel, luz, ritmo } = this.economia, forca = luz < .05 ? 0 : ritmo ? .5 + Math.min(1.6, ritmo / 1.5e6) : 0
    for (let i = 0; i < nivel; i++) {
      const antes = this.golpe[i]
      this.golpe[i] = Math.min(1, antes + dt * 2.6)
      if (this.golpe[i] === 1 && Math.random() < dt * forca) this.bater(i)
    }
    for (const f of this.fichas) f.x += dt * 4
    this.fichas = this.fichas.filter(f => f.x < X - 2)
    for (const g of this.ganhos) g.t += dt / 1.2
    this.ganhos = this.ganhos.filter(g => g.t < 1)
    for (const e of this.gente) {
      e.x += e.sentido * e.v * dt
      if (e.x < 1.5 || e.x > X - 1.5) { e.sentido *= -1; e.x = Math.min(X - 1.5, Math.max(1.5, e.x)) }
    }
  }

  sala() {
    const b = []
    for (let z = 0; z < PAREDE + 1; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      if (z === 0) b.push([x, y, 0, 'pedra', y === 6 || y === 13 ? 'escuro' : (x + y) % 2 ? 'marfim' : 'betao'])
      else if (!x || !y) b.push([x, y, z, z === 1 || z === PAREDE ? 'barro' : !y && z > 4 && z < 8 && x > 5 && x < 27 ? 'carvaoLiso' : 'marfim'])
    }
    return this.montar(b, X, Y, PAREDE + 1, null, () => escreverNome(this, (u, z) => [6.6 + u, 1.04, z], 19.8, 6.5, CLARO, [0, 1, 0]))
  }

  prensa(i) {
    const [x, y] = lugar(i), g = this.golpe[i], desce = g < .25 ? 1 - g * 4 : 0, alto = 2.9 - (this.quieto ? 0 : (1 - Math.min(1, Math.max(0, (g - .25) / .75))) * 1.3 + desce * .1)
    this.colar(this.imagens.prensa ??= this.montar(Array.from({ length: 32 }, (_, n) => [n % 4, (n >> 2) % 4, n >> 4, n >> 4 ? 'ferro' : 'escuro']).filter(([a, b, z]) => !z || (b < 3 && a > 0 && a < 3)), 4, 4, 2), x, y)
    this.caixa(x + 1, y + 1, 2, 2, 1.6, .25, OURO, true)                                   // a chapa de ouro
    for (const u of [.15, 3.35]) this.caixa(x + u, y + 1.4, 1, .5, .8, 4, [150, 156, 160])
    this.caixa(x + 1.7, y + 1.5, alto + .9, .6, .6, 4.2 - alto, [196, 200, 204])
    this.caixa(x + .8, y + .9, alto, 2.4, 1.8, .9, [217, 119, 87])
    this.caixa(x, y + 1.1, 5, 4, 1.4, .6, [60, 60, 62])
  }

  desenhar() {
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens = {}
    this.mudou = false
    const g = this.g, { nivel, pode, luz, custo } = this.economia
    this.pintarFundo('#191817')
    this.colar(this.imagens.sala ??= this.sala(), 0, 0, -1)
    for (let f = 0; f < 2; f++) {
      for (let i = f * COLUNAS; i < f * COLUNAS + COLUNAS; i++) {
        if (i < nivel) { this.prensa(i); continue }
        const [u, v] = lugar(i)
        for (const [a, b, l, c] of [[0, 0, 4, .25], [0, 3.75, 4, .25], [0, .25, .25, 3.5], [3.75, .25, .25, 3.5]]) this.caixa(u + a, v + b, 0, l, c, .06, [217, 119, 87])
      }
      for (const t of this.fichas) if (t.fila === f) this.caixa(t.x, f * 7 + 6.2, 0, .6, .6, .3, OURO, true)
      const monte = Math.min(3, 1 + Math.floor(nivel / 4))                                // o ouro acumula-se no fim do tapete
      for (let z = 0; z < monte; z++) for (let k = 0; k < monte - z; k++) this.bloco('ouro', X - 2, f * 7 + 5.5 + k * .9 - (monte - z) * .3, z)
    }
    for (const e of [...this.gente].sort((a, b) => a.x + a.y - b.x - b.y)) this.pessoa(e, e.x, e.y)
    this.desenharPoeira()
    if (luz < .05) { g.fillStyle = 'rgb(6 8 16 / .62)'; g.fillRect(0, 0, this.L, this.A) }
    this.placa = null
    if (nivel < PRENSAS) { const [x, y] = lugar(nivel); this.placa = this.escrever(`Nova prensa ${custo}`, x + 2, y + 2, .4, pode ? '#12240f' : '#ffc448', pode ? '#8fe070' : '#1c2a22') }
    this.subirGanhos(this.ganhos)
    if (luz < .05) this.escrever('Sem luz', X / 2, Y - 2, 1, '#fff', '#8a2a1c')
  }
}
