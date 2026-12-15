// As regras da condução, sem desenho nenhum: quem vai onde, quem bate e o piloto automático.
// Distâncias em metros e velocidades em metros por segundo. `z` é a distância à frente do carro.

export const FAIXAS = [-4.1, 0, 4.1]
const BERMA = 7.7
const MAXIMA = 100           // 360 km/h, por muitos tokens que se gastem
const LARGURA = 1.8          // a partir daqui, dois carros lado a lado já se tocam
const TRAS = -3.6, FRENTE = 5

const limitar = (v, a, b) => Math.min(b, Math.max(a, v))
const chegar = (v, alvo, passo) => v + limitar(alvo - v, -passo, passo)

export class Conducao {
  constructor(sorte = Math.random) {
    this.sorte = sorte
    this.x = FAIXAS[2]
    this.v = 0
    this.lado = 0            // velocidade para os lados
    this.volante = 0         // -1 tudo à esquerda, 1 tudo à direita
    this.auto = true
    this.faixa = 2           // a faixa que o piloto automático quer
    this.espera = 0
    this.carros = []
    this.pedacos = []
    this.batidas = 0
    this.seguidos = 0        // ultrapassados desde a última batida
    this.recorde = 0
    this.tremor = 0
    this.novo = 0
  }

  assumir() {
    if (!this.auto) return
    this.auto = false
    this.batidas = this.seguidos = 0
    if (this.v > 5) for (let z = 120; z < 400; z += 38 + this.sorte() * 30) this.aparecer(z)
  }

  largar() {
    if (this.auto) return
    this.auto = true
    this.faixa = FAIXAS.reduce((m, f, i) => Math.abs(f - this.x) < Math.abs(FAIXAS[m] - this.x) ? i : m, 0)
  }

  /** Avança `dt` segundos. `ritmo` é a velocidade dos tokens. Devolve true se houve uma batida. */
  passo(dt, { comandos = {}, ritmo = 0, curva = 0, sessoes = 0 } = {}) {
    ritmo = Math.min(ritmo, MAXIMA)
    if (this.auto) this.piloto(dt, ritmo)
    else this.manual(dt, ritmo, comandos, curva)
    this.x = limitar(this.x + this.lado * dt, -BERMA, BERMA)
    this.tremor = Math.max(0, this.tremor - dt * 1.6)
    this.transito(dt, sessoes)
    const bateu = this.bater()
    for (const p of this.pedacos) {
      p.vy -= 13 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += (p.v - this.v) * dt
      p.giro += p.roda * dt
      if (p.y < 0) { p.y = 0; p.vy *= -.4; p.vx *= .6; p.v *= .6 }
      p.vida -= dt
    }
    this.pedacos = this.pedacos.filter(p => p.vida > 0 && p.z > 1)
    return bateu
  }

  // ------------------------------------------------------------ a conduzir

  // Só se vira: quem acelera é o Claude, a gastar tokens.
  manual(dt, ritmo, { esquerda, direita }, curva) {
    const virar = (direita ? 1 : 0) - (esquerda ? 1 : 0)
    this.volante = chegar(this.volante, virar, dt * (virar ? 4.5 : 6))
    const berma = Math.abs(this.x) > BERMA - .9
    const alvo = berma ? Math.min(ritmo, 18) : ritmo
    this.v = this.v < alvo ? Math.min(alvo, this.v + 9 * dt) : Math.max(alvo, this.v - (berma ? 14 : 6) * dt)
    const agarra = Math.min(1, this.v / 12)
    // Nas curvas, quanto mais depressa, mais o carro foge para fora.
    this.lado = this.volante * agarra * (5 + this.v * .06) - curva * this.v * this.v * 3
    if (berma) this.tremor = Math.max(this.tremor, .16 * agarra)
  }

  // ------------------------------------------------------------ piloto automático

  /** O carro mais perto à frente, nessa posição da estrada. */
  aFrente(x, folga = 2.3) {
    let perto = null
    for (const c of this.carros) {
      if (!c.voa && c.z > 0 && Math.abs(c.x - x) < folga && (!perto || c.z < perto.z)) perto = c
    }
    return perto
  }

  livre(i, segundos, distancia) {
    const x = FAIXAS[i]
    if (x === undefined) return false
    return this.carros.every(c => c.voa || Math.abs(c.x - x) > 2.3 || c.z < -14
      || (c.z > distancia && (c.z - 8) / Math.max(.01, this.v - c.v) > segundos))
  }

  piloto(dt, ritmo) {
    this.espera = Math.max(0, this.espera - dt)
    const c = this.aFrente(FAIXAS[this.faixa]), noSitio = Math.abs(this.x - FAIXAS[this.faixa]) < .5
    if (noSitio && this.espera === 0) {
      const aperta = c && c.v < ritmo - .3 && (c.z < 34 || (c.z - 8) / Math.max(.01, this.v - c.v) < 5.5)
      const outra = aperta
        ? [this.faixa - 1, this.faixa + 1].find(i => this.livre(i, 6, 20))
        : this.livre(this.faixa + 1, 14, 70) ? this.faixa + 1 : undefined      // conduz-se pela direita
      if (outra !== undefined) { this.faixa = outra; this.espera = 1.4 }
    }
    // Nunca mais depressa do que dá para travar atrás de quem vai à frente.
    let seguro = Infinity
    for (const p of [this.aFrente(this.x), c]) {
      if (p) seguro = Math.min(seguro, Math.sqrt(Math.max(0, p.v * p.v + 2 * 7 * (p.z - 11))))
    }
    const alvo = Math.min(ritmo, seguro)
    this.v = this.v < alvo ? Math.min(alvo, this.v + 5 * dt) : Math.max(alvo, this.v - (this.v > seguro ? 22 : 6) * dt)
    if (this.v < .02 && ritmo < .02) this.v = 0
    const falta = FAIXAS[this.faixa] - this.x, depressa = Math.min(3.4, this.v * .3)
    this.lado = chegar(this.lado, limitar(falta * 1.7, -depressa, depressa), dt * 7)
    this.volante = chegar(this.volante, limitar(this.lado / 7, -1, 1), dt * 2.5)
  }

  // ------------------------------------------------------------ trânsito

  transito(dt, sessoes) {
    const meus = this.carros.filter(c => c.sessao)
    for (let i = meus.length; i < sessoes; i++) {
      this.carros.push({ sessao: true, x: FAIXAS[0], z: 320 + i * 24, v: this.v, cor: i % 5, y: 0 })
    }
    if (meus.length > sessoes) meus.at(-1).sessao = false       // a sessão parou: passa a ser trânsito

    let ordem = 0
    for (const c of this.carros) {
      if (c.voa) { this.voar(c, dt); continue }
      if (c.sessao && this.auto) {                               // as sessões acompanham-te, na faixa da esquerda
        // Só mudam de faixa quando não há ninguém ao lado, contigo incluído.
        const lado = Math.abs(c.z) < 22 || this.carros.some(o => o !== c && !o.voa && Math.abs(o.z - c.z) < 14 && Math.abs(o.x - FAIXAS[0]) < 2)
        if (!lado) c.x = chegar(c.x, FAIXAS[0], dt * 2)
        c.v = chegar(c.v, limitar(this.v + (36 + 20 * ordem++ - c.z) * .22, 0, this.v + 25), dt * 18)
      } else {
        c.v = chegar(c.v, c.quer ??= Math.max(9, this.v * .6), dt * 5)
        if (this.v < 3) c.v = Math.max(c.v, 10)     // parado, o trânsito segue viagem
      }
      for (const o of this.carros) {                             // ninguém passa por cima de ninguém
        if (o !== c && !o.voa && Math.abs(o.x - c.x) < 2 && o.z > c.z && o.z - c.z < 11) c.v = Math.min(c.v, Math.max(0, o.v - (11 - o.z + c.z) * .5))
      }
      // Quem vem atrás de ti, ou atrás da faixa para onde vais, espera.
      if (c.z < 0 && (Math.abs(c.x - this.x) < 3 || (this.auto && Math.abs(c.x - FAIXAS[this.faixa]) < 2.3))) c.v = Math.min(c.v, c.z < TRAS ? Math.max(0, this.v - 1) : this.v)
      c.z += (c.v - this.v) * dt
      if (c.z < TRAS - 1 && !c.passado) {
        c.passado = true
        if (!this.auto) this.recorde = Math.max(this.recorde, ++this.seguidos)
      }
    }
    this.carros = this.carros.filter(c => c.z > -16 && c.z < 700)

    this.novo -= Math.max(0, this.v) * dt
    if (this.novo <= 0 && this.v > 5) this.aparecer()
  }

  aparecer(z = 400 + this.sorte() * 60) {
    const apertado = this.auto ? 0 : Math.min(1, this.seguidos / 60)
    this.novo = (this.auto ? 110 : 46 - 20 * apertado) * (.6 + this.sorte())
    const perto = this.carros.filter(c => !c.voa && Math.abs(c.z - z) < 34)
    // A faixa da esquerda fica para as sessões quando vai o piloto. Há sempre uma faixa livre para passar.
    const podem = (this.auto ? [1, 2, 2] : [0, 1, 2]).filter(i => perto.every(c => Math.abs(c.x - FAIXAS[i]) > 2))
    if (!podem.length || new Set(perto.map(c => c.x)).size >= 2) return
    const quer = Math.min(34, this.v * (.38 + this.sorte() * .32))
    this.carros.push({ x: FAIXAS[podem[Math.floor(this.sorte() * podem.length)]], z, v: quer, quer, cor: Math.floor(this.sorte() * 5), y: 0 })
  }

  // ------------------------------------------------------------ batidas

  bater() {
    let bateu = false
    for (const c of this.carros) {
      if (c.voa || c.z < TRAS || c.z > FRENTE || Math.abs(c.x - this.x) > LARGURA) continue
      const forca = limitar(Math.abs(this.v - c.v) / 30 + this.v / 60, .35, 1.6)
      const para = Math.sign(c.x - this.x) || (this.sorte() < .5 ? -1 : 1)
      c.voa = { vx: para * (1.5 + 3 * this.sorte() + 1.5 * forca), vy: 6 + 3.6 * forca, roda: para * (2 + 4 * this.sorte()), tomba: 4 + 5 * this.sorte(), saltos: 0 }
      c.z = Math.max(c.z, 4)
      c.v = this.v * .62 + 13 + 5 * forca                        // sobe mesmo à tua frente, para se ver bem
      c.giro = c.tombo = 0
      for (let i = 0; i < 26; i++) {
        this.pedacos.push({
          x: c.x + (this.sorte() - .5) * 1.6, y: .4 + this.sorte(), z: c.z + .5, v: this.v * .62 + 3 + this.sorte() * 12,
          vx: (this.sorte() - .5) * 11, vy: 2 + this.sorte() * 8, giro: 0, roda: (this.sorte() - .5) * 20,
          faisca: i < 14, cor: c.cor, l: .08 + this.sorte() * .26, vida: i < 14 ? .5 + this.sorte() * .5 : 2.4,
        })
      }
      this.v *= .62
      this.tremor = 1
      this.batidas++
      this.seguidos = 0
      bateu = true
    }
    return bateu
  }

  voar(c, dt) {
    const f = c.voa
    if (f.saltos >= 4) {                                  // já no chão: assenta, arrasta-se para a berma e fica para trás
      const assentar = k => k + (Math.round(k / Math.PI) * Math.PI - k) * Math.min(1, dt * 6)
      c.giro = assentar(c.giro); c.tombo = assentar(c.tombo)
      c.x += ((c.x < 0 ? -1 : 1) * 10.4 - c.x) * Math.min(1, dt * 1.5)
      c.v = Math.max(0, c.v - 14 * dt)
      c.z += (c.v - this.v) * dt
      return
    }
    f.vy -= 13 * dt
    c.x += f.vx * dt
    c.y += f.vy * dt
    c.z += (c.v - this.v) * dt
    c.giro += f.roda * dt
    c.tombo += f.tomba * dt
    if (c.y >= 0) return
    c.y = 0
    f.saltos++
    f.vy = f.saltos < 4 ? -f.vy * .48 : 0
    c.v *= .72; f.roda *= .6; f.tomba *= .6
  }
}
