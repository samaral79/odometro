import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ANDARES, blocosDe, golpes } from './minas.js'

const celulas = Array.from({ length: 121 }, (_, i) => `${i % 11 - 5},${Math.floor(i / 11) - 5}`)
const contar = (andar, dia) => {
  const n = {}
  for (const k of celulas) for (const b of blocosDe(andar, dia, k)) n[b.tipo] = (n[b.tipo] ?? 0) + 1
  return n
}

test('o mesmo sítio dá sempre o mesmo, e o minério muda todos os dias', () => {
  assert.deepEqual(blocosDe(0, 'd1', '2,3'), blocosDe(0, 'd1', '2,3'))
  assert.notDeepEqual(celulas.map(k => blocosDe(0, 'd1', k)), celulas.map(k => blocosDe(0, 'd2', k)))
})

test('cada bloco tem um nome só seu e está dentro do lote', () => {
  for (let a = 0; a < ANDARES.length; a++) for (const k of celulas) {
    const blocos = blocosDe(a, 'd', k)
    assert.equal(new Set(blocos.map(b => b.id)).size, blocos.length)
    for (const b of blocos) assert.ok(b.x > 0 && b.y > 0 && b.x < 7 && b.y < 7 && b.z >= 0 && b.z < 5)
  }
})

test('há sempre muito para apanhar, e mais fundo é mais rico', () => {
  for (const dia of ['2026-12-08', '2026-12-09', '2027-03-01']) {
    const n = [0, 1, 2].map(a => contar(a, dia))
    for (const c of n) assert.ok(c.carvao > 80 && c.ferro > 50 && c.ouro > 25 && c.bau > 2, JSON.stringify(c))
    assert.ok(n[2].ouro > n[0].ouro && n[2].diamante > n[0].diamante)
  }
})

test('uma picareta melhor parte mais depressa', () => {
  assert.ok(golpes('diamante', 2, 1) > golpes('diamante', 2, 5))
  assert.equal(golpes('terra', 0, 5), 1)
})
