import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACES, Monte, mat } from './motor.js'

const perto = (a, b, folga = 1e-4) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < folga, `${v} devia ser ${b[i]}`))

// A câmara de sempre: vista do canto de x e y, 30° acima do chão, a olhar para (10, 5, 2).
const camara = () => {
  const t = Math.PI / 4, f = Math.PI / 6, alvo = [10, 5, 2]
  const tras = [Math.cos(f) * Math.cos(t), Math.cos(f) * Math.sin(t), Math.sin(f)], direita = [Math.sin(t), -Math.cos(t), 0]
  const cima = [-Math.sin(f) * Math.cos(t), -Math.sin(f) * Math.sin(t), Math.cos(f)], olho = alvo.map((a, k) => a + tras[k] * 50)
  return { alvo, vp: mat.mult(mat.perspetiva(.6, 1.5, 1, 500), mat.vista(direita, cima, tras, olho)) }
}

test('a inversa desfaz a câmara', () => {
  const { vp } = camara(), i = mat.mult(mat.inversa(vp), vp)
  perto([...i], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
})

test('o sítio para onde se olha fica no meio do ecrã, e o x vai para a direita como na vista antiga', () => {
  const { vp, alvo } = camara()
  perto(mat.aplicar(vp, ...alvo).slice(0, 2), [0, 0])
  assert.ok(mat.aplicar(vp, alvo[0] + 1, alvo[1], alvo[2])[0] > 0)        // mais x, mais à direita
  assert.ok(mat.aplicar(vp, alvo[0], alvo[1] + 1, alvo[2])[0] < 0)        // mais y, mais à esquerda
  assert.ok(mat.aplicar(vp, alvo[0], alvo[1], alvo[2] + 1)[1] > 0)        // mais alto, mais acima
})

test('um cubo tem seis faces fechadas, com a normal virada para fora', () => {
  assert.equal(FACES.length, 6)
  for (const { n, cantos } of FACES) for (const c of cantos) assert.equal(c[n.findIndex(v => v)], n.find(v => v) > 0 ? 1 : 0)
  const m = new Monte()
  m.quadra([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1, 1], 0)
  assert.equal(m.v.length, 4 * 13)
  assert.deepEqual(m.i, [0, 1, 2, 0, 2, 3])
})
