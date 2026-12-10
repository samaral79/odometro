import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Guardado } from './guardado.js'

const armazem = (inicio = {}) => {
  const m = new Map(Object.entries(inicio))
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }
}
/** Um separador como o do jogo: antes de cada compra vê se há novidades. */
const separador = (a, versao = 5) => {
  const g = new Guardado(versao, a)
  let e = g.novidades() ?? g.anterior() ?? { prensas: 1, casas: 0 }
  return { ver: () => e = g.novidades() ?? e, comprar(o) { e = g.novidades() ?? e; e[o]++; g.gravar(e) }, gravar() { e = g.novidades() ?? e; g.gravar(e) } }
}

test('compras feitas em dois separadores não se perdem', () => {
  const a = armazem(), um = separador(a), dois = separador(a)
  for (let i = 0; i < 5; i++) { um.comprar('prensas'); dois.gravar(); dois.comprar('casas'); um.gravar() }
  assert.deepEqual(um.ver(), { prensas: 6, casas: 5 })
  assert.deepEqual(dois.ver(), { prensas: 6, casas: 5 })
})

test('uma página antiga não estraga a nova', () => {
  const a = armazem(), nova = separador(a, 5), velha = separador(a, 4)
  nova.comprar('prensas')
  velha.gravar()
  a.setItem('cidade', '{"v":4}')                          // as mais antigas escrevem aqui
  nova.comprar('prensas')
  assert.equal(nova.ver().prensas, 3)
  assert.equal(separador(a, 5).ver().prensas, 3)
})

test('uma versão nova continua a partir da anterior', () => {
  assert.deepEqual(separador(armazem({ cidade: '{"casas":7}' }), 5).ver(), { casas: 7 })
  assert.deepEqual(separador(armazem({ cidade: '{"casas":7}', 'cidade-v5': '{"casas":9}' }), 7).ver(), { casas: 9 })
})

test('sem armazém, ou com lixo lá dentro, joga-se na mesma', () => {
  const avariado = { getItem() { throw new Error() }, setItem() { throw new Error() } }
  for (const a of [avariado, armazem({ 'cidade-v5': '{', cidade: 'x' })]) { const s = separador(a); s.comprar('prensas'); assert.equal(s.ver().prensas, 2) }
})

test('um jogo que não se abriu fica guardado à parte, e avisa-se quando não dá para gravar', () => {
  const a = armazem(), g = new Guardado(5, a)
  g.recusar({ v: 9 })
  assert.equal(a.getItem('cidade-v5-recusado'), '{"v":9}')
  assert.equal(g.gravar({ casas: 1 }), true)
  const cheio = new Guardado(5, { getItem: () => null, setItem() { throw new Error('quota') } })
  assert.equal(cheio.gravar({ casas: 1 }), false)
  assert.equal(cheio.falhou, true)
})
