// Por dentro das centrais: a da luz tem turbinas que queimam tokens, a da água tem bombas.

import { Mundo, OURO } from './blocos.js'
import { MAQUINAS } from './economia.js'

const X = 27, Y = 17, PAREDE = 7
const lugar = i => [2 + (i % 4) * 6, 2 + Math.floor(i / 4) * 7]         // quatro em cada fila
const VERDE = [80, 224, 110], VERMELHO = [240, 66, 50], CINZA = [74, 78, 84]

export class Central extends Mundo {
  constructor(tela, quieto, tipo) {
    super(tela, quieto)
    this.tipo = tipo
    this.noite = .12
    this.rodar = Array(MAQUINAS).fill(0)                  // cada máquina demora a arrancar e a parar
    this.giro = Array(MAQUINAS).fill(0)
    this.gente = Array.from({ length: 4 }, (_, i) => this.nascer({ eixo: 'x', obreiro: true, x: 3 + i * 6, y: i % 2 ? 7.6 : 14.8, v: .9 + i * .15 }))
  }

  dados(economia) { this.economia = economia }
  limites() { return { e: -Y - 1, d: X + 1, c: -PAREDE * 1.12 - 1, b: (X + Y) / 2 + 2 } }

  /** A máquina que está debaixo do rato, ou null. */
  procurar(px, py) {
    for (let i = this.economia.ligadas.length - 1; i >= 0; i--) {
      const [x, y] = lugar(i)
      if (!this.dentro(px * this.nitidez, py * this.nitidez, x, y, 0, 4, 4, 5)) continue
      const [a, b] = this.ponto(x, y, 5)
      return { o: i, x: a / this.nitidez, y: b / this.nitidez }
    }
    return null
  }

  andar(dt) {
    this.tempo += dt
    this.andarPoeira(dt)
    this.economia.ligadas.forEach((l, i) => {
      this.rodar[i] += ((l ? this.economia.pagas : 0) - this.rodar[i]) * Math.min(1, dt * 2.2)
      this.giro[i] += this.rodar[i] * dt * 9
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
    const b = [], luz = this.tipo === 'luz', parede = luz ? 'tijolo' : 'azulejo'
    for (let z = 0; z < PAREDE + 1; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      if (z === 0) b.push([x, y, 0, 'pedra', y === 7 || y === 14 ? 'escuro' : (x + y) % 2 ? 'laje' : 'betao'])
      else if (!x || !y) b.push([x, y, z, z === 1 || z === PAREDE ? 'pedregulho' : (x || y) % 6 === 0 ? 'ferro' : parede])
    }
    return this.montar(b, X, Y, PAREDE + 1)
  }

  turbina(i, x, y) {
    const r = this.rodar[i], viva = r > .25
    this.colar(this.imagens[viva ? 'viva' : 'parada'] ??= this.montar(this.corpo(viva), 4, 4, 4), x, y)
    const [cx, cy] = [x + 2, y + 2]
    this.caixa(cx - .3, cy - .3, 4, .6, .6, .7, [150, 154, 158])
    for (let p = 0; p < 4; p++) {                         // as pás, feitas de cubos
      const a = this.giro[i] + p * Math.PI / 2
      for (let d = .7; d < 2.2; d += .5) this.caixa(cx + Math.cos(a) * d - .22, cy + Math.sin(a) * d - .22, 4.35, .44, .44, .22, p % 2 ? [226, 230, 232] : [200, 116, 78])
    }
    if (viva) this.luzir(x + 2, y + 4.2, 1.2, 5, .55 * r)
  }

  bomba(i, x, y) {
    const r = this.rodar[i], viva = r > .25, sobe = this.quieto ? .5 : (Math.sin(this.giro[i]) + 1) / 2
    this.colar(this.imagens.base ??= this.montar(this.corpo(), 4, 4, 2), x, y)
    this.caixa(x + 1, y + 1, 2, 2, 2, .4 + (.8 + sobe * 1.1) * Math.max(.1, r), viva ? [64, 134, 226] : [48, 70, 104], viva)
    this.g.globalAlpha = .28
    this.caixa(x + .9, y + .9, 2, 2.2, 2.2, 2.6, [210, 236, 250])
    this.g.globalAlpha = 1
    for (const [u, v] of [[.7, .7], [3, .7], [.7, 3], [3, 3]]) this.caixa(x + u, y + v, 2, .3, .3, 2.7, [150, 156, 160])
    this.caixa(x + .6, y + .6, 4.6, 2.8, 2.8, .35, [202, 206, 208])
    this.caixa(x + 1.7, y + 1.7, 4.9, .6, .6, .4 + sobe * 1.2 * r, [200, 116, 78])
  }

  corpo(viva) {
    const b = []
    for (let z = 0; z < 4; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const meio = x > 0 && x < 3
      if (this.tipo === 'luz') { if (z < 3 || (meio && y > 0 && y < 3)) b.push([x, y, z, z === 3 ? 'ferro' : z && !meio ? 'cobre' : y === 3 && meio && z < 2 ? (viva ? 'fornalha' : 'apagada') : 'pedregulho', 'ferro']) }
      else if (z < 1 || (z === 1 && (x + y) % 3 === 0)) b.push([x, y, z, z ? 'cobre' : 'ferro'])
    }
    return b
  }

  desenhar() {
    if (this.paleta.preparar(this.q, this.h, this.noite)) this.imagens = {}
    this.mudou = false
    const g = this.g, { ligadas, nivel } = this.economia, luz = this.tipo === 'luz'
    g.fillStyle = luz ? '#1a1412' : '#0c191e'
    g.fillRect(0, 0, this.L, this.A)
    this.colar(this.imagens.sala ??= this.sala(), 0, 0, -1)

    // Na parede, dez lâmpadas dizem que parte da cidade está servida.
    for (let i = 0; i < 10; i++) {
      const on = i < Math.round(nivel * 10)
      this.caixa(3 + i * 2.1, 1, 4.6, 1.5, .3, 1.2, on ? nivel > .93 ? VERDE : nivel > .5 ? OURO : VERMELHO : CINZA, on)
    }
    for (let f = 0; f < 2; f++) {
      const y = f * 7 + 2
      // Tapete rolante: os tokens chegam às máquinas que estão ligadas.
      for (let i = f * 4; i < Math.min(ligadas.length, f * 4 + 4); i++) {
        const [x] = lugar(i)
        luz ? this.turbina(i, x, y) : this.bomba(i, x, y)
        this.caixa(x + 4.15, y + 2.9, 0, .5, .5, 1.5, [110, 114, 120])
        this.caixa(x + 4.22, y + 2.97, 1.5, .36, .36, .36, ligadas[i] ? VERDE : VERMELHO, true)
        this.caixa(x + 4.3, y + 3.4, ligadas[i] ? .95 : .35, .2, .45, .2, [236, 236, 230])
      }
      for (let i = Math.max(ligadas.length, f * 4); i < f * 4 + 4; i++) {        // lugar para mais uma
        const [x] = lugar(i)
        for (const [a, b, l, c] of [[0, 0, 4, .25], [0, 3.75, 4, .25], [0, .25, .25, 3.5], [3.75, .25, .25, 3.5]]) this.caixa(x + a, y + b, 0, l, c, .06, [240, 190, 50])
      }
      const usa = ligadas.slice(f * 4, f * 4 + 4).lastIndexOf(true)
      if (usa >= 0 && this.economia.pagas > .05) for (let k = 0; k < 14; k++) {
        const x = (k * 2 + (this.quieto ? 0 : this.tempo * 2.4)) % 28
        if (x < 4 + usa * 6) this.caixa(x, f * 7 + 7.25, 0, .5, .5, .5, OURO, true)
      }
      for (const e of this.gente) if ((e.y > 10) === !!f) this.pessoa(e, e.x, e.y + .9)
    }
    this.desenharPoeira()
  }
}
