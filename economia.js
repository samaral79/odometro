// A economia da cidade. Os tokens são o dinheiro: entram quando o Claude trabalha e quando as pessoas
// pagam impostos, e saem para pagar a luz, a água e o esgoto. Aqui não se desenha nada.
// É um jogo à parte: nada disto gasta tokens a sério nem muda os números da viagem e dos projetos.

import { ANDARES, tipo as tipoDe } from './minas.js'

export const VERSAO = 5                                   // do que fica guardado; sobe quando o formato muda
export const FILA = 3                                     // máquinas em cada fila da sala; começa-se com uma fila
export const SALA_MAXIMA = 4                              // filas
export const POR_CASA = 150                               // pessoas que cabem em cada casa nova
export const CABE = 60e6                                  // tokens em cada depósito
export const PRECO_DEPOSITO = 30e6
export const LIMPEZA = 150e3                              // o que a equipa leva por cada entupimento
export const ACHADO = 100e3                               // o que se encontra ao limpar um à mão
export const MINEIROS = 10
export const PRENSAS = 10                                 // níveis da fábrica de tokens
export const BONUS = .05                                  // por nível, sobre os tokens que o Claude gasta
export const PICARETAS = 5                                // madeira, pedra, ferro, ouro e diamante
export const CENTRAIS = {
  luz: { custo: 10, preco: 8000 },                        // tokens por pessoa e minuto; preço por cada pessoa que a máquina serve
  agua: { custo: 6, preco: 6000 },
}
export const IMPOSTOS = [{ paga: 0, humor: .05 }, { paga: 16, humor: 0 }, { paga: 28, humor: -.25 }]
const FUNDO = [1, 2, 3]                                   // quanto rende um mineiro em cada andar
const TOLERA = 2, MAX_ENTUPIDOS = 12, CADA = 6            // um entupimento novo a cada 6 minutos

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Quantas pessoas cabem: uma por cada 4 blocos, mais as casas que se constroem no jogo. */
export const lugares = (e, blocos) => Math.round(blocos / 4) + e.casas * POR_CASA

/** Quantas pessoas precisam de serviço a esta hora. A luz aperta à noite, a água de manhã e ao jantar. */
export function procura(tipo, hora, pessoas) {
  const perto = (h, largura) => { const d = Math.abs(hora - h); return Math.max(0, 1 - Math.min(d, 24 - d) / largura) }
  const pico = tipo === 'luz' ? Math.min(1, perto(22, 6) * 1.8) : Math.max(perto(8, 3), perto(20, 3))
  return pessoas * (.55 + .45 * pico)
}

/** Quantas pessoas serve a máquina `i`. Cada nível junta metade da força inicial. */
export const forca = (e, tipo, i) => e[tipo].base * (1 + .5 * (e[tipo].graus[i] - 1))
export const ligadas = (e, tipo) => e[tipo].ligadas.filter(Boolean).length
export const capacidade = (e, tipo) => e[tipo].ligadas.reduce((s, l, i) => s + (l ? forca(e, tipo, i) : 0), 0)
export const maximo = (e, tipo) => e[tipo].graus.reduce((s, _, i) => s + forca(e, tipo, i), 0)
export const despesa = (e, tipo) => capacidade(e, tipo) * CENTRAIS[tipo].custo
export const cabem = e => e.depositos * CABE

/** As três primeiras máquinas começam no nível 1 e chegam para o dia, mas não para as horas de ponta. */
const central = blocos => ({ base: Math.max(50, blocos * .05), sala: 1, ligadas: Array(FILA).fill(true), graus: Array(FILA).fill(1), auto: true, nivel: 1 })

const minas = () => ({ dia: '', partidos: {}, picareta: 1, mineiros: 0, andares: 1 })

export function nova({ blocos, total, agora }) {
  return {
    v: VERSAO, cofre: limitar(blocos * 2000, 1e6, 40e6), depositos: 2, impostos: 1, feliz: 1, saldo: 0, total, quando: agora,
    casas: 0, moradores: Math.round(blocos / 4),
    luz: central(blocos), agua: central(blocos),
    esgoto: { auto: true, entupidos: [], conta: 0, relogio: 0, nivel: 1 },
    minas: minas(), fabrica: { nivel: 1, cunhados: 0 }, esquecidos: { dia: '', vistos: [] },
  }
}

/** Traz para a versão de agora uma cidade guardada por uma versão antiga. */
function converter(g, blocos) {
  if (g.v === 1) {                                        // compravam-se máquinas iguais: o que se gastou volta ao cofre
    for (const [tipo, servia, custou] of [['luz', 4000, 40e6], ['agua', 5000, 30e6]]) {
      const tinha = Math.min(8, Math.max(2, Math.ceil(blocos / servia) + 1))
      g.cofre += Math.max(0, g[tipo].ligadas.length - tinha) * custou
      for (let m = 0; m < g[tipo].melhorias; m++) g.cofre += custou * (2 + m)
      g[tipo] = central(blocos)
    }
    while (g.cofre > cabem(g)) g.depositos++
  } else if (g.v === 2) for (const tipo of ['luz', 'agua']) { g[tipo].base /= 4; g[tipo].sala = 1 }      // contava-se por blocos
  if (g.v < 3) Object.assign(g, { casas: 0, moradores: Math.round(blocos / 4) })
  if (g.v < 4) g.minas = minas()                          // só havia 14 minérios por dia
  return Object.assign(g, { v: VERSAO, fabrica: { nivel: 1, cunhados: 0 } })
}

/** O que estava guardado no browser, se ainda fizer sentido. Senão, uma economia nova. */
export function carregar(g, inicio) {
  const numeros = g && [g.cofre, g.depositos, g.feliz, g.total, g.quando, g.luz?.nivel, g.agua?.nivel, g.esgoto?.nivel, g.esgoto?.conta, g.esgoto?.relogio]
  if (!g || !numeros.every(Number.isFinite) || !IMPOSTOS[g.impostos] || !Array.isArray(g.luz.ligadas) || !Array.isArray(g.agua.ligadas)
    || !Array.isArray(g.esgoto.entupidos) || !g.minas) return nova(inicio)
  const maquinas = c => c.base > 0 && Array.isArray(c.graus) && c.ligadas.length === c.graus.length && c.graus.length >= FILA && c.graus.every(n => n >= 1)
  const velha = g.v === 1 ? g.luz.melhorias >= 0 && g.agua.melhorias >= 0 : g.v === 2 && maquinas(g.luz) && maquinas(g.agua)
  if (velha) return converter(g, inicio.blocos)
  const salas = [g.luz, g.agua].every(c => maquinas(c) && c.sala >= 1 && c.sala <= SALA_MAXIMA && c.graus.length <= c.sala * FILA)
  if (!salas || !(g.casas >= 0) || !(g.moradores >= 0)) return nova(inicio)
  if (g.v === 3) return converter(g, inicio.blocos)
  const m = g.minas
  if (!m.partidos || !(m.picareta >= 1) || !(m.mineiros >= 0) || !(m.andares >= 1 && m.andares <= ANDARES.length)) return nova(inicio)
  if (g.v === 4) return converter(g, inicio.blocos)
  if (g.v !== VERSAO || !(g.fabrica?.nivel >= 1) || !(g.fabrica.cunhados >= 0)) return nova(inicio)
  if (!Array.isArray(g.esquecidos?.vistos)) g.esquecidos = { dia: '', vistos: [] }      // apareceram depois da versão 5
  return g
}

/** A fábrica cunha uma parte a mais por cada token que o Claude gasta. Sem luz, as prensas param. */
export const bonusFabrica = e => BONUS * e.fabrica.nivel * e.luz.nivel

/** Tokens por minuto que os mineiros trazem. Trabalham sempre no andar mais fundo. */
export const rendeMina = e => e.minas.mineiros * e.luz.base * FUNDO[e.minas.andares - 1]

function passo(e, min, { blocos, hora, entrada }) {
  const cunhados = entrada * bonusFabrica(e)
  e.fabrica.cunhados += cunhados
  e.cofre += entrada + cunhados
  const precisa = {}
  const cabe = lugares(e, blocos)
  let gastos = e.moradores * 2                            // as bombas do esgoto
  for (const tipo of ['luz', 'agua']) {
    precisa[tipo] = procura(tipo, hora, e.moradores)
    if (e[tipo].auto) {
      let ha = 0
      e[tipo].ligadas = e[tipo].graus.map((_, i) => { const liga = ha < precisa[tipo]; ha += forca(e, tipo, i); return liga })
    }
    gastos += despesa(e, tipo)
  }
  const receita = e.moradores * IMPOSTOS[e.impostos].paga * e.feliz + rendeMina(e)
  // Sem dinheiro para tudo, os serviços ficam a meio gás.
  const paga = gastos ? limitar((e.cofre + receita * min) / (gastos * min)) : 1
  e.saldo = receita - gastos * paga
  e.cofre = limitar(e.cofre + e.saldo * min, 0, cabem(e))

  const s = e.esgoto
  for (s.relogio += min; s.relogio >= CADA; s.relogio -= CADA) if (s.entupidos.length < MAX_ENTUPIDOS) s.entupidos.push(++s.conta)
  while (s.auto && s.entupidos.length > TOLERA && e.cofre >= LIMPEZA) { s.entupidos.shift(); e.cofre -= LIMPEZA }

  const ir = (de, para, demora) => de + (para - de) * (1 - Math.exp(-min / demora))
  for (const tipo of ['luz', 'agua']) e[tipo].nivel = ir(e[tipo].nivel, paga * limitar(capacidade(e, tipo) / Math.max(1, precisa[tipo])), .05)
  s.nivel = ir(s.nivel, (.5 + .5 * paga) * (1 - Math.max(0, s.entupidos.length - TOLERA) / (MAX_ENTUPIDOS - TOLERA)), .05)
  const n = [e.luz.nivel, e.agua.nivel, s.nivel]
  const humor = .4 * n[0] + .35 * n[1] + .25 * n[2] - .35 * (1 - Math.min(...n)) + IMPOSTOS[e.impostos].humor
  e.feliz = ir(e.feliz, limitar(humor), .3)
  // Se a cidade for boa, enche. Se for má, as pessoas vão-se embora aos poucos.
  const querem = cabe * limitar(e.feliz / .8, .2)
  e.moradores = ir(e.moradores, querem, querem > e.moradores ? 12 : 40)
}

/** Leva a economia até agora, mesmo que a página tenha estado fechada. `total` são os tokens de sempre. */
export function avancar(e, { agora, total, blocos, horaDe = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60 } }) {
  if (agora < e.quando) e.quando = agora                  // o relógio andou para trás: conta-se a partir de agora
  const min = limitar((agora - e.quando) / 6e4, 0, 2880)
  if (!min) return
  const vezes = Math.ceil(min / 5), entrada = Math.max(0, total - e.total) / vezes
  for (let i = 1; i <= vezes; i++) passo(e, min / vezes, { blocos, hora: horaDe(agora - (vezes - i) * min / vezes * 6e4), entrada })
  e.quando = agora
  e.total = total
}

/** Porque é que as pessoas estão chateadas, do pior para o menos mau. */
export function queixas(e) {
  return [['luz', e.luz.nivel], ['agua', e.agua.nivel], ['esgoto', e.esgoto.nivel], ['impostos', 1 + IMPOSTOS[e.impostos].humor]]
    .filter(([, n]) => n < .93).sort((a, b) => a[1] - b[1]).map(([q]) => q)
}

// ---------------------------------------------------------------- o que se pode fazer

export function alternar(e, tipo, i) {
  if (!(i in e[tipo].ligadas)) return
  e[tipo].auto = false
  e[tipo].ligadas[i] = !e[tipo].ligadas[i]
}

export const precoCofre = e => PRECO_DEPOSITO * (1 + .25 * (e.depositos - 2))
export const precoNivel = (e, tipo, i) => e[tipo].base * CENTRAIS[tipo].preco * 1.25 ** (e[tipo].graus[i] - 1)

function pagar(e, quanto) {
  if (e.cofre < quanto) return false
  e.cofre -= quanto
  return true
}
export const aumentarCofre = e => pagar(e, precoCofre(e)) && !!++e.depositos
export const melhorar = (e, tipo, i) => pagar(e, precoNivel(e, tipo, i)) && !!++e[tipo].graus[i]

// Na central: mais espaço, e depois mais máquinas para o encher.
export const precoSala = (e, tipo) => e[tipo].base * CENTRAIS[tipo].preco * 2 * 2 ** (e[tipo].sala - 1)
export const precoMaquina = (e, tipo) => e[tipo].base * CENTRAIS[tipo].preco * 1.15 ** (e[tipo].graus.length - FILA)
export const haLugar = (e, tipo) => e[tipo].graus.length < e[tipo].sala * FILA
export const aumentarSala = (e, tipo) => e[tipo].sala < SALA_MAXIMA && pagar(e, precoSala(e, tipo)) && !!++e[tipo].sala
export function comprarMaquina(e, tipo) {
  if (!haLugar(e, tipo) || !pagar(e, precoMaquina(e, tipo))) return false
  e[tipo].graus.push(1)
  e[tipo].ligadas.push(true)
  return true
}

export const precoCasa = e => e.luz.base * 5000 * 1.05 ** e.casas
export const construirCasa = e => pagar(e, precoCasa(e)) && !!++e.casas

/** Dias até a central não chegar para as horas de ponta, com a cidade cheia e a crescer assim. */
export function chegaPara(e, tipo, blocos, blocosPorDia) {
  const sobra = maximo(e, tipo) - lugares(e, blocos)
  return sobra < 0 ? 0 : blocosPorDia > 0 ? sobra / (blocosPorDia / 4) : Infinity
}

const receber = (e, n) => { e.cofre = Math.min(cabem(e), e.cofre + n) }

export function limpar(e, id) {
  const i = e.esgoto.entupidos.indexOf(id)
  if (i < 0) return false
  e.esgoto.entupidos.splice(i, 1)
  receber(e, ACHADO)
  return true
}

// ---------------------------------------------------------------- a mina

const escala = e => e.luz.base                            // numa cidade maior, tudo vale e custa mais
export const valor = (e, tipo) => Math.round(tipoDe(tipo).vale * escala(e))

/** Os blocos já partidos hoje neste andar. À meia-noite a mina volta a encher. */
export function partidos(e, dia, andar) {
  if (e.minas.dia !== dia) Object.assign(e.minas, { dia, partidos: {} })
  return e.minas.partidos[andar] ??= []
}

/** Parte um bloco e devolve quanto rendeu. `onde` diz a célula e o bloco. */
export function partir(e, dia, andar, onde, tipo) {
  const feitos = partidos(e, dia, andar)
  if (andar >= e.minas.andares || feitos.includes(onde)) return 0
  feitos.push(onde)
  receber(e, valor(e, tipo))
  return valor(e, tipo)
}
export const premioBicho = (e, andar) => Math.round(30 * (andar + 1) * escala(e))
export function esmagar(e, andar) { receber(e, premioBicho(e, andar)); return premioBicho(e, andar) }

export const precoPicareta = e => 3000 * escala(e) * 3 ** (e.minas.picareta - 1)
export const precoMineiro = e => 4000 * escala(e) * 1.4 ** e.minas.mineiros
export const precoAndar = e => 15_000 * escala(e) * 4 ** (e.minas.andares - 1)
export const melhorarPicareta = e => e.minas.picareta < PICARETAS && pagar(e, precoPicareta(e)) && !!++e.minas.picareta
export const contratar = e => e.minas.mineiros < MINEIROS && pagar(e, precoMineiro(e)) && !!++e.minas.mineiros
export const escavar = e => e.minas.andares < ANDARES.length && pagar(e, precoAndar(e)) && !!++e.minas.andares

// ---------------------------------------------------------------- a fábrica de tokens

export const precoFabrica = e => 8000 * escala(e) * 1.6 ** (e.fabrica.nivel - 1)
export const melhorarFabrica = e => e.fabrica.nivel < PRENSAS && pagar(e, precoFabrica(e)) && !!++e.fabrica.nivel
/** Um token que o Clawd atira na sala dos servidores, para quem o apanhar. */
export const valorPresente = e => Math.round(20 * escala(e))
export function apanharPresente(e) { receber(e, valorPresente(e)); return valorPresente(e) }

/** Arrefecer um armário a aquecer na sala dos servidores. */
export const valorArrefecer = e => 2 * valorPresente(e)
export function arrefecerArmario(e) { receber(e, valorArrefecer(e)); return valorArrefecer(e) }

/** Todos os dias há um token esquecido em cada armário de servidores. */
export const valorEsquecido = e => Math.round(15 * escala(e))
export function esquecidoPorAchar(e, dia, i) {
  const s = e.esquecidos ??= { dia: '', vistos: [] }
  if (s.dia !== dia) Object.assign(s, { dia, vistos: [] })
  return !s.vistos.includes(i)
}
export function acharEsquecido(e, dia, i) {
  if (!esquecidoPorAchar(e, dia, i)) return 0
  e.esquecidos.vistos.push(i)
  receber(e, valorEsquecido(e))
  return valorEsquecido(e)
}

export const valorCunho = e => Math.round(3 * e.fabrica.nivel * escala(e))
/** Uma pancada da prensa, à mão. */
export function cunhar(e) {
  if (e.luz.nivel < .05) return 0
  receber(e, valorCunho(e))
  e.fabrica.cunhados += valorCunho(e)
  return valorCunho(e)
}
