// O que há debaixo da cidade. O mesmo dia, andar e sítio dão sempre os mesmos blocos, e todos os dias há minério novo.

import { LADO, acaso, sementeDe } from './planta.js'

export const ANDARES = [
  { nome: 'Esgoto', rocha: 'pedra', solo: 'terra', rijo: 1, sorte: [.05, .03, .014, .0012] },
  { nome: 'Grutas', rocha: 'ardosia', solo: 'musgo', rijo: 1.5, sorte: [.05, .045, .028, .006] },
  { nome: 'Lava', rocha: 'basalto', solo: 'cinza', rijo: 2.2, sorte: [.035, .05, .05, .016] },
]
const MINERIOS = ['carvao', 'ferro', 'ouro', 'diamante']
// `vale` é vezes a escala da cidade. Os blocos que não estão aqui valem como pedra.
export const TIPOS = {
  carvao: { nome: 'Carvão', dureza: 3, vale: 30 },
  ferro: { nome: 'Ferro', dureza: 4, vale: 100 },
  ouro: { nome: 'Minério de tokens', dureza: 5, vale: 400 },
  diamante: { nome: 'Diamante', dureza: 7, vale: 2000 },
  bau: { nome: 'Baú', dureza: 2, vale: 900 },
  cristal: { nome: 'Cristal', dureza: 3, vale: 60 },
  cogumelo: { nome: 'Cogumelo gigante', dureza: 1, vale: 8 },
  terra: { dureza: 1.5, vale: .5 }, musgo: { dureza: 1.5, vale: .5 }, cinza: { dureza: 1.5, vale: .5 },
  madeira: { dureza: 2, vale: 3 },
}
const PEDRA = { dureza: 2.5, vale: 1 }
export const tipo = t => TIPOS[t] ?? PEDRA
export const golpes = (t, andar, picareta) => Math.max(1, Math.ceil(tipo(t).dureza * ANDARES[andar].rijo / picareta))

const SITIOS = ['monte', 'monte', 'monte', 'monte', 'monte', 'lago', 'gruta', 'mina']
export const sitioDe = (andar, k) => SITIOS[Math.floor(acaso(sementeDe(`${andar}|${k}`) * 7 + 3)() * SITIOS.length)]

/** Os blocos entre as ruas de uma célula: { id, x, y, z, tipo }, de baixo para cima e de trás para a frente. */
export function blocosDe(andar, dia, k) {
  const { rocha, solo, sorte } = ANDARES[andar], feitio = acaso(sementeDe(`${andar}|${k}`) * 7 + 3), r = acaso(sementeDe(`${andar}|${dia}|${k}`) * 13 + 5)
  const sitio = SITIOS[Math.floor(feitio() * SITIOS.length)]
  const altos = Array.from({ length: LADO * LADO }, () => feitio()), blocos = [], rico = sitio === 'mina' ? 2.5 : 1
  const bau = r() < .09 ? [3 + Math.floor(r() * 3), 3 + Math.floor(r() * 3)] : null
  const por = (x, y, z, tipo) => blocos.push({ id: `${x}${y}${z}`, x, y, z, tipo })
  const pedra = () => {
    let n = r() / rico
    for (let i = MINERIOS.length - 1; i >= 0; i--) { if (n < sorte[i]) return MINERIOS[i]; n -= sorte[i] }
    return rocha
  }
  // A primeira fila é passeio. Atrás é mais baixo, para não tapar a rua.
  const alto = (x, y) => sitio === 'lago' ? x === 1 || y === 1 || x === 6 || y === 6 ? 1 : 0
    : sitio === 'monte' ? Math.max(1, Math.min(x, y, 4) - (altos[y * LADO + x] < .22)) : 1
  for (let z = 0; z < 5; z++) for (let y = 1; y < LADO; y++) for (let x = 1; x < LADO; x++) {
    const h = alto(x, y)
    if (z < h) por(x, y, z, z === h - 1 && sitio !== 'mina' && altos[y * LADO + x] < .7 ? solo : pedra())
    else if (bau && z === h && x === bau[0] && y === bau[1] && sitio !== 'lago') por(x, y, z, 'bau')
    else if (sitio === 'gruta') {                         // cogumelos, e cristais mais abaixo
      const pe = (x === 2 && y === 2) || (x === 5 && y === 4)
      if (andar) { if (pe ? z < 4 - (x === 5) : z === 1 && altos[y * LADO + x] > .78) por(x, y, z, 'cristal') }
      else if (pe && z < 3 - (x === 5)) por(x, y, z, 'cogumelo')
      else if ((z === 3 && Math.abs(x - 2) < 2 && Math.abs(y - 2) < 2) || (z === 2 && Math.abs(x - 5) < 2 && Math.abs(y - 4) < 2)) por(x, y, z, 'cogumelo')
    } else if (sitio === 'mina' && ((x === 1 || x === 5) && (z < 4 ? y === 1 || y === 5 : y < 6))) por(x, y, z, 'madeira')
  }
  return blocos
}
