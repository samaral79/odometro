import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as ec from './economia.js'

const B = 20_000, GENTE = B / 4, T = 1e9, MIN = 6e4
const inicio = { blocos: B, total: T, agora: 0 }
const forte = () => { const e = ec.nova(inicio); e.luz.graus = [3, 3, 3]; e.agua.graus = [3, 3, 3]; return e }
const correr = (e, minutos, { porMinuto = 0, hora = 21, passo = 1 / 60 } = {}) => {
  for (let m = 0; m < minutos; m += passo) ec.avancar(e, { agora: e.quando + passo * MIN, total: e.total + porMinuto * passo, blocos: B, horaDe: () => hora })
}

test('com máquinas boas e em automático, a qualquer hora, há luz e água para todos', () => {
  for (let hora = 0; hora < 24; hora++) {
    const e = forte()
    correr(e, 3, { hora })
    assert.ok(e.feliz > .95, `${hora} h: ${e.feliz}`)
    assert.deepEqual(ec.queixas(e), [])
  }
})

test('no nível 1 chega de dia, mas falta nas horas de ponta até se melhorar', () => {
  const e = ec.nova(inicio)
  assert.deepEqual([e.luz.graus, e.agua.graus], [[1, 1, 1], [1, 1, 1]])
  correr(e, 3, { hora: 14 })
  assert.ok(e.feliz > .95)
  correr(e, 3, { hora: 21 })
  assert.equal(ec.queixas(e)[0], 'luz')
  while (ec.maximo(e, 'luz') < GENTE) { e.cofre = 1e9; assert.ok(ec.melhorar(e, 'luz', e.luz.graus.indexOf(Math.min(...e.luz.graus)))) }
  while (ec.maximo(e, 'agua') < GENTE) { e.cofre = 1e9; assert.ok(ec.melhorar(e, 'agua', 0)) }
  correr(e, 3, { hora: 21 })
  assert.ok(e.feliz > .95)
})

test('se a cidade cresce, precisa de mais', () => {
  const e = forte()
  for (const tipo of ['luz', 'agua']) {
    assert.equal(ec.procura(tipo, 21, 2 * B), 2 * ec.procura(tipo, 21, B))
    assert.equal(ec.chegaPara(e, tipo, B, 400), (ec.maximo(e, tipo) - GENTE) / 100)
    assert.equal(ec.chegaPara(e, tipo, 2 * B, 400), 0)
  }
})

test('o jogo não mexe nos tokens a sério', () => {
  const e = forte()
  ec.partir(e, 'd1', 0, 'x', 'diamante'); ec.esmagar(e, 0); ec.cunhar(e); ec.apanharPresente(e); ec.arrefecerArmario(e); ec.melhorar(e, 'luz', 0); ec.aumentarCofre(e)
  assert.equal(e.total, T)
})

test('com o gasto normal do Claude, o cofre aguenta o dia', () => {
  const e = ec.nova(inicio)
  for (let h = 0; h < 24; h++) correr(e, 60, { hora: h, porMinuto: 110e3, passo: 1 })
  assert.ok(e.cofre > 40e6)
})

test('desligar a luz ou a água chateia as pessoas, e voltar a ligar resolve', () => {
  for (const tipo of ['luz', 'agua']) {
    const e = forte()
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
  assert.ok(ec.aumentarCofre(e))
  assert.equal(ec.cabem(e), 3 * ec.CABE)
  e.cofre = 1
  assert.equal(ec.melhorar(e, 'luz', 0), false)
  assert.equal(e.cofre, 1)
})

test('cada nível dá mais força e custa mais', () => {
  const e = ec.nova(inicio)
  for (let i = 0; i < 12; i++) {
    const antes = [ec.forca(e, 'agua', 1), ec.precoNivel(e, 'agua', 1), ec.forca(e, 'agua', 0)]
    e.cofre = 1e9
    assert.ok(ec.melhorar(e, 'agua', 1))
    assert.equal(e.cofre, 1e9 - antes[1])
    assert.ok(ec.forca(e, 'agua', 1) > antes[0] && ec.precoNivel(e, 'agua', 1) > antes[1])
    assert.equal(ec.forca(e, 'agua', 0), antes[2])
  }
})

test('a sala aumenta e passa a haver lugar para mais máquinas', () => {
  const e = ec.nova(inicio)
  e.cofre = 1e12
  assert.equal(ec.comprarMaquina(e, 'luz'), false)        // a sala está cheia
  for (let fila = 2; fila <= ec.SALA_MAXIMA; fila++) {
    assert.ok(ec.aumentarSala(e, 'luz'))
    for (let i = 0; i < ec.FILA; i++) { const antes = ec.maximo(e, 'luz'); assert.ok(ec.comprarMaquina(e, 'luz')); assert.ok(ec.maximo(e, 'luz') > antes) }
    assert.equal(ec.comprarMaquina(e, 'luz'), false)
  }
  assert.equal(ec.aumentarSala(e, 'luz'), false)
  assert.equal(e.luz.graus.length, 12)
  assert.equal(e.luz.ligadas.length, 12)
  assert.equal(e.agua.graus.length, 3)
  e.cofre = 0
  assert.equal(ec.aumentarSala(e, 'agua'), false)
  assert.equal(ec.carregar(structuredClone(e), inicio).luz.graus.length, 12)
})

test('as casas novas enchem-se de gente, que paga impostos e precisa de luz', () => {
  const e = forte()
  e.luz.graus = e.agua.graus = [6, 6, 6]
  e.cofre = 1e9
  for (let i = 0; i < 10; i++) assert.ok(ec.construirCasa(e))
  assert.equal(ec.lugares(e, B), GENTE + 10 * ec.POR_CASA)
  assert.equal(e.moradores, GENTE)
  correr(e, 90, { hora: 14, passo: .5 })
  assert.ok(e.moradores > GENTE + 1400, `${e.moradores}`)
  assert.ok(ec.procura('luz', 14, e.moradores) > ec.procura('luz', 14, GENTE))
})

test('numa cidade má as pessoas vão-se embora, e voltam quando melhora', () => {
  const e = forte()
  e.agua.auto = false
  e.agua.ligadas = [false, false, false]
  correr(e, 60, { passo: .5, porMinuto: 2e5 })
  const ficaram = e.moradores
  assert.ok(ficaram < GENTE * .6, `${ficaram}`)
  e.agua.auto = true
  correr(e, 60, { passo: .5, porMinuto: 2e5 })
  assert.ok(e.moradores > GENTE * .97)
})

test('com impostos normais e bom serviço, a cidade não dá prejuízo de dia', () => {
  const e = forte()
  correr(e, 3, { hora: 14 })
  assert.ok(e.saldo > 0, `${e.saldo}`)
})

test('as cidades guardadas por versões antigas são convertidas', () => {
  const { casas, moradores, ...resto } = ec.nova(inicio)
  const v1 = { ...resto, v: 1, cofre: 10e6, luz: { ligadas: Array(7).fill(true), melhorias: 0, auto: false, nivel: 1 }, agua: { ligadas: Array(5).fill(true), melhorias: 0, auto: true, nivel: 1 } }
  const a = ec.carregar(structuredClone(v1), inicio)
  assert.equal(a.cofre, 10e6 + 40e6)                      // tinha comprado uma turbina
  assert.deepEqual([a.v, a.luz.graus, a.moradores], [5, [1, 1, 1], GENTE])
  const v2 = { ...resto, v: 2, cofre: 5e6, luz: { base: 4000, ligadas: [true, true, false], graus: [2, 5, 1], auto: true, nivel: 1 }, agua: { base: 4000, ligadas: [true, true, true], graus: [1, 1, 1], auto: true, nivel: 1 } }
  const b = ec.carregar(structuredClone(v2), inicio)
  assert.deepEqual([b.v, b.cofre, b.luz.graus, b.luz.base, b.luz.sala, b.casas], [5, 5e6, [2, 5, 1], 1000, 1, 0])
  const v3 = { ...ec.nova(inicio), v: 3, casas: 7, moradores: 5500, minas: { dia: 'd', feitas: [1, 2] } }
  const c = ec.carregar(structuredClone(v3), inicio)
  assert.deepEqual([c.v, c.casas, c.moradores, c.minas], [5, 7, 5500, ec.nova(inicio).minas])
  const { fabrica, ...semFabrica } = ec.nova(inicio), m = { dia: 'd', partidos: { 1: ['0,0:111'] }, picareta: 3, mineiros: 4, andares: 2 }
  const d = ec.carregar(structuredClone({ ...semFabrica, v: 4, casas: 7, minas: m }), inicio)
  assert.deepEqual([d.v, d.casas, d.minas, d.fabrica], [5, 7, m, { nivel: 1, cunhados: 0 }])
  for (const e of [a, b, c, d]) assert.equal(ec.carregar(e, inicio), e)
})

test('o esgoto entope sem equipa, e limpa-se à mão', () => {
  const e = forte()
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

test('cada bloco só rende uma vez por dia, e só nos andares abertos', () => {
  const e = ec.nova(inicio), antes = e.cofre = 1e6
  assert.equal(ec.partir(e, 'd1', 0, '0,0:111', 'ouro'), ec.valor(e, 'ouro'))
  assert.equal(e.cofre, antes + ec.valor(e, 'ouro'))
  assert.equal(ec.partir(e, 'd1', 0, '0,0:111', 'ouro'), 0)
  assert.equal(ec.partir(e, 'd1', 1, '0,0:111', 'ouro'), 0)        // as grutas estão fechadas
  assert.ok(ec.partir(e, 'd2', 0, '0,0:111', 'ouro') > 0)
  assert.deepEqual(ec.partidos(e, 'd2', 0), ['0,0:111'])
})

test('mineiros, picareta e andares compram-se até ao limite', () => {
  const e = forte()
  correr(e, 3, { hora: 14 })
  const sem = e.saldo
  for (const [comprar, vezes] of [[ec.contratar, ec.MINEIROS], [ec.melhorarPicareta, ec.PICARETAS - 1], [ec.escavar, 2]]) {
    for (let i = 0; i < vezes; i++) { e.cofre = 1e12; assert.ok(comprar(e)) }
    assert.equal(comprar(e), false)
    e.cofre = 0
    assert.equal(comprar(e), false)
  }
  e.cofre = 4e7
  correr(e, 3, { hora: 14 })
  assert.ok(Math.abs(e.saldo - sem - ec.rendeMina(e)) < 2000, `${e.saldo} ${sem}`)
  assert.equal(ec.carregar(structuredClone(e), inicio).minas.mineiros, ec.MINEIROS)
})

test('a fábrica cunha mais por cada token do Claude, e mais ainda com melhorias', () => {
  const ganha = nivel => {
    const e = forte()
    e.fabrica.nivel = nivel
    const antes = e.cofre
    ec.avancar(e, { agora: 1000, total: T + 1e6, blocos: B, horaDe: () => 14 })
    return [e.cofre - antes, e.fabrica.cunhados]
  }
  const [um, cunhou] = ganha(1), [dez] = ganha(10)
  assert.equal(cunhou, 50_000)
  assert.ok(Math.abs(um - 1.05e6) < 3000 && Math.abs(dez - 1.5e6) < 3000, `${um} ${dez}`)
})

test('a prensa trabalha à mão, mas só com luz, e a fábrica tem um nível máximo', () => {
  const e = forte()
  e.cofre = 0
  assert.equal(ec.cunhar(e), ec.valorCunho(e))
  assert.equal(e.cofre, ec.valorCunho(e))
  e.luz.nivel = 0
  assert.equal(ec.cunhar(e), 0)
  assert.equal(ec.melhorarFabrica(e), false)
  for (let i = 1; i < ec.PRENSAS; i++) { e.cofre = 1e12; assert.ok(ec.melhorarFabrica(e)) }
  assert.equal(ec.melhorarFabrica(e), false)
})

test('o token que o Clawd atira vai para o cofre', () => {
  const e = ec.nova(inicio), antes = e.cofre
  assert.equal(ec.apanharPresente(e), ec.valorPresente(e))
  assert.equal(e.cofre, antes + ec.valorPresente(e))
  assert.equal(ec.arrefecerArmario(e), 2 * ec.valorPresente(e))
})

test('o token esquecido de cada armário só se apanha uma vez por dia', () => {
  const e = ec.nova(inicio), antes = e.cofre
  assert.ok(ec.esquecidoPorAchar(e, 'd1', 3))
  assert.equal(ec.acharEsquecido(e, 'd1', 3), ec.valorEsquecido(e))
  assert.equal(ec.acharEsquecido(e, 'd1', 3), 0)
  assert.equal(e.cofre, antes + ec.valorEsquecido(e))
  assert.ok(ec.esquecidoPorAchar(e, 'd1', 4) && ec.esquecidoPorAchar(e, 'd2', 3))
  const { esquecidos, ...sem } = ec.nova(inicio)
  assert.deepEqual(ec.carregar(structuredClone(sem), inicio).esquecidos, { dia: '', vistos: [] })        // jogos guardados antes disto
})

test('se o relógio andar para trás, a economia não fica parada', () => {
  const e = ec.nova(inicio)
  e.quando = 10 * MIN                                     // gravado com o relógio adiantado
  ec.avancar(e, { agora: MIN, total: T, blocos: B, horaDe: () => 14 })
  const antes = e.cofre
  ec.avancar(e, { agora: 6 * MIN, total: T + 5e6, blocos: B, horaDe: () => 14 })
  assert.ok(e.cofre > antes)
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
