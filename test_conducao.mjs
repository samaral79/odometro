import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Conducao, FAIXAS } from './conducao.js'

const acaso = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
const DT = 1 / 60

test('o piloto automático nunca bate, a qualquer ritmo', () => {
  let ultrapassagens = 0
  for (let semente = 1; semente <= 24; semente++) {
    const r = acaso(semente), c = new Conducao(acaso(semente * 77))
    let ritmo = 0, antes = c.faixa
    for (let t = 0; t < 60 * 60 * 8; t++) {
      if (t % 600 === 0) ritmo = r() < .15 ? 0 : (r() ** 2) * 100       // muda de repente, de parado a 360 km/h
      const dt = semente % 3 ? DT : .05                                  // e também num PC lento
      assert.equal(c.passo(dt, { ritmo, sessoes: semente % 5 }), false, `semente ${semente}, ${t}`)
      if (c.faixa !== antes) { ultrapassagens++; antes = c.faixa }
    }
    assert.equal(c.batidas, 0)
  }
  assert.ok(ultrapassagens > 200, `só mudou de faixa ${ultrapassagens} vezes`)
})

test('o piloto pega no volante a meio do trânsito sem bater', () => {
  for (let s = 1; s <= 60; s++) {
    const r = acaso(s), c = new Conducao(acaso(s * 31))
    for (let volta = 0; volta < 8; volta++) {
      c.assumir()
      for (let t = 0; t < 60 * 12; t++) c.passo(DT, { ritmo: 45, comandos: { esquerda: r() < .3, direita: r() < .3 }, sessoes: 2 })
      const perto = c.carros.some(o => !o.voa && Math.abs(o.x - c.x) < 3.6 && o.z > -8 && o.z < 70)
      c.largar()
      for (let t = 0; t < 60 * 25; t++) {
        const bateu = c.passo(DT, { ritmo: 20, sessoes: 2 })
        if (!perto) assert.equal(bateu, false, `semente ${s}, volta ${volta}, ${t}`)
      }
    }
  }
})

test('sem tokens, o carro para e o trânsito segue', () => {
  const c = new Conducao(acaso(3))
  for (let t = 0; t < 60 * 30; t++) c.passo(DT, { ritmo: 25 })
  assert.ok(c.v > 5)
  for (let t = 0; t < 60 * 90; t++) c.passo(DT, { ritmo: 0 })
  assert.equal(c.v, 0)
  assert.equal(c.carros.length, 0)
})

test('ao bater, o outro carro sai a voar, e a conta recomeça', () => {
  const c = new Conducao(acaso(5))
  c.assumir()
  c.v = 40; c.seguidos = 7; c.recorde = 9
  c.carros = [{ x: c.x, z: 30, v: 15, quer: 15, cor: 0, y: 0 }]
  const alvo = c.carros[0]
  let bateu = false, alto = 0
  for (let t = 0; t < 60 * 4; t++) { bateu = c.passo(DT, { ritmo: 40 }) || bateu; alto = Math.max(alto, alvo.y) }
  assert.ok(bateu && alvo.voa)
  assert.ok(alto > 3, `só subiu ${alto} m`)
  assert.deepEqual([c.batidas, c.recorde], [1, 9])
})

test('virar desvia do carro e conta uma ultrapassagem', () => {
  const c = new Conducao(acaso(6))
  c.assumir()
  c.v = 35; c.novo = 1e9
  c.carros = [{ x: FAIXAS[2], z: 45, v: 15, quer: 15, cor: 0, y: 0 }]
  for (let t = 0; t < 60 * 5; t++) c.passo(DT, { ritmo: 35, comandos: { esquerda: c.x > 0 } })
  assert.deepEqual([c.batidas, c.seguidos, c.recorde], [0, 1, 1])
})

test('há sempre uma faixa livre', () => {
  const c = new Conducao(acaso(9))
  c.assumir()
  c.seguidos = 200
  for (let t = 0; t < 60 * 120; t++) {
    c.v = 45
    c.passo(DT, { ritmo: 45 })
    for (const a of c.carros.filter(a => !a.voa && a.z > 380)) {
      assert.ok(new Set(c.carros.filter(b => !b.voa && Math.abs(b.z - a.z) < 12).map(b => b.x)).size < 3)
    }
  }
})

test('a conduzir, a velocidade é a dos tokens', () => {
  const c = new Conducao(acaso(12))
  c.assumir()
  const andar = (ritmo, segundos) => { for (let t = 0; t < 60 * segundos; t++) { c.carros = []; c.passo(DT, { ritmo }) } }
  for (const ritmo of [28, 8, 50, 0]) { andar(ritmo, 12); assert.equal(c.v, ritmo) }
})
