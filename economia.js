// A economia da cidade. Os tokens são o dinheiro: entram quando o Claude trabalha e quando as pessoas
// pagam impostos, e saem para pagar a luz, a água e o esgoto. Aqui não se desenha nada.
// É tudo a brincar: nada disto gasta tokens a sério.

export const MAQUINAS = 8                                 // por central; depois disso melhoram-se
export const CABE = 60e6                                  // tokens em cada depósito
export const PRECO_DEPOSITO = 30e6
export const LIMPEZA = 150e3                              // o que a equipa leva por cada entupimento
export const ACHADO = 100e3                               // o que se encontra ao limpar um à mão
export const MINERIO = 500e3
export const MINERIOS = 14                                // por dia
export const CENTRAIS = {
  luz: { forca: 4000, custo: 2.5, preco: 40e6 },          // blocos que uma máquina serve, tokens por bloco e minuto
  agua: { forca: 5000, custo: 1.5, preco: 30e6 },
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

export const forca = (e, tipo) => CENTRAIS[tipo].forca * (1 + .25 * e[tipo].melhorias)
export const ligadas = (e, tipo) => e[tipo].ligadas.filter(Boolean).length
export const capacidade = (e, tipo) => ligadas(e, tipo) * forca(e, tipo)
export const despesa = (e, tipo) => capacidade(e, tipo) * CENTRAIS[tipo].custo
export const cabem = e => e.depositos * CABE

export function nova({ blocos, total, agora }) {
  const central = tipo => {
    const c = { ligadas: [], melhorias: 0, auto: true, nivel: 1 }
    const n = Math.ceil(blocos / CENTRAIS[tipo].forca) + 1
    c.ligadas = Array(limitar(n, 2, MAQUINAS)).fill(true)
    if (n > MAQUINAS) c.melhorias = Math.ceil((n / MAQUINAS - 1) / .25)
    return c
  }
  return {
    v: 1, cofre: 40e6, depositos: 2, impostos: 1, feliz: 1, saldo: 0, total, quando: agora,
    luz: central('luz'), agua: central('agua'),
    esgoto: { auto: true, entupidos: [], conta: 0, relogio: 0, nivel: 1 },
    minas: { dia: '', feitas: [] },
  }
}

/** O que estava guardado no browser, se ainda fizer sentido. Senão, uma economia nova. */
export function carregar(g, inicio) {
  const numeros = g && [g.cofre, g.depositos, g.feliz, g.total, g.quando, g.luz?.nivel, g.agua?.nivel, g.luz?.melhorias, g.agua?.melhorias, g.esgoto?.nivel, g.esgoto?.conta, g.esgoto?.relogio]
  const boa = g?.v === 1 && numeros.every(Number.isFinite) && IMPOSTOS[g.impostos] && Array.isArray(g.luz.ligadas)
    && Array.isArray(g.agua.ligadas) && Array.isArray(g.esgoto.entupidos) && Array.isArray(g.minas?.feitas)
  return boa ? g : nova(inicio)
}

function passo(e, min, { blocos, hora, entrada }) {
  e.cofre += entrada
  const precisa = {}
  let gastos = blocos * .5                                // as bombas do esgoto
  for (const tipo of ['luz', 'agua']) {
    precisa[tipo] = procura(tipo, hora, blocos)
    if (e[tipo].auto) {
      const n = Math.ceil(precisa[tipo] / forca(e, tipo))
      e[tipo].ligadas = e[tipo].ligadas.map((_, i) => i < n)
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

export function preco(e, oque) {
  if (oque === 'deposito') return PRECO_DEPOSITO * (1 + .25 * (e.depositos - 2))
  return CENTRAIS[oque].preco * (e[oque].ligadas.length < MAQUINAS ? 1 : 2 + e[oque].melhorias)
}

export function comprar(e, oque) {
  const p = preco(e, oque)
  if (e.cofre < p) return false
  e.cofre -= p
  if (oque === 'deposito') e.depositos++
  else if (e[oque].ligadas.length < MAQUINAS) e[oque].ligadas.push(true)
  else e[oque].melhorias++
  return true
}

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
