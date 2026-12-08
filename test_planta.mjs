import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLOCO, ESPECIAIS, LADO, Planta, forma } from './planta.js'

const retrato = p => [...p.lotes].map(([k, l]) => [k, l.dono.nome, l.n])

test('cada bloco são 250 mil tokens', () => {
  const p = new Planta()
  assert.equal(p.construir([['d1', 'a', false, BLOCO * 2.5], ['d2', 'a', false, BLOCO * .5], ['d2', 'b', true, BLOCO - 1]]), 3)
  assert.deepEqual(p.historia.map(h => h.dia), ['d1', 'd1', 'd2'])
})

test('crescer não muda o que já lá está, e recarregar dá a mesma cidade', () => {
  const obras = [['d1', 'a', false, BLOCO * 900], ['d1', 'b', true, BLOCO * 30], ['d2', 'a', false, BLOCO * 1500]]
  const p = new Planta()
  p.construir(obras)
  const antes = retrato(p)
  assert.equal(p.construir(obras), 0)
  const mais = [...obras, ['d3', 'c', false, BLOCO * 2000]]
  assert.equal(p.construir(mais), 2000)
  assert.deepEqual(retrato(p).slice(0, antes.length), antes)
  const novo = new Planta()
  novo.construir(mais)
  assert.deepEqual(retrato(novo), retrato(p))
})

test('sabe quando uma conversa mudou de nome, para não contar os tokens duas vezes', () => {
  const p = new Planta(), antes = [['d1', 'a', false, BLOCO * 5], ['d1', 'Sem título', true, BLOCO * 8.5]]
  p.construir(antes)
  assert.ok(p.serve(antes))
  assert.ok(p.serve([...antes, ['d2', 'a', false, BLOCO * 3]]))
  assert.ok(!p.serve([['d1', 'a', false, BLOCO * 5], ['d1', 'PCBs', true, BLOCO * 8.5]]))          // ganhou título
  assert.ok(!p.serve([['d1', 'a', false, BLOCO * 13.5]]))                                          // passou para um projeto
})

test('os lotes não se sobrepõem e deixam livre o cofre e as centrais', () => {
  const p = new Planta()
  p.construir(Array.from({ length: 40 }, (_, i) => ['d', `p${i}`, i % 2 > 0, BLOCO * (i * 37 % 900 + 1)]))
  const lotes = [...p.donos.values()].flatMap(d => d.lotes)
  assert.equal(lotes.length, p.lotes.size)
  for (const k in ESPECIAIS) assert.ok(!p.lotes.has(k))
})

test('nenhum bloco fica no ar nem fora do lote', () => {
  for (let s = 0; s < 200; s++) {
    const postos = new Set()
    for (const [x, y, z] of forma(s, s % 2 > 0)) {
      assert.ok(x >= 0 && y >= 0 && x < LADO && y < LADO)
      assert.ok(!z || postos.has(`${x},${y},${z - 1}`))
      postos.add(`${x},${y},${z}`)
    }
  }
})
