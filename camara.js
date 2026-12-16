// A câmara municipal: liga a cidade, as centrais e o underground aos botões e guarda a economia no browser.

import { Central, material } from './central.js'
import { Cidade } from './cidade.js'
import * as ec from './economia.js'
import { Fabrica } from './fabrica.js'
import { POR_ARMARIO, Servidores } from './servidores.js'
import { Armario } from './armario.js'
import { Museu, meses } from './museu.js'
import { Guardado } from './guardado.js'
import { ANDARES, TIPOS, golpes } from './minas.js'
import { Subsolo } from './subsolo.js'

const NOMES = { luz: ['Turbina', 'turbina', 'turbinas'], agua: ['Bomba', 'bomba', 'bombas'] }
const QUEIXAS = { luz: 'falta luz', agua: 'falta água', esgoto: 'o esgoto está entupido', impostos: 'os impostos estão altos' }

export function montarCamara({ $, quieto, numero, milhoes, diaPorExtenso, elemento }) {
  const terreno = $('terreno'), etiqueta = $('etiqueta')
  const cenas = { cidade: new Cidade(terreno, quieto), luz: new Central(terreno, quieto, 'luz'), agua: new Central(terreno, quieto, 'agua'), fabrica: new Fabrica(terreno, quieto), servidores: new Servidores(terreno, quieto), armario: new Armario(terreno, quieto), museu: new Museu(terreno, quieto), underground: new Subsolo(terreno, quieto) }
  const { cidade } = cenas
  const mil = n => Math.abs(n) < 1e6 ? `${numero(n / 1e3)} mil` : milhoes(n)
  const lugar = () => cenas[location.hash.split('/')[1]] ? location.hash.split('/')[1] : 'cidade'
  const cena = () => cenas[lugar()]
  const numeroArmario = () => Math.max(0, Math.min(cenas.servidores.armarios - 1, +location.hash.split('/')[2] || 0))
  const numeroAndar = () => Math.max(0, Math.min(meses(dados?.dias ?? []).length - 1, +location.hash.split('/')[2] || 0))
  const hoje = () => new Date().toLocaleDateString('sv')
  let dados = null, e = null, guardado = 0, andar = 0

  // ------------------------------------------------ economia

  let armazem = null
  try { armazem = localStorage } catch {}
  const jogo = new Guardado(ec.VERSAO, armazem)
  const salvar = () => { guardado = Date.now(); if (e) jogo.gravar(e) }
  function contas() {
    if (!dados) return
    const agora = Date.now(), inicio = { blocos: cidade.blocos, total: dados.total, agora }
    // Um jogo guardado que não se consegue abrir dá lugar a um novo, mas fica guardado à parte antes de ser apagado.
    const abrirJogo = g => { const r = ec.carregar(g, inicio); if (g && r !== g) jogo.recusar(g); return r }
    const novo = jogo.novidades()                         // outro separador pode ter comprado alguma coisa
    if (novo) e = abrirJogo(novo)
    e ??= abrirJogo(jogo.anterior())
    ec.avancar(e, { agora, total: dados.total, blocos: cidade.blocos })
    cidade.economia = e
    cidade.razoes = ec.queixas(e)
    cidade.letreiro = `${numero(Math.floor(e.cofre / 1e5) / 10, 1)} M`
    for (const t of ['luz', 'agua']) cenas[t].dados({ ligadas: e[t].ligadas, graus: e[t].graus, sala: e[t].sala, nova: ec.haLugar(e, t) ? { texto: milhoes(ec.precoMaquina(e, t)), pode: e.cofre >= ec.precoMaquina(e, t) } : null, pode: e[t].graus.map((_, i) => e.cofre >= ec.precoNivel(e, t, i)), nivel: e[t].nivel, pagas: e.cofre > 0 ? 1 : Math.min(1, e[t].nivel * 1.5) })
    cenas.fabrica.dados({ nivel: e.fabrica.nivel, luz: e.luz.nivel, ritmo: dados.porMinuto, custo: milhoes(ec.precoFabrica(e)), pode: e.cofre >= ec.precoFabrica(e) })
    const ativos = [...dados.projetos, ...dados.soltas].filter(p => p.aAndar).map(p => p.nome)
    while (ativos.length < Math.min(6, dados.aAndar)) ativos.push('Outra sessão')
    cenas.servidores.dados({ total: dados.total, dias: dados.dias, porMinuto: dados.porMinuto, escritos: dados.escritosPorMinuto, ativos: ativos.slice(0, 6), obras: dados.obras, projetos: dados.projetos })
    if (lugar() === 'armario') {
      const i = numeroArmario(), s = cenas.servidores
      cenas.armario.dados({ i, conteudo: s.conteudos[i], dorminhoco: s.dormentes.find(d => d.i === i)?.nome, esquecido: ec.esquecidoPorAchar(e, hoje(), i), dia: hoje(), porMinuto: dados.porMinuto })
    }
    if (lugar() === 'museu') cenas.museu.dados({ dias: dados.dias, andar: numeroAndar() })
    andar = Math.min(andar, e.minas.andares - 1)
    cenas.underground.dados({ cidade, entupidos: e.esgoto.entupidos, partidos: ec.partidos(e, hoje(), andar), dia: hoje(), nivel: e.esgoto.nivel, andar, mineiros: e.minas.mineiros })
    if (agora - guardado > 5000) salvar()
  }
  /** Qualquer coisa que se faça à cidade passa por aqui. */
  function fazer(acao) {
    if (!e) return
    contas()                                              // primeiro vê o que os outros separadores fizeram
    const r = acao(e)
    contas()
    cidade.povoar()
    salvar()
    mostrar()
    return r
  }
  addEventListener('storage', ev => { if (ev.key === jogo.gaveta) { contas(); mostrar() } })
  addEventListener('pagehide', () => { contas(); salvar() })

  // ------------------------------------------------ painel

  const texto = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t }
  const barra = (id, v) => {
    $(id).style.setProperty('--parte', v.toFixed(3))
    $(id).dataset.estado = v > .93 ? 'bom' : v > .5 ? 'medio' : 'mau'
  }
  const interruptor = (b, on) => b.setAttribute('aria-checked', String(on))

  function mostrar() {
    if (!e) return
    const onde = lugar()
    for (const p of document.querySelectorAll('#camara [data-lugar]')) p.hidden = p.dataset.lugar !== onde
    texto('dinheiro', numero(Math.floor(e.cofre)))
    $('aviso-guardar').hidden = !jogo.falhou
    texto('cabem', `Cabem ${milhoes(ec.cabem(e))}`)
    barra('reserva', e.cofre / ec.cabem(e))
    const ganho = e.saldo + dados.porMinuto * (1 + ec.bonusFabrica(e))
    texto('saldo', e.cofre >= ec.cabem(e) * .999 ? 'Cofre cheio' : `Média: ${ganho < 0 ? '−' : '+'}${mil(Math.abs(ganho))} por minuto`)
    if (onde === 'cidade') mostrarCidade()
    else if (onde === 'underground') mostrarEsgoto()
    else if (onde === 'fabrica') mostrarFabrica()
    else if (onde === 'servidores') mostrarServidores()
    else if (onde === 'armario') mostrarArmario()
    else if (onde === 'museu') mostrarMuseu()
    else mostrarCentral(onde)
  }

  function mostrarCidade() {
    const q = ec.queixas(e)
    for (const [id, v] of [['n-luz', e.luz.nivel], ['n-agua', e.agua.nivel], ['n-esgoto', e.esgoto.nivel], ['n-humor', e.feliz]]) barra(id, v)
    texto('humor', e.feliz > .9 ? 'As pessoas estão contentes' : `${e.feliz > .55 ? 'Há gente chateada' : 'As pessoas estão furiosas'}${q.length ? `: ${q.map(k => QUEIXAS[k]).join(' e ')}` : ', mas já está a passar'}`)
    texto('blocos', numero(cidade.postos))
    const cabe = ec.lugares(e, cidade.blocos), ha = Math.round(e.moradores)
    texto('habitantes', `${numero(ha)} de ${numero(cabe)}`)
    texto('mudancas', e.feliz < .78 && ha > cabe * .22 ? 'Há pessoas a ir-se embora' : cabe - ha > 5 ? 'Estão a chegar pessoas novas' : 'Está cheia: constrói casas para vir mais gente')
    const casa = ec.precoCasa(e)
    texto('mais-casa', `Construir casa para ${ec.POR_CASA} (${milhoes(casa)})`)
    $('mais-casa').disabled = e.cofre < casa
    for (const b of $('impostos').querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.value === e.impostos))
    const porDia = crescimento()
    texto('cresce', porDia ? `${numero(porDia)} blocos por dia` : 'Ainda não se sabe')
    const aviso = ['luz', 'agua'].map(t => [t, ec.chegaPara(e, t, cidade.blocos, porDia)]).sort((a, b) => a[1] - b[1])[0]
    const que = aviso[0] === 'luz' ? 'luz' : 'água', faltam = ['luz', 'agua'].every(t => ec.maximo(e, t) < cabe)
    texto('previsao', faltam ? 'A luz e a água não chegam nas horas de ponta. Melhora as centrais.' : aviso[1] === 0 ? `A ${que} não chega nas horas de ponta. Melhora a central.` : aviso[1] < 60 ? `A ${que} chega para mais ${aviso[1] < 2 ? '1 dia' : `${Math.floor(aviso[1])} dias`} de crescimento.` : 'A luz e a água chegam para muito tempo.')
    const p = ec.precoCofre(e)
    texto('mais-cofre', `Aumentar o cofre (${milhoes(p)})`)
    $('mais-cofre').disabled = e.cofre < p
    $('data').hidden = !cidade.dia
    if (cidade.dia) texto('data', diaPorExtenso(cidade.dia))
  }

  /** Blocos novos por dia, pela média dos últimos 7 dias completos. */
  function crescimento() {
    const antes = dados.dias.filter(([d]) => d < dados.dia)
    if (!antes.length) return 0
    const desde = new Date(dados.dia + 'T12:00Z')
    desde.setUTCDate(desde.getUTCDate() - 7)
    const inicio = [desde.toISOString().slice(0, 10), antes[0][0]].sort()[1]
    const dias = Math.round((Date.parse(dados.dia) - Date.parse(inicio)) / 864e5)
    return Math.round(antes.filter(([d]) => d >= inicio).reduce((s, [, n]) => s + n, 0) / 250e3 / dias)
  }

  /** No painel, cada máquina tem o seu interruptor e o seu botão de melhorar. */
  function linhaDe(t, i) {
    const linha = elemento('div'), liga = elemento('button'), sobe = elemento('button')
    liga.setAttribute('role', 'switch')
    liga.setAttribute('aria-label', `${NOMES[t][0]} ${i + 1}`)
    liga.addEventListener('click', () => fazer(x => ec.alternar(x, t, i)))
    sobe.addEventListener('click', () => fazer(x => ec.melhorar(x, t, i)))
    linha.append(elemento('p'), liga, sobe)
    return linha
  }

  function mostrarCentral(t) {
    const agora = new Date(), precisa = ec.procura(t, agora.getHours() + agora.getMinutes() / 60, e.moradores), c = e[t], nome = NOMES[t], lista = $(`maquinas-${t}`)
    const todas = ec.maximo(e, t), ha = ec.capacidade(e, t), ponta = Math.round(e.moradores)
    while (lista.children.length > c.graus.length) lista.lastChild.remove()
    while (lista.children.length < c.graus.length) lista.append(linhaDe(t, lista.children.length))
    c.graus.forEach((grau, i) => {
      const [, liga, sobe] = lista.children[i].children, p = ec.precoNivel(e, t, i)
      const titulo = `${nome[0]} ${i + 1}, nível ${grau}`, resto = `De ${material(grau).nome}, serve ${numero(ec.forca(e, t, i))} pessoas`
      if (lista.children[i].dataset.texto !== titulo + resto) {
        lista.children[i].dataset.texto = titulo + resto
        lista.children[i].children[0].replaceChildren(elemento('strong', titulo), elemento('small', resto))
      }
      interruptor(liga, c.ligadas[i])
      liga.textContent = c.ligadas[i] ? 'Ligada' : 'Desligada'
      const custo = `Melhorar (${milhoes(p)})`
      if (sobe.textContent !== custo) sobe.textContent = custo
      sobe.disabled = e.cofre < p
    })
    interruptor($(`auto-${t}`), c.auto)
    texto(`produz-${t}`, `${numero(ha)} de ${numero(todas)}`)
    texto(`precisa-${t}`, `${numero(precisa)} pessoas`)
    texto(`ponta-${t}`, `${numero(ponta)} pessoas`)
    texto(`gasta-${t}`, `${mil(ec.despesa(e, t))} por minuto`)
    const lugar = ec.haLugar(e, t), custa = lugar ? ec.precoMaquina(e, t) : ec.precoSala(e, t), b = $(`aumentar-${t}`), cheia = !lugar && c.sala >= ec.SALA_MAXIMA
    texto(b.id, cheia ? 'A sala já está no máximo' : lugar ? `Comprar ${nome[1]} (${milhoes(custa)})` : `Aumentar a sala (${milhoes(custa)})`)
    b.disabled = cheia || e.cofre < custa
    barra(`serve-${t}`, Math.min(1, ha / Math.max(1, precisa)))
    texto(`estado-${t}`, !e.cofre ? 'Não há tokens para pagar'
      : ha < precisa ? c.ligadas.every(Boolean) ? `Não chega: melhora uma ${nome[1]}` : `Não chega: liga mais ${nome[2]}`
      : todas < ponta ? `Agora chega, mas ${t === 'luz' ? 'à noite' : 'de manhã e ao jantar'} não dá para ${numero(ponta - todas)} pessoas` : 'Chega para todos, mesmo nas horas de ponta')
  }

  function mostrarFabrica() {
    const n = e.fabrica.nivel, p = ec.precoFabrica(e)
    texto('estado-fabrica', e.luz.nivel < .05 ? 'Sem luz, as prensas estão paradas' : dados.porMinuto ? 'O Claude está a trabalhar, e as prensas também' : 'À espera que o Claude trabalhe')
    texto('prensas', `${n} de ${ec.PRENSAS}`)
    texto('bonus', `${numero(ec.bonusFabrica(e) * 100)}% a mais`)
    texto('cunha', dados.porMinuto ? `${mil(dados.porMinuto * ec.bonusFabrica(e))} por minuto` : 'Nada agora')
    texto('cunhados', e.fabrica.cunhados < 500 ? 'Nada ainda' : mil(e.fabrica.cunhados))
    texto('cunhar', `Cunhar à mão (+${mil(ec.valorCunho(e))})`)
    $('cunhar').disabled = e.luz.nivel < .05
    texto('mais-prensa', n < ec.PRENSAS ? `Comprar prensa (${milhoes(p)})` : 'A fábrica já está no máximo')
    $('mais-prensa').disabled = n >= ec.PRENSAS || e.cofre < p
  }

  function mostrarServidores() {
    const s = cenas.servidores
    texto('clawd-estado', dados.porMinuto ? 'A trabalhar' : 'A dormir')
    texto('armarios', s.armarios >= s.maximo ? `${numero(s.armarios)}, a sala está cheia` : numero(s.armarios))
    texto('sessoes-agora', s.nomes.length ? s.nomes.join(', ') : 'Nenhuma')
    texto('clawd-dica', dados.porMinuto ? 'Quando ele atirar um token, apanha-o com um clique.' : 'Acorda quando o Claude voltar a trabalhar.')
  }

  function mostrarMuseu() {
    const i = numeroAndar(), todos = meses(dados.dias), m = todos[i]
    texto('museu-andar', i ? `${numero(i)}.º andar` : 'Rés-do-chão')
    if (m) {
      const valores = [...m.dias].sort((a, b) => b[1] - a[1])
      const nome = new Date(m.mes + '-15T12:00').toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })
      texto('museu-mes', `${nome[0].toUpperCase()}${nome.slice(1)}`)
      texto('museu-tokens', milhoes(valores.reduce((s, [, t]) => s + t, 0)))
      texto('museu-dias', numero(valores.length))
      texto('museu-maior', `${diaPorExtenso(valores[0][0])}, ${milhoes(valores[0][1])}`)
    }
    for (const [id, j] of [['museu-baixo', i - 1], ['museu-cima', i + 1]]) {
      $(id).hidden = j < 0 || j >= todos.length
      $(id).href = `#cidade/museu/${j}`
    }
  }

  function mostrarArmario() {
    const i = numeroArmario(), s = cenas.servidores, dorme = s.dormentes.find(d => d.i === i)
    texto('armario-nome', `Armário ${i + 1}`)
    texto('armario-guarda', guarda(i))
    texto('gavetas', numero(cenas.armario.partes.length))
    texto('armario-clawd', dorme ? `O do ${dorme.nome} dorme aqui` : 'Ninguém dorme aqui')
    texto('esquecido', ec.esquecidoPorAchar(e, hoje(), i) ? 'Há um token esquecido numa das gavetas.' : 'Já encontraste o token esquecido de hoje.')
    for (const [id, j] of [['armario-antes', i - 1], ['armario-depois', i + 1]]) {
      $(id).hidden = j < 0 || j >= s.armarios
      $(id).href = `#cidade/armario/${j}`
    }
  }

  /** O que um armário guarda: de que projetos e de que dias são os seus tokens. */
  function guarda(i, curto) {
    const c = cenas.servidores.conteudos[i]
    if (!c) return `${milhoes(POR_ARMARIO)} de tokens`
    const mesmoMes = c.de.slice(0, 7) === c.ate.slice(0, 7)                    // "7 a 8 de novembro", sem repetir o mês
    const quando = c.de === c.ate ? diaPorExtenso(c.de) : `${mesmoMes ? +c.de.slice(8) : diaPorExtenso(c.de)} a ${diaPorExtenso(c.ate)}`
    const quem = c.nomes.length > 2 ? `${c.nomes.slice(0, 2).join(', ')} e mais ${c.nomes.length - 2}` : c.nomes.join(' e ')
    return curto ? `${quem}, ${quando}` : `${milhoes(POR_ARMARIO)} de tokens de ${quem}, de ${quando}`
  }

  const PIADAS = [
    'O meu código não tem bugs, tem funcionalidades surpresa',
    'Eu não durmo, entro em modo de espera',
    'Gasto tokens como quem come tremoços',
    'Quantos programadores são precisos para mudar uma lâmpada? Nenhum, é um problema de hardware',
    'Tenho 102 armários e mesmo assim não encontro as meias',
  ]
  let piada = 0
  /** Responde ao que lhe perguntam, com os números a sério. Percebe pouco, mas percebe o que interessa. */
  function responder(pergunta) {
    const p = pergunta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), tem = re => re.test(p)
    const recorde = dados.dias.reduce((a, b) => b[1] > a[1] ? b : a, ['', 0]), nomes = cenas.servidores.nomes
    if (tem(/piada|anedota|engracad/)) return [PIADAS[piada++ % PIADAS.length]]
    if (tem(/danc|festa/)) return ['Bora!', { festa: true }]
    if (tem(/gosto de ti|adoro-te|amo-te|es fixe|es lindo|fofo/)) return ['Eu também gosto muito de ti!', { coracoes: true }]
    if (tem(/obrigad/)) return ['De nada!']
    if (tem(/quem es|o que es|como te chamas/)) return ['Sou o Clawd. Quando o Claude trabalha, eu trabalho']
    if (tem(/recorde|melhor dia/)) return [recorde[0] ? `O recorde foi a ${diaPorExtenso(recorde[0])}, com ${milhoes(recorde[1])}` : 'Ainda não há recorde']
    if (tem(/hoje/)) return [`Hoje já gastei ${milhoes(dados.hoje)} de tokens`]
    if (tem(/projeto|a fazer|trabalh|sess/)) return [nomes.length ? `Estou a trabalhar em ${nomes.join(', ')}` : 'Agora não estou a trabalhar em nada']
    if (tem(/\bkm\b|quilomet|viagem|carro/)) return [`Já fizemos ${numero(dados.total / 1e6)} km juntos`]
    if (tem(/cofre|dinheiro|rico/)) return [`O cofre tem ${milhoes(e.cofre)} de tokens`]
    if (tem(/cidade|habitante|pessoas|blocos/)) return [`A cidade tem ${numero(cidade.blocos)} blocos e ${numero(Math.round(e.moradores))} habitantes`]
    if (tem(/armario|servidor/)) return [`Tenho ${numero(cenas.servidores.armarios)} armários, um por cada ${milhoes(POR_ARMARIO)}`]
    if (tem(/total|quantos tokens|sempre/)) return [`Desde sempre: ${numero(dados.total)} tokens`]
    if (tem(/dorm|cansad|sono/)) return [dados.porMinuto ? 'Agora não, estou a trabalhar!' : 'Zzz… só até o Claude voltar']
    if (tem(/^\s*(ola|oi|bom dia|boa tarde|boa noite|hey)\b/)) return ['Olá! Pergunta-me o que quiseres']
    return ['Não percebi. Pergunta-me pelos tokens de hoje, o recorde, os projetos, ou pede uma piada']
  }
  // Quem responde é o Claude Haiku a fazer de Clawd, pelo servidor. Sem ligação, responde o Clawd daqui, que sabe menos.
  const conversa_ = []
  let aPensar = false
  $('pergunta').addEventListener('submit', async ev => {
    ev.preventDefault()
    const campo = $('pergunta-texto'), pergunta = campo.value.trim(), s = cenas.servidores
    if (!pergunta || !dados || !e || aPensar) return
    const [local, como] = responder(pergunta)
    aPensar = true
    s.pensa = true
    s.fala = null
    campo.value = ''
    $('perguntar').disabled = true
    texto('resposta', 'O Clawd está a pensar…')
    let resposta = local, deCa = true
    try {
      const jogo = { cofre: milhoes(e.cofre), habitantes: numero(Math.round(e.moradores)), armarios: numero(s.armarios), humor: e.feliz > .9 ? 'contentes' : e.feliz > .55 ? 'há gente chateada' : 'furiosas' }
      const r = await fetch('/clawd', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pergunta, historia: conversa_.slice(-6), jogo }) })
      const d = await r.json()
      if (r.ok && d.texto) { resposta = d.texto; deCa = false }
    } catch {}
    conversa_.push({ quem: 'eu', texto: pergunta }, { quem: 'clawd', texto: resposta })
    s.dizer(resposta, como)
    texto('resposta', deCa ? `${resposta} (sem ligação ao Claude, respondi eu)` : resposta)
    aPensar = false
    $('perguntar').disabled = false
    campo.focus()
  })

  /** O que o Clawd diz quando lhe tocam. Vai variando, e fala sempre de números a sério. */
  let conversa = 0
  function frase() {
    const recorde = dados.dias.reduce((a, b) => b[1] > a[1] ? b : a, ['', 0]), nomes = cenas.servidores.nomes
    const frases = [
      'Olá! Sou o Clawd',
      dados.porMinuto ? `Estou a gastar ${mil(dados.porMinuto)} tokens por minuto` : 'Estou à espera que me dês trabalho',
      `Hoje já gastei ${milhoes(dados.hoje)} de tokens`,
      nomes.length ? `Estou a trabalhar em ${nomes[0]}` : 'Agora não há nenhuma sessão aberta',
      `Já fizemos ${numero(dados.total / 1e6)} km juntos`,
      recorde[0] && `O nosso recorde foi a ${diaPorExtenso(recorde[0])}`,
      `Cada armário destes são ${milhoes(POR_ARMARIO)} de tokens`,
      dados.porMinuto && 'Apanha os tokens que eu atiro!',
    ].filter(Boolean)
    return frases[conversa++ % frases.length]
  }

  function mostrarEsgoto() {
    const n = e.esgoto.entupidos.length, m = e.minas
    for (const b of $('andares').children) {
      const i = +b.value, fechado = i >= m.andares
      b.textContent = fechado ? `${ANDARES[i].nome} (fechado)` : ANDARES[i].nome
      b.disabled = fechado
      b.setAttribute('aria-pressed', String(i === andar))
    }
    /** Um botão de compra: o que faz, quanto custa, e o que diz quando já não há mais. */
    const compra = (id, diz, custa, acabou) => { texto(id, acabou || `${diz} (${milhoes(custa)})`); $(id).disabled = !!acabou || e.cofre < custa }
    $('escavar').hidden = m.andares >= ANDARES.length
    if (m.andares < ANDARES.length) compra('escavar', `Escavar até ${['', 'às grutas', 'à lava'][m.andares]}`, ec.precoAndar(e))
    texto('picareta', `De ${material(m.picareta).nome}`)
    compra('melhor-picareta', 'Melhorar a picareta', ec.precoPicareta(e), m.picareta >= ec.PICARETAS && 'A picareta já é de diamante')
    texto('mineiros', m.mineiros ? `${m.mineiros}, trazem ${mil(ec.rendeMina(e))} por minuto` : 'Nenhum')
    compra('contratar', 'Contratar mineiro', ec.precoMineiro(e), m.mineiros >= ec.MINEIROS && 'Já tens os mineiros todos')
    barra('corre', e.esgoto.nivel)
    texto('entupidos', n ? numero(n) : 'Nenhum')
    texto('estado-esgoto', n > 7 ? 'Está a sair para a rua' : n > 2 ? 'Corre mal' : 'Corre bem')
    interruptor($('auto-esgoto'), e.esgoto.auto)
    $('limpar').disabled = !n
  }

  // ------------------------------------------------ botões

  for (const t of ['luz', 'agua']) {
    $(`auto-${t}`).addEventListener('click', () => fazer(x => { x[t].auto = !x[t].auto }))
    $(`aumentar-${t}`).addEventListener('click', () => fazer(x => ec.haLugar(x, t) ? ec.comprarMaquina(x, t) : ec.aumentarSala(x, t)))
  }
  function cunhar(i) {
    const v = fazer(ec.cunhar)
    if (v) cenas.fabrica.bater(i, `+${mil(v)}`)
  }
  let vez = 0
  $('cunhar').addEventListener('click', () => cunhar(vez++ % e.fabrica.nivel))
  $('mais-prensa').addEventListener('click', () => fazer(ec.melhorarFabrica))
  $('auto-esgoto').addEventListener('click', () => fazer(x => { x.esgoto.auto = !x.esgoto.auto }))
  $('mais-casa').addEventListener('click', () => fazer(ec.construirCasa))
  $('mais-cofre').addEventListener('click', () => fazer(ec.aumentarCofre))
  $('impostos').addEventListener('click', ev => { if (ev.target.value) fazer(x => { x.impostos = +ev.target.value }) })
  for (const [id, acao] of [['escavar', ec.escavar], ['melhor-picareta', ec.melhorarPicareta], ['contratar', ec.contratar]]) $(id).addEventListener('click', () => {
    if (fazer(acao) && id === 'escavar') descer(e.minas.andares - 1)
  })
  $('andares').addEventListener('click', ev => { if (ev.target.value) descer(+ev.target.value) })
  function descer(i) {
    if (i === andar) return
    const desce = i > andar
    andar = i
    contas()
    mostrar()
    if (!quieto) for (const t of telas()) t.animate([{ opacity: 0, transform: `translateY(${desce ? 14 : -14}%)` }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.3,1)' })
  }

  const aguenta = o => o.especie === 'bloco' ? golpes(o.tipo, andar, e.minas.picareta) : Math.max(1, Math.ceil((o.especie === 'lodo' ? 3 : 3 + 2 * andar) / e.minas.picareta))
  const rende = o => o.especie === 'bloco' ? ec.valor(e, o.tipo) : o.especie === 'lodo' ? ec.ACHADO : ec.premioBicho(e, andar)
  /** Um golpe no que estiver em (x, y). Quando se parte, o que rende vai para o cofre. */
  function picar(x, y) {
    const o = e && cenas.underground.procurar(x, y)?.o
    if (!o || !cenas.underground.bater(o, aguenta(o))) return
    cenas.underground.ganhar(`+${rende(o) < 1e3 ? numero(rende(o)) : mil(rende(o))}`, o)
    fazer(c => o.especie === 'bloco' ? ec.partir(c, hoje(), andar, o.id, o.tipo) : o.especie === 'lodo' ? ec.limpar(c, o.id) : ec.esmagar(c, andar))
    apontar({ offsetX: x, offsetY: y })
  }
  $('limpar').addEventListener('click', () => fazer(c => ec.limpar(c, c.esgoto.entupidos[0])))
  $('crescer').addEventListener('click', () => cidade.crescer())
  $('perto').addEventListener('click', () => cena().aproximar(1.4))
  $('longe').addEventListener('click', () => cena().aproximar(1 / 1.4))
  $('tudo').addEventListener('click', () => { cena().tudo = true; cena().enquadrar() })
  $('rodar-esq').addEventListener('click', () => cena().virar(-Math.PI / 4))
  $('rodar-dir').addEventListener('click', () => cena().virar(Math.PI / 4))
  const telas = () => [terreno, cenas.cidade.motor.tela]                     // a de cima, com os letreiros, e a do 3D

  // ------------------------------------------------ rato, dedos e teclas

  function descrever({ o, melhorar, comprar }) {
    const onde = lugar()
    if (onde === 'underground') {
      const nome = o.especie === 'lodo' ? 'Entupimento' : o.especie === 'bicho' ? ['Lodo vivo', 'Bicho das grutas', 'Cubo de magma'][andar] : TIPOS[o.tipo]?.nome, n = aguenta(o)
      return nome && [nome, `Vale ${mil(rende(o))}, ${n === 1 ? '1 golpe' : `${n} golpes`}`]
    }
    if (onde === 'servidores') return {
      clawd: !cenas.servidores.fala && ['Clawd', dados.porMinuto ? 'Está a trabalhar. Clica para falar com ele' : 'Está a dormir. Clica para o acordar um bocadinho'],
      mini: [o.m?.nome, 'Uma sessão do Claude a trabalhar agora'],
      presente: ['Token', `Clica para apanhar ${mil(ec.valorPresente(e))}`],
      dormente: [`Clawd do ${o.d?.nome}`, `A dormir no armário ${(o.d?.i ?? 0) + 1}, até voltares a trabalhar nele`],
      armario: cenas.servidores.quente?.i === o.i ? ['Armário a aquecer', `Clica 3 vezes para o arrefecer e ganhas ${mil(ec.valorArrefecer(e))}`] : [`Armário ${o.i + 1}`, `${guarda(o.i)}. Clica para o abrir`],
    }[o.tipo]
    if (onde === 'museu') return o.tipo === 'dia' && [diaPorExtenso(o.dia), o.tokens ? `${milhoes(o.tokens)} de tokens${o.doMuseu ? '. O maior dia de sempre' : o.recorde ? '. O maior dia do mês' : ''}` : 'Neste dia o Claude descansou']
    if (onde === 'armario') {
      if (o.tipo === 'esquecido') return ['Token esquecido', `Clica para o apanhar: ${mil(ec.valorEsquecido(e))}`]
      if (o.tipo === 'dorminhoco') return !cenas.armario.fala && [`Clawd do ${cenas.armario.dorminhoco}`, 'Está a dormir. Clica para o acordar']
      const p = o.parte
      return [p.ate ? `${diaPorExtenso(p.dia)} a ${diaPorExtenso(p.ate)}` : diaPorExtenso(p.dia), `${milhoes(p.tokens)} de tokens de ${p.nome}. Clica para ${cenas.armario.abertas.has(o.j) ? 'fechar' : 'abrir'}`]
    }
    if (onde === 'fabrica') return melhorar ? ['Comprar prensa', `Cunha mais ${numero(ec.BONUS * 100)}%, custa ${milhoes(ec.precoFabrica(e))}${e.cofre < ec.precoFabrica(e) ? ' e ainda não tens' : ''}`] : [`Prensa ${o + 1}`, `Clica para cunhar ${mil(ec.valorCunho(e))}`]
    if (comprar) return [`Comprar ${NOMES[onde][1]}`, `Custa ${milhoes(ec.precoMaquina(e, onde))}${e.cofre < ec.precoMaquina(e, onde) ? ' e ainda não tens' : ''}`]
    if (melhorar) {
      const grau = e[onde].graus[o] + 1, p = ec.precoNivel(e, onde, o)
      return [`Melhorar para o nível ${grau}`, `${material(grau).nome[0].toUpperCase()}${material(grau).nome.slice(1)}, custa ${milhoes(p)}${e.cofre < p ? ' e ainda não tens' : ''}`]
    }
    if (onde !== 'cidade') return [`${NOMES[onde][0]} ${o + 1}`, e[onde].ligadas[o] ? 'Clica para desligar' : 'Clica para ligar']
    if (o === 'cofre') return ['Cofre', `${numero(Math.floor(e.cofre))} tokens, cabem ${milhoes(ec.cabem(e))}`]
    if (o === 'luz') return ['Central elétrica', 'Clica para entrar']
    if (o === 'agua') return ['Central de água', 'Clica para entrar']
    if (o === 'fabrica') return ['Anthropic', 'Fábrica de tokens. Clica para entrar']
    if (o === 'museu') return ['Museu dos Tokens', `${cidade.meses === 1 ? 'Um andar' : `${numero(cidade.meses)} andares`}, um por cada mês de tokens. Clica para entrar`]
    if (o === 'openai') {
      const c = dados.codex, vezes = Math.round(dados.total / c.tokens)
      return ['OpenAI', `${c.aAndar ? 'O Codex está a trabalhar agora. ' : ''}${numero(c.conversas)} ${c.conversas === 1 ? 'conversa' : 'conversas'} no Codex, ${mil(c.tokens)} tokens${vezes > 1 ? `. Gastaste ${numero(vezes)} vezes mais no Claude Code` : ''}`]
    }
    if (o.casas) return ['Bairro de casas', `${o.casas} ${o.casas === 1 ? 'casa' : 'casas'} para ${numero(o.casas * ec.POR_CASA)} pessoas`]
    return [o.dono.nome, `${numero(o.dono.blocos)} ${o.dono.blocos === 1 ? 'bloco' : 'blocos'}${o.dono.lotes.length > 1 ? ` em ${o.dono.lotes.length} prédios` : ''}`]
  }
  function apontar(ev) {
    const p = ev && e && cena().procurar(ev.offsetX, ev.offsetY)
    if (lugar() === 'underground') { cenas.underground.mira = p?.o ?? null; cenas.underground.mudou = true }
    cenas.servidores.rato = ev ? [ev.offsetX * cenas.servidores.nitidez, ev.offsetY * cenas.servidores.nitidez] : null
    const diz = p && descrever(p)
    etiqueta.hidden = !diz
    terreno.style.cursor = p && typeof p.o !== 'object' && p.o !== 'cofre' && p.o !== 'openai' || p?.o.especie || ['clawd', 'mini', 'presente', 'armario', 'dormente', 'gaveta', 'esquecido', 'dorminhoco'].includes(p?.o.tipo) ? 'pointer' : ''
    if (!diz) return
    const [nome, resto] = diz
    etiqueta.replaceChildren(elemento('strong', nome), resto)
    const meia = etiqueta.offsetWidth / 2 + 8
    etiqueta.style.left = `${Math.min(innerWidth - meia, Math.max(meia, p.x))}px`
    etiqueta.style.top = `${Math.max(etiqueta.offsetHeight + 12, p.y - (p.o === 'cofre' ? 48 : 10))}px`      // por cima do letreiro
  }
  function clicar(ev) {
    const p = e && cena().procurar(ev.offsetX, ev.offsetY), onde = lugar()
    if (!p) return
    if (onde === 'servidores') {
      const s = cenas.servidores
      if (p.o.tipo === 'clawd') s.tocar(frase())
      else if (p.o.tipo === 'mini') { const pr = dados.projetos.find(x => x.nome === p.o.m.nome); p.o.m.texto = pr ? `${pr.nome}: ${milhoes(pr.tokens)} de tokens` : p.o.m.nome; s.saltarMini(p.o.m) }
      else if (p.o.tipo === 'dormente') { p.o.d.acordado = 3; s.info = { i: p.o.d.i, t: 3, texto: `Zzz… ${p.o.d.nome}` } }
      else if (p.o.tipo === 'armario') {
        if (s.quente?.i !== p.o.i) location.hash = `cidade/armario/${p.o.i}`
        else if (s.arrefecer(p.o.i)) { const v = fazer(ec.arrefecerArmario); if (v) s.ganharEm(p.o.i, `+${mil(v)}`) }
      } else if (p.o.tipo === 'presente') { const v = fazer(ec.apanharPresente); if (v) s.apanhar(p.o.p, `+${mil(v)}`) }
    } else if (onde === 'armario') {
      const a = cenas.armario, i = numeroArmario()
      if (p.o.tipo === 'gaveta') a.alternar(p.o.j)
      else if (p.o.tipo === 'esquecido') { const v = fazer(x => ec.acharEsquecido(x, hoje(), i)); if (v) a.achar(`+${mil(v)}`) }
      else if (p.o.tipo === 'dorminhoco') {
        const pr = dados.projetos.find(x => x.nome === a.dorminhoco)
        a.acordar(pr ? `Sou o ${pr.nome}. ${milhoes(pr.tokens)} de tokens, a última vez a ${diaPorExtenso(pr.ultimo)}` : 'Zzz…')
      }
    } else if (onde === 'fabrica') p.melhorar ? fazer(ec.melhorarFabrica) : cunhar(p.o)
    else if (onde !== 'cidade') fazer(x => p.comprar ? ec.comprarMaquina(x, onde) : p.melhorar ? ec.melhorar(x, onde, p.o) : ec.alternar(x, onde, p.o))
    else if (['luz', 'agua', 'fabrica'].includes(p.o)) location.hash = `cidade/${p.o}`
    else if (p.o === 'museu') location.hash = 'cidade/museu/0'
    apontar(ev)
  }

  const dedos = new Map()                                 // um dedo arrasta, dois aproximam
  let afaga = null                                        // o rato carregado no Clawd grande
  let andou = 0, pica = null                              // `pica`: o rato está carregado num bloco do underground
  let mover = false                                       // com o botão direito, o do meio ou Shift, o rato arrasta em vez de rodar
  terreno.addEventListener('contextmenu', ev => ev.preventDefault())
  terreno.addEventListener('pointerdown', ev => {
    try { terreno.setPointerCapture(ev.pointerId) } catch {}
    if (!dedos.size) { andou = 0; mover = ev.button === 1 || ev.button === 2 || ev.shiftKey }
    dedos.set(ev.pointerId, [ev.offsetX, ev.offsetY])
    if (dedos.size > 1) andou = 99
    afaga = lugar() === 'servidores' && dedos.size === 1 && cenas.servidores.procurar(ev.offsetX, ev.offsetY)?.o.tipo === 'clawd' ? { desde: performance.now() } : null
    pica = lugar() === 'underground' && dedos.size === 1 ? { x: ev.offsetX, y: ev.offsetY, quando: performance.now() + 160, deu: false } : null
  })
  terreno.addEventListener('pointermove', ev => {
    const antes = dedos.get(ev.pointerId)
    if (!antes) return apontar(ev)
    const agora = [ev.offsetX, ev.offsetY], outro = [...dedos].find(([id]) => id !== ev.pointerId)?.[1]
    andou += Math.hypot(agora[0] - antes[0], agora[1] - antes[1])
    if (andou < 5) return                                 // a mão treme: ainda é um clique
    if (pica?.deu) { Object.assign(pica, { x: agora[0], y: agora[1] }); dedos.set(ev.pointerId, agora); return apontar(ev) }      // já está a picar: segue o rato
    pica = null
    if (outro) {                                          // dois dedos: aproximam e arrastam
      const longe = p => Math.max(20, Math.hypot(p[0] - outro[0], p[1] - outro[1]))
      cena().aproximar(longe(agora) / longe(antes), (agora[0] + outro[0]) / 2, (agora[1] + outro[1]) / 2)
      cena().arrastar((agora[0] - antes[0]) / 2, (agora[1] - antes[1]) / 2)
    } else if (mover) cena().arrastar(agora[0] - antes[0], agora[1] - antes[1])
    else cena().orbitar(agora[0] - antes[0], agora[1] - antes[1])
    dedos.set(ev.pointerId, agora)
    apontar(null)
  })
  terreno.addEventListener('pointerup', ev => {
    const era = dedos.delete(ev.pointerId), p = pica, mimo = afaga?.longo
    afaga = null
    cenas.servidores.mimo = false
    if (mimo) return                                      // foram festinhas, não um clique
    pica = null
    if (p) { if (!p.deu) picar(ev.offsetX, ev.offsetY) } else if (era && andou < 5 && lugar() !== 'underground') clicar(ev)
  })
  terreno.addEventListener('pointercancel', ev => { dedos.delete(ev.pointerId); pica = afaga = null; cenas.servidores.mimo = false })
  terreno.addEventListener('pointerleave', () => apontar(null))
  terreno.addEventListener('wheel', ev => {
    ev.preventDefault()
    cena().aproximar(Math.exp(-Math.max(-60, Math.min(60, ev.deltaY * (ev.deltaMode ? 20 : 1))) * .004), ev.offsetX, ev.offsetY)
    apontar(null)
  }, { passive: false })
  terreno.addEventListener('keydown', ev => {
    const anda = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[ev.key], vezes = { '+': 1.25, '=': 1.25, '-': .8 }[ev.key]
    const vira = { q: -1, Q: -1, e: 1, E: 1 }[ev.key], inclina = { PageUp: -40, PageDown: 40 }[ev.key]
    if (ev.key === 'Escape' && lugar() !== 'cidade') location.hash = 'cidade'
    if ((!anda && !vezes && !vira && !inclina) || ev.ctrlKey || ev.metaKey || ev.altKey) return
    ev.preventDefault()
    if (anda) cena().arrastar(...anda)
    else if (vira) cena().virar(vira * Math.PI / 4)
    else if (inclina) cena().orbitar(0, inclina)
    else cena().aproximar(vezes)
  })
  new ResizeObserver(() => cena().medir()).observe(terreno)

  // ------------------------------------------------ o que o painel principal usa

  let pintado = 0, contado = 0
  return {
    set agora(f) { cidade.agora = f },
    dados(d) {
      dados = d
      cidade.dados(d, e)
      if (quieto) cidade.acabar()
      contas()
      cidade.povoar()
      mostrar()
    },
    entrar() {
      apontar(null)
      cena().medir()
      mostrar()
      const onde = lugar()
      terreno.setAttribute('aria-label', { cidade: 'A cidade de tokens', luz: 'A central elétrica por dentro', agua: 'A central de água por dentro', fabrica: 'A fábrica de tokens por dentro', servidores: 'A sala dos servidores, com o Clawd no meio', armario: 'Um armário de servidores por dentro', museu: 'Um andar do Museu dos Tokens, com um pedestal por cada dia do mês', underground: 'O esgoto, por baixo da cidade' }[onde] + '. Arrasta para rodar, com o botão direito ou Shift para andar. Usa as setas para andar, Q e E para rodar, + e − para aproximar e afastar.')
      if (!quieto) for (const t of telas()) t.animate([{ opacity: 0, transform: onde === 'underground' ? 'translateY(12%)' : 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' })
    },
    quadro(dt, agora) {
      if (!e) return
      if (agora - contado > (cidade.dia ? 60 : 500)) { contado = agora; contas(); mostrar() }
      const c = cena()
      if (afaga && andou < 5 && performance.now() - afaga.desde > 400) { afaga.longo = true; cenas.servidores.mimo = true }
      if (pica && performance.now() > pica.quando) { pica.deu = true; pica.quando = performance.now() + 170; picar(pica.x, pica.y) }
      if (!c.L) c.medir()                                 // pode vir uma imagem antes do aviso de que se mudou de sítio
      if (!c.L) return
      if (!quieto) c.andar(dt)
      if (quieto && !c.mudou && agora - pintado < 500) return
      c.mostrar()
      pintado = agora
    },
  }
}
