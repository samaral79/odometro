// A economia da cidade. Os tokens são o dinheiro: entram quando o Claude trabalha e quando as pessoas
// pagam impostos, e saem para pagar a luz, a água e o esgoto. Aqui não se desenha nada.
// É um jogo à parte: nada disto gasta tokens a sério nem muda os números da viagem e dos projetos.

export const MAQUINAS = 3                                 // por central, e cada uma sobe de nível
export const CABE = 60e6                                  // tokens em cada depósito
export const PRECO_DEPOSITO = 30e6
export const LIMPEZA = 150e3                              // o que a equipa leva por cada entupimento
export const ACHADO = 100e3                               // o que se encontra ao limpar um à mão
export const MINERIO = 500e3
export const MINERIOS = 14                                // por dia
export const CENTRAIS = {
  luz: { custo: 2.5, preco: 2000 },                       // tokens por bloco e minuto; preço por cada bloco que a máquina serve
  agua: { custo: 1.5, preco: 1500 },
}
export const IMPOSTOS = [{ paga: 0, humor: .05 }, { paga: 8, humor: 0 }, { paga: 16, humor: -.25 }]
const TOLERA = 2, MAX_ENTUPIDOS = 12, CADA = 6            // um entupimento novo a cada 6 minutos

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const pessoas = blocos => Math.round(blocos / 4)

/** Quantos blocos precisam de serviço a esta hora. A luz aperta à noite, a água de manhã e ao jantar. */
export function procura(tipo, hora, blocos) {
  const perto = (h, largura) => { const d = Math.abs(hora - h); return Math.max(0, 1 - Math.min(d, 24 - d) / largura) }
  const pico = tipo === 'luz' ? Math.min(1, perto(22, 6) * 1.8) : Math.max(perto(8, 3), perto(20, 3))
  return blocos * (.55 + .45 * pico)
}

/** Quantos blocos serve a máquina `i`. Cada nível junta metade da força inicial. */
export const forca = (e, tipo, i) => e[tipo].base * (1 + .5 * (e[tipo].graus[i] - 1))
export const ligadas = (e, tipo) => e[tipo].ligadas.filter(Boolean).length
export const capacidade = (e, tipo) => e[tipo].ligadas.reduce((s, l, i) => s + (l ? forca(e, tipo, i) : 0), 0)
export const maximo = (e, tipo) => e[tipo].graus.reduce((s, _, i) => s + forca(e, tipo, i), 0)
export const despesa = (e, tipo) => capacidade(e, tipo) * CENTRAIS[tipo].custo
export const cabem = e => e.depositos * CABE

/** As três máquinas começam no nível 1 e chegam para o dia, mas não para as horas de ponta. */
const central = blocos => ({ base: Math.max(200, blocos * .2), ligadas: Array(MAQUINAS).fill(true), graus: Array(MAQUINAS).fill(1), auto: true, nivel: 1 })

export function nova({ blocos, total, agora }) {
  return {
    v: 2, cofre: limitar(blocos * 2000, 1e6, 40e6), depositos: 2, impostos: 1, feliz: 1, saldo: 0, total, quando: agora,
    luz: central(blocos), agua: central(blocos),
    esgoto: { auto: true, entupidos: [], conta: 0, relogio: 0, nivel: 1 },
    minas: { dia: '', feitas: [] },
  }
}

/** Na versão 1 compravam-se máquinas todas iguais. Passam a três, e o que se gastou a mais volta ao cofre. */
function converter(g, blocos) {
  for (const [tipo, servia, custou] of [['luz', 4000, 40e6], ['agua', 5000, 30e6]]) {
    const tinha = Math.min(8, Math.max(2, Math.ceil(blocos / servia) + 1))
    g.cofre += Math.max(0, g[tipo].ligadas.length - tinha) * custou
    for (let m = 0; m < g[tipo].melhorias; m++) g.cofre += custou * (2 + m)
    g[tipo] = central(blocos)
  }
  while (g.cofre > cabem(g)) g.depositos++
  g.v = 2
  return g
}

/** O que estava guardado no browser, se ainda fizer sentido. Senão, uma economia nova. */
export function carregar(g, inicio) {
  const numeros = g && [g.cofre, g.depositos, g.feliz, g.total, g.quando, g.luz?.nivel, g.agua?.nivel, g.esgoto?.nivel, g.esgoto?.conta, g.esgoto?.relogio]
  const boa = g && numeros.every(Number.isFinite) && IMPOSTOS[g.impostos] && Array.isArray(g.luz.ligadas)
    && Array.isArray(g.agua.ligadas) && Array.isArray(g.esgoto.entupidos) && Array.isArray(g.minas?.feitas)
  if (boa && g.v === 1 && g.luz.melhorias >= 0 && g.agua.melhorias >= 0) return converter(g, inicio.blocos)
  const maquinas = c => c.base > 0 && c.ligadas.length === MAQUINAS && c.graus?.length === MAQUINAS && c.graus.every(n => n >= 1)
  return boa && g.v === 2 && maquinas(g.luz) && maquinas(g.agua) ? g : nova(inicio)
}

function passo(e, min, { blocos, hora, entrada }) {
  e.cofre += entrada
  const precisa = {}
  let gastos = blocos * .5                                // as bombas do esgoto
  for (const tipo of ['luz', 'agua']) {
    precisa[tipo] = procura(tipo, hora, blocos)
    if (e[tipo].auto) {
      let ha = 0
      e[tipo].ligadas = e[tipo].graus.map((_, i) => { const liga = ha < precisa[tipo]; ha += forca(e, tipo, i); return liga })
    }
    gastos += despesa(e, tipo)
  }
  const receita = pessoas(blocos) * IMPOSTOS[e.impostos].paga * e.feliz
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
}

/** Leva a economia até agora, mesmo que a página tenha estado fechada. `total` são os tokens de sempre. */
export function avancar(e, { agora, total, blocos, horaDe = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60 } }) {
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

/** Dias até a central não chegar para as horas de ponta, se a cidade continuar a crescer assim. */
export const chegaPara = (e, tipo, blocos, porDia) => maximo(e, tipo) < blocos ? 0 : porDia > 0 ? (maximo(e, tipo) - blocos) / porDia : Infinity

const receber = (e, n) => { e.cofre = Math.min(cabem(e), e.cofre + n) }

export function limpar(e, id) {
  const i = e.esgoto.entupidos.indexOf(id)
  if (i < 0) return false
  e.esgoto.entupidos.splice(i, 1)
  receber(e, ACHADO)
  return true
}

export function porMinar(e, dia) {
  if (e.minas.dia !== dia) e.minas = { dia, feitas: [] }
  return Array.from({ length: MINERIOS }, (_, i) => i).filter(i => !e.minas.feitas.includes(i))
}

export function minar(e, dia, i) {
  if (!porMinar(e, dia).includes(i)) return false
  e.minas.feitas.push(i)
  receber(e, MINERIO)
  return true
}
