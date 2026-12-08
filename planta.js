// A planta da cidade: quem constrói o quê e onde. Aqui não se desenha nada.
// As mesmas obras dão sempre a mesma cidade, e o que já está construído não muda de sítio.

export const BLOCO = 250_000      // tokens
export const LADO = 7             // blocos de lado de um lote
export const RUA = 3
export const PASSO = LADO + RUA

// Números ao acaso, mas sempre os mesmos para a mesma semente.
export function acaso(semente) {
  let s = semente >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export const sementeDe = texto => [...texto].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0) | 0, 7)

/** Os blocos de um prédio, pela ordem em que se põem: andar a andar, sem nenhum no ar. */
export function forma(semente, baixo, teto = 99) {
  const r = acaso(semente), tipo = Math.floor(r() * 4), blocos = []
  const andar = (z, x0, y0, l, c, dentro = () => true) => {
    for (let y = y0; y < y0 + c; y++) for (let x = x0; x < x0 + l; x++) if (dentro(x, y)) blocos.push([x, y, z])
  }
  const altura = Math.min(teto, baixo ? 5 + Math.floor(r() * 5) : 14 + Math.floor(r() * 12))
  const deitado = r() < .5
  for (let z = 0; z < altura; z++) {
    if (tipo === 0) andar(z, 1, 1, 5, 5)                                            // torre
    else if (tipo === 1) deitado ? andar(z, 0, 1, 7, 5) : andar(z, 1, 0, 5, 7)      // prédio comprido
    else if (tipo === 2) {                                                          // em degraus
      const d = z < altura * .4 ? 0 : z < altura * .75 ? 1 : 2
      andar(z, d, d, 7 - 2 * d, 7 - 2 * d)
    } else andar(z, 0, 0, 7, 7, (x, y) => x < 3 || y < 3)                           // em L, com pátio à frente
  }
  return blocos
}

export const chave = (gx, gy) => `${gx},${gy}`
export const ESPECIAIS = { '0,0': 'cofre', '1,0': 'luz', '0,1': 'agua', '-1,-1': 'fabrica', '-2,-1': 'fabrica', '-1,-2': 'fabrica', '-2,-2': 'fabrica' }

export class Planta {
  constructor() {
    this.donos = new Map()        // nome -> { nome, solta, blocos, lotes }
    this.lotes = new Map()        // "gx,gy" -> lote
    this.historia = []            // cada bloco, pela ordem em que foi posto: { lote, dia }
    this.ocupados = new Set(Object.keys(ESPECIAIS))
  }

  /** O lote livre mais perto de (x, y). */
  livre(x, y) {
    for (let raio = 1; ; raio++) {
      let melhor = null
      for (let gx = x - raio; gx <= x + raio; gx++) for (let gy = y - raio; gy <= y + raio; gy++) {
        const longe = Math.hypot(gx - x, gy - y) + Math.hypot(gx, gy) * .01
        if (longe <= raio + .5 && !this.ocupados.has(chave(gx, gy)) && (!melhor || longe < melhor.longe)) melhor = { gx, gy, longe }
      }
      if (melhor) return melhor
    }
  }

  abrirLote(dono) {
    const perto = dono.lotes[0] ?? { gx: 0, gy: 0 }, { gx, gy } = this.livre(perto.gx, perto.gy)
    const lote = { gx, gy, dono, semente: sementeDe(dono.nome) + dono.lotes.length * 7919, n: 0 }
    // À frente do cofre e das centrais só há prédios baixos, para não os taparem.
    const tapa = gx >= 0 && gy >= 0 && Math.abs(gx - gy) < 2
    lote.forma = forma(lote.semente, dono.solta, tapa ? [4, 4, 4, 6, 12, 19][gx + gy] : undefined)
    this.ocupados.add(chave(gx, gy))
    this.lotes.set(chave(gx, gy), lote)
    dono.lotes.push(lote)
    return lote
  }

  /** Esta cidade ainda corresponde às obras? Não, se uma conversa mudou de título ou de projeto: o que era de um nome passou para outro. */
  serve(obras) {
    const tokens = new Map()
    for (const [, nome, solta, n] of obras) tokens.set(`${solta}${nome}`, (tokens.get(`${solta}${nome}`) ?? 0) + n)
    for (const [k, dono] of this.donos) if (dono.blocos > Math.floor((tokens.get(k) ?? 0) / BLOCO)) return false
    return true
  }

  /** Recebe todas as obras desde o início, [dia, nome, solta, tokens], e constrói só o que falta. */
  construir(obras) {
    const antes = this.historia.length, tokens = new Map()
    for (const [dia, nome, solta, n] of obras) {
      const k = `${solta}${nome}`, soma = (tokens.get(k) ?? 0) + n
      tokens.set(k, soma)
      let dono = this.donos.get(k)
      if (!dono) this.donos.set(k, dono = { nome, solta, blocos: 0, lotes: [] })
      for (; dono.blocos < Math.floor(soma / BLOCO); dono.blocos++) {
        let lote = dono.lotes.at(-1)
        if (!lote || lote.n === lote.forma.length) lote = this.abrirLote(dono)
        lote.n++
        this.historia.push({ lote, dia })
      }
    }
    return this.historia.length - antes
  }
}
