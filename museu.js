// O museu da Google: um andar por cada mês de tokens. Cada sala é um calendário de pedestais,
// um por dia, e em cada um está uma escultura de ouro do tamanho do que se gastou nesse dia.

import { Mundo, OURO } from './blocos.js'
import { escreverTexto, larguraTexto } from './fabrica.js'

const X = 20, Y = 17, PAREDE = 8
const MESES = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']
export const CORES_ANDAR = ['azulG', 'vermelhoG', 'amareloG', 'verdeG']
const RGB = { azulG: [66, 133, 244], vermelhoG: [234, 67, 53], amareloG: [251, 188, 5], verdeG: [52, 168, 83] }
const PEDESTAL = { l: 1.2, a: 1.3 }

/** Os meses que têm tokens, do mais antigo ao mais recente: [{ mes: 'AAAA-MM', dias: Map(dia -> tokens) }] */
export function meses(dias) {
  const m = new Map()
  for (const [dia, tokens] of dias) {
    if (!tokens) continue
    const k = dia.slice(0, 7)
    if (!m.has(k)) m.set(k, new Map())
    m.get(k).set(dia, tokens)
  }
  return [...m.keys()].sort().map(mes => ({ mes, dias: m.get(mes) }))
}

/** Onde fica o pedestal de um dia: as colunas são os dias da semana e as filas as semanas, como num calendário. */
function sitio(dia) {
  const d = new Date(dia + 'T12:00'), primeiro = new Date(d.getFullYear(), d.getMonth(), 1).getDay()
  const antes = (primeiro + 6) % 7                        // a semana começa à segunda
  const n = antes + d.getDate() - 1
  return { x: 2.6 + (n % 7) * 2.3, y: 3 + Math.floor(n / 7) * 2.2 }
}

export class Museu extends Mundo {
  constructor(tela, quieto) {
    super(tela, quieto)
    this.noite = .08
    this.rodaLivre = false
    this.imagens = {}
    this.numero = -1
    this.mes = null
    this.pedestais = []
  }

  dados({ dias, andar }) {
    const todos = meses(dias), m = todos[andar]
    const maior = Math.max(1, ...dias.map(([, t]) => t))
    const chave = `${andar}|${m?.mes}|${m ? [...m.dias.values()].join() : ''}`
    if (chave === this.chave) return
    if (andar !== this.numero) this.imagens = {}
    Object.assign(this, { chave, numero: andar, mes: m, andares: todos.length, maior })
    this.pedestais = []
    if (m) {
      const [a, n] = m.mes.split('-').map(Number), ultimo = new Date(a, n, 0).getDate()
      const recorde = Math.max(...m.dias.values())
      const hoje = new Date().toLocaleDateString('sv')
      for (let d = 1; d <= ultimo; d++) {
        const dia = `${m.mes}-${String(d).padStart(2, '0')}`, tokens = m.dias.get(dia) ?? 0
        if (dia > hoje) break                                // os dias que ainda não chegaram não têm pedestal
        this.pedestais.push({ dia, tokens, ...sitio(dia), recorde: tokens === recorde, doMuseu: tokens === maior })
      }
    }
    if (!this.mexida) this.enquadrar()
    this.mudou = true
  }

  volume() { return [0, 0, -1, X, Y, PAREDE + 1] }

  /** Debaixo do rato: um pedestal. */
  procurar(px, py) {
    const n = this.nitidez, x = px * n, y = py * n
    let perto = Infinity, achado = null
    for (const p of this.pedestais) {
      const t = this.dentro(x, y, p.x, p.y, 0, PEDESTAL.l, PEDESTAL.l, PEDESTAL.a + this.altura(p))
      if (t && t < perto) { perto = t; achado = p }
    }
    if (!achado) return null
    const [u, v] = this.ponto(achado.x + PEDESTAL.l / 2, achado.y + PEDESTAL.l / 2, PEDESTAL.a + this.altura(achado))
    return { o: { tipo: 'dia', ...achado }, x: u / n, y: v / n }
  }

  altura(p) { return p.tokens ? .25 + 3.4 * Math.sqrt(p.tokens / this.maior) : 0 }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
  }

  // -------------------------------------------------------------- desenhar

  sala() {
    const b = [], cor = CORES_ANDAR[this.numero % 4]
    for (let z = 0; z < PAREDE + 1; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      if (z === 0) b.push([x, y, 0, 'carvaoLiso', 'tabuas'])
      else if (!x || !y) b.push([x, y, z, z === PAREDE ? cor : z === 1 ? 'carvaoLiso' : 'branco'])
    }
    return this.montar(b, X, Y, PAREDE + 1)
  }

  /** Um quadro na parede do fundo: quatro quadrados com as cores da casa, rodados a cada andar. */
  quadro() {
    const x0 = 6, z0 = 3.2, l = 1.5, n = [0, 1, 0], y = 1.03
    const caixilho = [[x0 - .25, y, z0 - .25], [x0 + 2 * l + .25, y, z0 - .25], [x0 + 2 * l + .25, y, z0 + 2 * l + .25], [x0 - .25, y, z0 + 2 * l + .25]]
    this.poligono(caixilho, [150, 112, 50], n)
    for (let k = 0; k < 4; k++) {
      const u = x0 + (k % 2) * l, z = z0 + Math.floor(k / 2) * l, c = RGB[CORES_ANDAR[(k + this.numero) % 4]]
      this.poligono([[u + .06, y + .01, z + .06], [u + l - .06, y + .01, z + .06], [u + l - .06, y + .01, z + l - .06], [u + .06, y + .01, z + l - .06]], c, n)
    }
  }

  desenharPedestal(p) {
    const { l, a } = PEDESTAL
    this.caixa(p.x, p.y, 0, l, l, a, [236, 236, 232])
    this.caixa(p.x - .08, p.y - .08, a, l + .16, l + .16, .1, [214, 214, 210])
    const h = this.altura(p)
    if (h) this.caixa(p.x + .3, p.y + .3, a + .1, l - .6, l - .6, h, OURO, true)
    if (p.recorde && p.tokens) {                          // o maior dia do mês tem cordão de veludo
      const cantos = [[-.5, -.5], [l + .5, -.5], [l + .5, l + .5], [-.5, l + .5]]
      for (const [cx, cy] of cantos) this.caixa(p.x + cx - .06, p.y + cy - .06, 0, .12, .12, .8, [200, 170, 80])
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = cantos[k], [bx, by] = cantos[(k + 1) % 4]
        this.caixa(p.x + Math.min(ax, bx), p.y + Math.min(ay, by), .66, Math.abs(bx - ax) || .06, Math.abs(by - ay) || .06, .06, [150, 24, 40])
      }
      this.luzir(p.x + l / 2, p.y + l / 2, a + h + .4, p.doMuseu ? 5 : 3, p.doMuseu ? .7 + Math.sin(this.tempo * 3) * .1 : .45)
    }
  }

  desenhar() {
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens = {}
    this.mudou = false
    this.pintarFundo('#15171c')
    this.colar(this.imagens.sala ??= this.sala(), 0, 0, -1)
    if (!this.mes) { this.escrever('O museu ainda não tem nada para mostrar', X / 2, Y / 2, 2, '#191817', '#f4f1e6'); return }
    const [a, n] = this.mes.mes.split('-')
    const titulo = `${MESES[+n - 1]} ${a}`, l = Math.min(.28, (Y - 3) / larguraTexto(titulo))
    escreverTexto(this, (u, z) => [1.04, Y / 2 + larguraTexto(titulo) * l / 2 - u, z], titulo, l, 5.4, OURO, [1, 0, 0])
    this.quadro()
    // De trás para a frente, para os da frente taparem os de trás.
    for (const p of [...this.pedestais].sort((a, b) => a.x + a.y - b.x - b.y)) this.desenharPedestal(p)
    this.desenharPoeira()
  }
}
