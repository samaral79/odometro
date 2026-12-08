import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as ec from './economia.js'

const B = 20_000, T = 1e9, MIN = 6e4
const inicio = { blocos: B, total: T, agora: 0 }
const correr = (e, minutos, { porMinuto = 0, hora = 21, passo = 1 / 60 } = {}) => {
  for (let m = 0; m < minutos; m += passo) ec.avancar(e, { agora: e.quando + passo * MIN, total: e.total + porMinuto * passo, blocos: B, horaDe: () => hora })
}

test('em automático, a qualquer hora, há luz e água para todos', () => {
  for (let hora = 0; hora < 24; hora++) {
    const e = ec.nova(inicio)
    correr(e, 3, { hora })
    assert.ok(e.feliz > .95, `${hora} h: ${e.feliz}`)
    assert.deepEqual(ec.queixas(e), [])
  }
})

test('com o gasto normal do Claude, o cofre aguenta o dia', () => {
  const e = ec.nova(inicio)
  for (let h = 0; h < 24; h++) correr(e, 60, { hora: h, porMinuto: 110e3, passo: 1 })
  assert.ok(e.cofre > 40e6)
})

test('desligar a luz ou a água chateia as pessoas, e voltar a ligar resolve', () => {
  for (const tipo of ['luz', 'agua']) {
    const e = ec.nova(inicio)
    e[tipo].ligadas.forEach((l, i) => { if (l) ec.alternar(e, tipo, i) })
    assert.equal(e[tipo].auto, false)
    correr(e, 2)
    assert.ok(e.feliz < .4, `${tipo}: ${e.feliz}`)
    assert.equal(ec.queixas(e)[0], tipo)
    e[tipo].auto = true
    correr(e, 2)
    assert.ok(e.feliz > .95)
  }
})

test('sem dinheiro para tudo e para', () => {
  const e = ec.nova(inicio)
  e.cofre = 0
  e.impostos = 0
  correr(e, 3)
  assert.ok(e.luz.nivel < .01 && e.agua.nivel < .01 && e.cofre === 0)
  assert.ok(e.feliz < .1)
})

test('o cofre não passa do que cabe, nem fica negativo', () => {
  const e = ec.nova(inicio)
  e.esgoto.auto = false
  correr(e, 60, { porMinuto: 1e8, passo: 1 })
  assert.equal(e.cofre, ec.cabem(e))
  assert.ok(ec.comprar(e, 'deposito'))
  assert.equal(ec.cabem(e), 3 * ec.CABE)
  e.cofre = 1
  assert.equal(ec.comprar(e, 'luz'), false)
  assert.equal(e.cofre, 1)
})

test('comprar dá mais capacidade, primeiro com máquinas e depois com melhorias', () => {
  const e = ec.nova(inicio)
  e.agua.auto = false
  for (let i = 0; i < 10; i++) {
    const antes = e.agua.ligadas.length * ec.forca(e, 'agua')
    e.cofre = 1e9
    assert.ok(ec.comprar(e, 'agua'))
    assert.ok(e.agua.ligadas.length * ec.forca(e, 'agua') > antes)
  }
  assert.equal(e.agua.ligadas.length, ec.MAQUINAS)
})

test('o esgoto entope sem equipa, e limpa-se à mão', () => {
  const e = ec.nova(inicio)
  e.esgoto.auto = false
  correr(e, 120, { porMinuto: 2e5, passo: 1 })
  assert.equal(e.esgoto.entupidos.length, 12)
  assert.equal(ec.queixas(e)[0], 'esgoto')
  const [id] = e.esgoto.entupidos
  assert.ok(ec.limpar(e, id))
  assert.equal(ec.limpar(e, id), false)
  e.esgoto.auto = true
  correr(e, 2, { porMinuto: 2e5 })
  assert.ok(e.esgoto.entupidos.length <= 2 && e.feliz > .95)
})

test('cada minério só se apanha uma vez por dia', () => {
  const e = ec.nova(inicio)
  assert.ok(ec.minar(e, 'd1', 3))
  assert.equal(ec.minar(e, 'd1', 3), false)
  assert.equal(ec.minar(e, 'd1', 99), false)
  assert.equal(ec.porMinar(e, 'd1').length, ec.MINERIOS - 1)
  assert.equal(ec.porMinar(e, 'd2').length, ec.MINERIOS)
})

test('a página fechada dá quase o mesmo que a página aberta', () => {
  const a = ec.nova(inicio), b = ec.nova(inicio)
  correr(a, 300, { porMinuto: 5e4 })
  ec.avancar(b, { agora: 300 * MIN, total: T + 300 * 5e4, blocos: B, horaDe: () => 21 })
  assert.ok(Math.abs(a.cofre - b.cofre) < 2e6, `${a.cofre} ${b.cofre}`)
})

test('o que está guardado e não presta é deitado fora', () => {
  const boa = ec.nova(inicio)
  assert.equal(ec.carregar(boa, inicio), boa)
  for (const ma of [null, 1, {}, { v: 1 }, { ...boa, cofre: null }, { ...boa, impostos: 9 }, { ...boa, luz: {} }]) assert.deepEqual(ec.carregar(ma, inicio), boa)
})
