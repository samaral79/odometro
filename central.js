// Por dentro das centrais: a da luz tem turbinas que queimam tokens, a da água tem bombas.
// São três, e cada nível tem o seu material, como as ferramentas do Minecraft.

import { Mundo, OURO } from './blocos.js'
import { MAQUINAS } from './economia.js'

const X = 25, Y = 12, PAREDE = 8
const lugar = i => [3 + i * 7, 3]
const VERDE = [80, 224, 110], VERMELHO = [240, 66, 50], CINZA = [74, 78, 84]
const MATERIAIS = [
  { nome: 'madeira', bloco: 'tabuas', cor: [176, 136, 84] },
  { nome: 'pedra', bloco: 'pedregulho', cor: [132, 133, 136] },
  { nome: 'ferro', bloco: 'ferro', cor: [208, 212, 214] },
  { nome: 'ouro', bloco: 'ouro', cor: OURO },
  { nome: 'diamante', bloco: 'diamante', cor: [96, 222, 218] },
]
export const material = grau => MATERIAIS[Math.min(grau, MATERIAIS.length) - 1]

export class Central extends Mundo {
  constructor(tela, quieto, tipo) {
    super(tela, quieto)
    this.tipo = tipo
    this.noite = .12
    this.rodar = Array(MAQUINAS).fill(0)                  // cada máquina demora a arrancar e a parar
    this.giro = Array(MAQUINAS).fill(0)
    this.salto = Array(MAQUINAS).fill(0)
    this.placas = []
    this.imagens = {}
    this.gente = Array.from({ length: 4 }, (_, i) => this.nascer({ eixo: 'x', obreiro: true, x: 3 + i * 6, y: i % 2 ? 9.2 : 10.8, v: .9 + i * .15 }))
  }

  /** `precos` é quanto custa o próximo nível de cada máquina e `pode` se há dinheiro para ele. */
  dados(economia) {
    economia.graus.forEach((g, i) => {
      if (!this.economia || g <= this.economia.graus[i]) return
      const [x, y] = lugar(i)                             // subiu de nível: festa
      this.salto[i] = 1
      for (let k = 0; k < 5; k++) this.pulverizar(x + 2, y + 2, k, material(g).cor, 16, 1.6)
    })
    this.economia = { ...economia, graus: [...economia.graus] }
    this.mudou = true
  }

  limites() { return { e: -Y - 1, d: X + 1, c: -PAREDE * 1.12 - 1, b: (X + Y) / 2 + 2 } }

  /** Debaixo do rato: { o: número da máquina, melhorar } ou null. O letreiro melhora, a máquina liga e desliga. */
  procurar(px, py) {
    const n = this.nitidez
    for (let i = MAQUINAS - 1; i >= 0; i--) {
      const [x, y] = lugar(i), p = this.placas[i], noLetreiro = p && px * n >= p[0] && px * n <= p[0] + p[2] && py * n >= p[1] && py * n <= p[1] + p[3] + 6 * n
      if (noLetreiro) return { o: i, melhorar: true, x: (p[0] + p[2] / 2) / n, y: p[1] / n }
      if (this.dentro(px * n, py * n, x, y, 0, 4, 4, 5)) return { o: i, x: (p ? p[0] + p[2] / 2 : px * n) / n, y: (p ? p[1] : py * n) / n }
    }
    return null
  }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
    this.economia.ligadas.forEach((l, i) => {
      this.salto[i] = Math.max(0, this.salto[i] - dt * 1.4)
      this.rodar[i] += ((l ? this.economia.pagas : 0) - this.rodar[i]) * Math.min(1, dt * 2.2)
      this.giro[i] += this.rodar[i] * dt * (6 + Math.min(10, this.economia.graus[i]))
      if (this.rodar[i] < .5 || Math.random() > dt * 5) return
      const [x, y] = lugar(i)
      this.tipo === 'luz' ? this.pulverizar(x + 2, y + 4.1, 1.2, [255, 170 + Math.random() * 60, 60], 2, .6) : this.pulverizar(x + 2, y + 2, 5.2, [120, 180, 250], 2, .5)
    })
    for (const e of this.gente) {
      e.x += e.sentido * e.v * dt
      if (e.x < 1.5 || e.x > X - 1.5) { e.sentido *= -1; e.x = Math.min(X - 1.5, Math.max(1.5, e.x)) }
    }
  }

  sala() {
    const b = [], parede = this.tipo === 'luz' ? 'tijolo' : 'azulejo'
    for (let z = 0; z < PAREDE + 1; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      if (z === 0) b.push([x, y, 0, 'pedra', y === 8 ? 'escuro' : (x + y) % 2 ? 'laje' : 'betao'])
      else if (!x || !y) b.push([x, y, z, z === 1 || z === PAREDE ? 'pedregulho' : (x || y) % 6 === 0 ? 'ferro' : parede])
    }
    return this.montar(b, X, Y, PAREDE + 1)
  }

  corpo(grau, viva) {
    const b = [], m = material(grau).bloco
    for (let z = 0; z < 4; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const meio = x > 0 && x < 3
      if (this.tipo === 'luz') { if (z < 3 || (meio && y > 0 && y < 3)) b.push([x, y, z, z && !meio ? m : y === 3 && meio && z < 2 ? (viva ? 'fornalha' : 'apagada') : z === 3 ? m : 'pedregulho', m]) }
      else if (z < 1 || (z === 1 && (x + y) % 3 === 0)) b.push([x, y, z, m])
    }
    return this.montar(b, 4, 4, 4)
  }

  maquina(i) {
    const [x, y] = lugar(i), grau = this.economia.graus[i], r = this.rodar[i], viva = r > .25, { cor } = material(grau), cx = x + 2, cy = y + 2, g = this.g
    const estica = this.salto[i] ? 1 + Math.sin(this.salto[i] * 16) * this.salto[i] * .12 : 1
    this.colar(this.imagens[`${Math.min(grau, MATERIAIS.length)}${viva}`] ??= this.corpo(grau, viva), x, y, 0, estica)
    if (this.tipo === 'luz') {
      this.caixa(cx - .3, cy - .3, 4, .6, .6, .7, [150, 154, 158])
      for (let p = 0; p < 4; p++) {                       // as pás, feitas de cubos
        const a = this.giro[i] + p * Math.PI / 2
        for (let d = .7; d < 2.2; d += .5) this.caixa(cx + Math.cos(a) * d - .22, cy + Math.sin(a) * d - .22, 4.35, .44, .44, .22, p % 2 ? [226, 230, 232] : cor)
      }
      if (viva) this.luzir(x + 2, y + 4.2, 1.2, 5, .55 * r)
    } else {
      const sobe = this.quieto ? .5 : (Math.sin(this.giro[i]) + 1) / 2
      this.caixa(x + 1, y + 1, 2, 2, 2, .4 + (.8 + sobe * 1.1) * Math.max(.1, r), viva ? [64, 134, 226] : [48, 70, 104], viva)
      g.globalAlpha = .28
      this.caixa(x + .9, y + .9, 2, 2.2, 2.2, 2.6, [210, 236, 250])
      g.globalAlpha = 1
      for (const [u, v] of [[.7, .7], [3, .7], [.7, 3], [3, 3]]) this.caixa(x + u, y + v, 2, .3, .3, 2.7, cor)
      this.caixa(x + .6, y + .6, 4.6, 2.8, 2.8, .35, cor)
      this.caixa(x + 1.7, y + 1.7, 4.9, .6, .6, .4 + sobe * 1.2 * r, [200, 116, 78])
    }
    const on = this.economia.ligadas[i]                   // a alavanca
    this.caixa(x + 4.35, y + 2.9, 0, .5, .5, 1.5, [110, 114, 120])
    this.caixa(x + 4.42, y + 2.97, 1.5, .36, .36, .36, on ? VERDE : VERMELHO, true)
    this.caixa(x + 4.5, y + 3.4, on ? .95 : .35, .2, .45, .2, [236, 236, 230])
  }

  desenhar() {
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens = {}
    this.mudou = false
    const g = this.g, { ligadas, nivel, graus, pode } = this.economia
    g.fillStyle = this.tipo === 'luz' ? '#1a1412' : '#0c191e'
    g.fillRect(0, 0, this.L, this.A)
    this.colar(this.imagens.sala ??= this.sala(), 0, 0, -1)
    for (let i = 0; i < 10; i++) {                        // dez lâmpadas dizem que parte da cidade está servida
      const on = i < Math.round(nivel * 10)
      this.caixa(2.4 + i * 2.1, 1, 5.8, 1.5, .3, 1, on ? nivel > .93 ? VERDE : nivel > .5 ? OURO : VERMELHO : CINZA, on)
    }
    for (let i = 0; i < MAQUINAS; i++) this.maquina(i)
    const usa = ligadas.lastIndexOf(true)                 // o tapete leva os tokens às máquinas ligadas
    if (usa >= 0 && this.economia.pagas > .05) for (let k = 0; k < 13; k++) {
      const x = (k * 2 + (this.quieto ? 0 : this.tempo * 2.4)) % 26
      if (x < 5 + usa * 7) this.caixa(x, 8.25, 0, .5, .5, .5, OURO, true)
    }
    for (const e of [...this.gente].sort((a, b) => a.x + a.y - b.x - b.y)) this.pessoa(e, e.x, e.y)
    this.desenharPoeira()
    this.placas = graus.map((n, i) => {
      const [x, y] = lugar(i), pula = pode[i] && !this.quieto ? Math.abs(Math.sin(this.tempo * 3 + i)) * .25 : 0
      return this.escrever(pode[i] ? `Nível ${n} ▲` : `Nível ${n}`, x + 2, y + 2, 5.8 + pula, pode[i] ? '#12240f' : '#ffc448', pode[i] ? '#8fe070' : '#1c2a22')
    })
  }
}
