import { Cidade } from './cidade.js'
import { Conducao } from './conducao.js'
import { Estrada, solEm } from './estrada.js'

const $ = id => document.getElementById(id)
const NS = 'http://www.w3.org/2000/svg'
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
const numero = (n, casas = 0) => n.toLocaleString('pt-PT', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: 'always' })
const milhoes = n => `${numero(n / 1e6, n < 1e7 ? 1 : 0)} M`

function criar(nome, atributos, pai, texto) {
  const e = document.createElementNS(NS, nome)
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v)
  if (texto !== undefined) e.textContent = texto
  pai.append(e)
  return e
}

// ---------------------------------------------------------------- mostradores

/** Um mostrador redondo. `fracao` diz em que parte da escala (0 a 1) fica um valor. */
function mostrador(svg, { raio, abertura, marcas, riscos = [], vermelho, fracao, letra, dentro }) {
  const c = raio, face = raio * .905
  const angulo = v => -abertura + 2 * abertura * Math.min(1, Math.max(0, fracao(v)))
  const ponto = (v, r) => {
    const a = (angulo(v) - 90) * Math.PI / 180
    return [c + r * Math.cos(a), c + r * Math.sin(a)]
  }
  const fundo = criar('g', {}, svg)
  criar('circle', { cx: c, cy: c, r: raio * .985, fill: 'url(#aro)' }, fundo)
  criar('circle', { cx: c, cy: c, r: raio * .935, fill: 'url(#aro-dentro)' }, fundo)
  criar('circle', { cx: c, cy: c, r: face, class: 'face' }, fundo)
  criar('circle', { cx: c, cy: c, r: face, fill: 'url(#sombra-face)' }, fundo)

  const arco = (de, ate, r, largura, cor) => {
    const [x1, y1] = ponto(de, r), [x2, y2] = ponto(ate, r)
    criar('path', { d: `M${x1} ${y1}A${r} ${r} 0 ${angulo(ate) - angulo(de) > 180 ? 1 : 0} 1 ${x2} ${y2}`, fill: 'none', stroke: cor, 'stroke-width': largura }, fundo)
  }
  if (vermelho) arco(vermelho[0], vermelho[1], face * .915, raio * .034, 'var(--ponteiro)')
  arco(marcas[0][0], marcas.at(-1)[0], face * .94, raio * .006, 'var(--tinta)')
  const risco = (v, ate, largura) => {
    const [a, b] = ponto(v, face * .943), [d, e] = ponto(v, ate)
    criar('line', { x1: a, y1: b, x2: d, y2: e, stroke: 'var(--tinta)', 'stroke-width': largura }, fundo)
  }
  for (const v of riscos) risco(v, face * .895, raio * .007)
  for (const [v, texto] of marcas) {
    risco(v, face * .855, raio * .017)
    const [x, y] = ponto(v, face * (dentro ?? .745))
    criar('text', { class: 'escala', x, y, 'font-size': letra }, fundo, texto)
  }

  const meio = criar('g', {}, svg)                        // o que fica por baixo do ponteiro
  const agulha = g => criar('path', {
    d: `M${c - raio * .018} ${c + raio * .17}L${c - raio * .004} ${c - face * .87}h${raio * .008}L${c + raio * .018} ${c + raio * .17}z`,
  }, g)
  const sombra = criar('g', { class: 'ponteiro', opacity: .22, transform: `translate(${raio * .012} ${raio * .022})` }, svg)
  const rodaSombra = criar('g', { class: 'roda', style: `transform-origin:${c}px ${c}px` }, sombra)
  agulha(rodaSombra)
  const roda = criar('g', { class: 'roda', style: `transform-origin:${c}px ${c}px` }, svg)
  agulha(roda).setAttribute('fill', 'var(--ponteiro)')
  criar('circle', { cx: c, cy: c, r: raio * .072, fill: 'url(#cubo)' }, svg)
  criar('circle', { cx: c, cy: c, r: raio * .02, fill: '#0c0f10' }, svg)
  criar('path', {                                         // reflexo no vidro
    d: `M${c - face * .82} ${c - face * .34}A${face * .89} ${face * .89} 0 0 1 ${c + face * .5} ${c - face * .735}Q${c - face * .12} ${c - face * .62} ${c - face * .82} ${c - face * .34}z`,
    fill: 'url(#vidro)',
  }, svg)

  // O ponteiro tem peso: acelera, passa um pouco do sítio e assenta.
  let alvo = -abertura, agora = -abertura, impulso = 0
  return {
    meio,
    apontar: v => { alvo = angulo(v) },
    mexer(dt) {
      if (quieto) agora = alvo
      else {
        impulso += ((alvo - agora) * 26 - impulso * 7.5) * dt
        agora += impulso * dt
      }
      const t = `rotate(${agora.toFixed(2)}deg)`
      roda.style.transform = rodaSombra.style.transform = t
    },
  }
}

// Um conta-quilómetros: tambores com 0 a 9 repetidos, que rodam até ao número pedido.
function tambores(pai, { casas, l, a, letra, x: cx, y }) {
  const VOLTAS = 3, folga = 2, grupo = 6
  const grupos = Math.ceil(casas / 3) - 1
  const largura = casas * (l + folga) - folga + grupos * grupo
  const x0 = cx - largura / 2
  criar('rect', { x: x0 - 8, y: y - 8, width: largura + 16, height: a + 16, rx: 7, fill: 'url(#aro)' }, pai)
  criar('rect', { x: x0 - 5, y: y - 5, width: largura + 10, height: a + 10, rx: 5, fill: '#0b0e0f' }, pai)
  const lista = []
  for (let i = 0; i < casas; i++) {
    const casa = casas - 1 - i
    const x = x0 + i * (l + folga) + (grupos - Math.floor(casa / 3)) * grupo
    const janela = criar('svg', { x, y, width: l, height: a, viewBox: `0 0 ${l} ${a}` }, pai)
    criar('rect', { width: l, height: a, fill: casa ? '#20282a' : '#f6f3e6' }, janela)
    const fita = criar('g', { class: 'fita', fill: casa ? '#f8f5ea' : '#b32c12', 'font-size': letra }, janela)
    for (let n = 0; n < VOLTAS * 10; n++) criar('text', { x: l / 2, y: a / 2 + n * a + 1 }, fita, n % 10)
    criar('rect', { width: l, height: a, fill: 'url(#curva)' }, janela)
    lista.push({ casa, fita })
  }
  let mostrado = 0
  return valor => {
    valor = Math.max(0, Math.round(valor)) % 10 ** casas
    if (valor === mostrado) return
    for (const t of lista) {
      const antes = Math.floor(mostrado / 10 ** t.casa), depois = Math.floor(valor / 10 ** t.casa)
      let passos = ((depois - antes) % 10 + 10) % 10
      if (depois - antes >= 10) passos += 10              // mais uma volta, para se ver rodar
      if (!passos) continue
      const inicio = antes % 10, fim = inicio + passos
      t.fita.setAttribute('transform', `translate(0 ${-(fim % 10) * a})`)
      if (!quieto) t.fita.animate(
        [{ transform: `translateY(${-inicio * a}px)` }, { transform: `translateY(${-fim * a}px)` }],
        { duration: 900 + passos * 85, easing: 'cubic-bezier(.3,.6,.3,1)' })
    }
    mostrado = valor
  }
}

// O grão da pele: uma imagem pequena, feita uma vez e repetida.
{
  const N = 160, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d')
  for (let i = 0; i < 2600; i++) {
    const px = Math.random() * N, py = Math.random() * N, r = .6 + Math.random() * 1.5
    for (const [dx, dy] of [[0, 0], [N, 0], [0, N], [-N, 0], [0, -N]]) {
      x.fillStyle = 'rgb(0 0 0 / .13)'
      x.beginPath(); x.ellipse(px + dx, py + dy, r * 1.3, r, i, 0, 7); x.fill()
      x.fillStyle = 'rgb(255 205 180 / .05)'
      x.beginPath(); x.ellipse(px + dx - .5, py + dy - .7, r, r * .7, i, 0, 7); x.fill()
    }
  }
  document.documentElement.style.setProperty('--grao', `url(${c.toDataURL()})`)
}

const raiz = max => v => Math.sqrt(Math.max(0, v) / max)
const vel = mostrador($('velocidade'), {
  raio: 300, abertura: 112, letra: 31, fracao: raiz(10), vermelho: [6, 10],
  marcas: [[0, '0'], [.2, '0,2'], [.5, '0,5'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [6, '6'], [8, '8'], [10, '10']],
  riscos: [.05, .1, .3, .4, .6, .7, .8, .9, 1.25, 1.5, 1.75, 2.25, 2.5, 2.75, 3.5, 4.5, 5, 5.5, 6.5, 7, 7.5, 8.5, 9, 9.5],
})
criar('text', { class: 'marca', x: 300, y: 186, 'font-size': 27 }, vel.meio, 'Claude Code')
criar('text', { class: 'legenda', x: 300, y: 214, 'font-size': 19 }, vel.meio, 'milhões de tokens por minuto')
const porTotal = tambores(vel.meio, { casas: 11, l: 25, a: 40, letra: 32, x: 300, y: 384 })
criar('text', { class: 'legenda', x: 300, y: 453, 'font-size': 19 }, vel.meio, 'tokens no total')
const porParcial = tambores(vel.meio, { casas: 9, l: 17, a: 27, letra: 22, x: 300, y: 474 })
const legendaParcial = criar('text', { class: 'legenda', x: 300, y: 527, 'font-size': 18 }, vel.meio, 'hoje')

const esc = mostrador($('escrita'), {
  raio: 180, abertura: 125, letra: 23, dentro: .7, fracao: raiz(60), vermelho: [40, 60],
  marcas: [[0, '0'], [1, '1'], [5, '5'], [10, '10'], [20, '20'], [40, '40'], [60, '60']],
  riscos: [.25, .5, 2, 3, 4, 7.5, 15, 25, 30, 35, 50],
})
criar('text', { class: 'marca', x: 180, y: 250, 'font-size': 21 }, esc.meio, 'Escrita')
criar('text', { class: 'legenda', x: 180, y: 272, 'font-size': 16 }, esc.meio, 'mil tokens')
criar('text', { class: 'legenda', x: 180, y: 290, 'font-size': 16 }, esc.meio, 'por minuto')

const dep = mostrador($('deposito'), {
  raio: 180, abertura: 125, letra: 23, dentro: .7, fracao: v => v, vermelho: [.875, 1],
  marcas: [[0, '0'], [.25, '¼'], [.5, '½'], [.75, '¾'], [1, '1']],
  riscos: [.0625, .125, .1875, .3125, .375, .4375, .5625, .625, .6875, .8125, .875, .9375],
})
criar('text', { class: 'marca', x: 180, y: 250, 'font-size': 21 }, dep.meio, 'Hoje')
const valorHoje = criar('text', { class: 'legenda', x: 180, y: 272, 'font-size': 16 }, dep.meio, '')
const valorRecorde = criar('text', { class: 'legenda', x: 180, y: 290, 'font-size': 16 }, dep.meio, '')

// ---------------------------------------------------------------- viagem

const CIDADES = [
  ['Porto', 41.15, -8.61], ['Madrid', 40.42, -3.7], ['Paris', 48.86, 2.35], ['Londres', 51.51, -.13], ['Roma', 41.9, 12.5],
  ['Berlim', 52.52, 13.4], ['Estocolmo', 59.33, 18.07], ['Istambul', 41.01, 28.98], ['Moscovo', 55.76, 37.62],
  ['Nova Iorque', 40.71, -74.01], ['Dubai', 25.2, 55.27], ['Rio de Janeiro', -22.91, -43.17], ['Los Angeles', 34.05, -118.24],
  ['Tóquio', 35.68, 139.69], ['Singapura', 1.35, 103.82], ['Sydney', -33.87, 151.21],
]
function distancia(lat, lon) {
  const r = Math.PI / 180, a = 38.72 * r, b = lat * r, d = (lon + 9.14) * r
  return 6371 * Math.acos(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(d))
}
const DESTINOS = [...CIDADES.map(([nome, lat, lon]) => ({ nome, km: distancia(lat, lon) })), { nome: 'Volta ao mundo', km: 40075 }, { nome: 'Lua', km: 384400 }]
  .sort((a, b) => a.km - b.km)

function viagem(km) {
  const i = DESTINOS.findIndex(d => d.km > km)
  if (i < 0) return null
  const antes = i ? DESTINOS[i - 1] : { nome: 'Lisboa', km: 0 }, destino = DESTINOS[i]
  return { antes, destino, faltam: Math.ceil(destino.km - km), parte: (km - antes.km) / (destino.km - antes.km) }
}

// ---------------------------------------------------------------- dados

const guardar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} }
const ler = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
let parcial = ler('parcial')
let dados = null
const aba = () => ['projetos', 'cidade'].find(a => location.hash === `#${a}`) ?? 'viagem'
const conducao = new Conducao()
const estrada = new Estrada($('cena'), $('fundo'), conducao)

const diaPorExtenso = (d, mes = 'long') => new Date(d + 'T12:00').toLocaleDateString('pt-PT', { day: 'numeric', month: mes })
function desde(ms) {
  const d = new Date(ms), hora = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? `desde as ${hora}` : `desde ${d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}, ${hora}`
}

function mostrar() {
  const d = dados, km = d.total / 1e6, v = viagem(km)
  const recorde = d.dias.reduce((a, b) => b[1] > a[1] ? b : a, ['', 0])
  porTotal(d.total)
  porParcial(parcial ? d.total - parcial.total : d.hoje)
  legendaParcial.textContent = parcial ? desde(parcial.quando) : 'hoje'
  $('voltar').hidden = !parcial

  vel.apontar(d.porMinuto / 1e6)
  esc.apontar(d.escritosPorMinuto / 1e3)
  dep.apontar(recorde[1] ? d.hoje / recorde[1] : 0)
  valorHoje.textContent = milhoes(d.hoje)
  valorRecorde.textContent = recorde[1] ? `recorde ${milhoes(recorde[1])}` : ''

  if (v) {
    $('destino').textContent = v.destino.nome
    $('faltam').textContent = `faltam ${numero(v.faltam)} km`
    $('troco').style.setProperty('--parte', v.parte.toFixed(4))
    $('passaste').textContent = `Já passaste ${v.antes.nome}`
  }
  $('feitos').textContent = `${numero(km)} km`
  $('rapidez').textContent = d.porMinuto ? `${numero(d.porMinuto * 60 / 1e6)} km/h` : 'Parado'
  $('modelo').textContent = d.modelo ?? 'Nenhum'
  $('sessoes').textContent = d.aAndar > 1 ? `${numero(d.sessoes)}, ${d.aAndar} a andar` : numero(d.sessoes)
  $('seguidos').textContent = d.seguidos === d.maiorSequencia ? numero(d.seguidos) : `${numero(d.seguidos)}, recorde ${numero(d.maiorSequencia)}`
  $('recorde').textContent = recorde[0] ? diaPorExtenso(recorde[0]) : 'Ainda não há'
  document.title = `${milhoes(d.total)} de tokens`
  $('resumo').textContent = `${numero(d.total)} tokens no total, ${numero(d.hoje)} hoje, ${numero(d.porMinuto)} por minuto.`
  mostrarProjetos()
  mostrarCidade()
  estrada.dados({ ...d, placa: v && { nome: v.destino.nome, km: numero(v.faltam) } })
}

let primeira = true
async function atualizar() {
  try {
    const r = await fetch('/dados')
    if (!r.ok) throw new Error(r.status)
    dados = await r.json()
    $('aviso').hidden = true
    mostrar()
    if (primeira && !quieto) {                            // ao ligar, os ponteiros vão ao fundo e voltam
      vel.apontar(10); esc.apontar(60); dep.apontar(1)
      await new Promise(f => setTimeout(f, 900))
      mostrar()
    }
    primeira = false
  } catch {
    $('aviso').hidden = false
    vel.apontar(0); esc.apontar(0)
    estrada.ritmo = 0
  }
}

// ---------------------------------------------------------------- projetos

const elemento = (nome, texto = '') => Object.assign(document.createElement(nome), { textContent: texto })
const quilometros = n => n < 5e4 ? '< 0,1' : numero(n / 1e6, n < 1e7 ? 1 : 0)
const LINHAS = 8                                          // o resto só aparece quando se pede

function encher(placa, lista, maior, vazio) {
  const botao = placa.querySelector('button'), todas = placa.classList.contains('todas')
  const linhas = lista.slice(0, todas ? undefined : LINHAS).map(p => {
    const li = elemento('li'), km = elemento('b', `${quilometros(p.tokens)} `), barra = elemento('i')
    const sessoes = p.sessoes > 1 ? `${numero(p.sessoes)} sessões, a última a` : 'Última vez a'
    km.append(elemento('small', 'km'))
    barra.style.setProperty('--parte', (p.tokens / maior).toFixed(4))
    li.classList.toggle('a-andar', p.aAndar)
    li.append(elemento('strong', p.nome), km, elemento('small', p.aAndar ? 'A andar agora' : `${sessoes} ${diaPorExtenso(p.ultimo)}`), barra)
    return li
  })
  placa.querySelector('ol').replaceChildren(...(linhas.length ? linhas : [elemento('li', vazio)]))
  botao.hidden = lista.length <= LINHAS
  botao.textContent = todas ? 'Ver menos' : `Ver mais ${lista.length - LINHAS}`
  botao.setAttribute('aria-expanded', String(todas))
}

let mostrados = ''
function mostrarProjetos() {
  if (!dados || aba() !== 'projetos') return
  const { projetos, soltas, total } = dados, novo = JSON.stringify([projetos, soltas])
  if (novo === mostrados) return
  mostrados = novo
  const maior = Math.max(1, projetos[0]?.tokens ?? 0, soltas[0]?.tokens ?? 0)
  encher($('placa-projetos'), projetos, maior, 'Ainda não há projetos')
  encher($('placa-soltas'), soltas, maior, 'Não há nenhuma')
  // O Claude Code apaga os registos antigos: esses tokens contam no total, mas já não se sabe de onde são.
  const perdidos = total - [...projetos, ...soltas].reduce((s, p) => s + p.tokens, 0)
  $('apagados').textContent = perdidos >= 5e4 ? `. Há mais ${quilometros(perdidos)} km de conversas que o Claude Code já apagou.` : ''
}
for (const id of ['placa-projetos', 'placa-soltas']) $(id).querySelector('button').addEventListener('click', () => {
  $(id).classList.toggle('todas')
  mostrados = ''
  mostrarProjetos()
})

// ---------------------------------------------------------------- cidade

const terreno = $('terreno'), cidade = new Cidade(terreno, quieto)
const mil = n => n < 1e6 ? `${numero(n / 1e3)} mil` : milhoes(n)
const duracao = min => min < 60 ? `${Math.floor(min)} min` : `${Math.floor(min / 60)} h ${Math.floor(min % 60)} min`

function mostrarCidade() {
  if (!dados || aba() !== 'cidade') return
  cidade.dados(dados)
  if (quieto) cidade.acabar()
  contarCidade()
}
let contado = ''
function contarCidade() {
  if (!dados) return
  const { energia: e, postos, planta, dia } = cidade
  const luz = e.guardados / e.gasto
  const novo = [Math.round(e.guardados / 1e4), postos, planta.lotes.size, dia, e.cabem].join()
  if (novo === contado) return
  contado = novo
  $('reserva').style.setProperty('--parte', (e.guardados / e.cabem).toFixed(4))
  $('autonomia').textContent = luz >= 1 ? `Dá luz à cidade durante ${duracao(luz)}` : 'Vazio: a cidade fica às escuras até o Claude trabalhar'
  $('guardados').textContent = `${milhoes(e.guardados)} de ${milhoes(e.cabem)}`
  $('gasto').textContent = `${mil(e.gasto)} por minuto`
  $('blocos').textContent = numero(postos)
  $('predios').textContent = numero([...planta.lotes.values()].filter(l => l.feitos).length)
  $('data').hidden = !dia
  if (dia) $('data').textContent = diaPorExtenso(dia)
  else terreno.setAttribute('aria-label', `Uma cidade com ${numero(postos)} blocos. Usa as setas para a percorrer, + e − para aproximar e afastar.`)
}

function apontarCidade(e) {
  const p = e && cidade.procurar(e.offsetX, e.offsetY), t = $('etiqueta')
  t.hidden = !p
  if (!p) return
  const { o } = p
  const [nome, resto] = o === 'armazem' ? ['Armazém de tokens', 'Enche quando o Claude trabalha']
    : o === 'central' ? ['Central elétrica', 'Gasta tokens para dar luz à cidade']
    : [o.dono.nome, `${numero(o.dono.blocos)} ${o.dono.blocos === 1 ? 'bloco' : 'blocos'}${o.dono.lotes.length > 1 ? ` em ${o.dono.lotes.length} prédios` : ''}`]
  t.replaceChildren(elemento('strong', nome), resto)
  const meia = t.offsetWidth / 2 + 8
  t.style.left = `${Math.min(innerWidth - meia, Math.max(meia, p.x))}px`
  t.style.top = `${Math.max(t.offsetHeight + 12, p.y - 8)}px`
}

const dedos = new Map()                                   // um dedo arrasta, dois aproximam
terreno.addEventListener('pointerdown', e => {
  terreno.setPointerCapture(e.pointerId)
  dedos.set(e.pointerId, [e.offsetX, e.offsetY])
  apontarCidade(e)
})
terreno.addEventListener('pointermove', e => {
  const antes = dedos.get(e.pointerId)
  if (!antes) return apontarCidade(e)
  const agora = [e.offsetX, e.offsetY], outro = [...dedos].find(([id]) => id !== e.pointerId)?.[1]
  if (outro) {
    const longe = p => Math.max(20, Math.hypot(p[0] - outro[0], p[1] - outro[1]))
    cidade.aproximar(longe(agora) / longe(antes), (agora[0] + outro[0]) / 2, (agora[1] + outro[1]) / 2)
  } else if (Math.hypot(agora[0] - antes[0], agora[1] - antes[1]) < 1) return
  else cidade.arrastar(agora[0] - antes[0], agora[1] - antes[1])
  dedos.set(e.pointerId, agora)
  apontarCidade(null)
})
for (const fim of ['pointerup', 'pointercancel']) terreno.addEventListener(fim, e => dedos.delete(e.pointerId))
terreno.addEventListener('pointerleave', () => apontarCidade(null))
terreno.addEventListener('wheel', e => {
  e.preventDefault()
  cidade.aproximar(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * .004), e.offsetX, e.offsetY)
  apontarCidade(null)
}, { passive: false })
terreno.addEventListener('keydown', e => {
  const anda = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]
  const vezes = { '+': 1.25, '=': 1.25, '-': .8 }[e.key]
  if ((!anda && !vezes) || e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  anda ? cidade.arrastar(...anda) : cidade.aproximar(vezes)
})
$('crescer').addEventListener('click', () => cidade.crescer())
$('perto').addEventListener('click', () => cidade.aproximar(1.4))
$('longe').addEventListener('click', () => cidade.aproximar(1 / 1.4))
$('tudo').addEventListener('click', () => cidade.enquadrar())
new ResizeObserver(() => cidade.medir()).observe(terreno)

// ---------------------------------------------------------------- som do motor

const motor = {
  som: null,
  ligar() {
    const c = new AudioContext(), saida = c.createGain(), filtro = c.createBiquadFilter()
    filtro.type = 'lowpass'
    saida.gain.value = 0
    filtro.connect(saida).connect(c.destination)
    const vozes = [1, 2.01, .5].map((vezes, i) => {
      const o = c.createOscillator(), g = c.createGain()
      o.type = i === 2 ? 'triangle' : 'sawtooth'
      g.gain.value = [.5, .22, .7][i]
      o.connect(g).connect(filtro)
      o.start()
      return { o, vezes }
    })
    this.som = { c, saida, filtro, vozes }
    saida.gain.setTargetAtTime(.07, c.currentTime, .3)
  },
  desligar() {
    const { c, saida } = this.som
    saida.gain.setTargetAtTime(0, c.currentTime, .12)
    setTimeout(() => c.close(), 700)
    this.som = null
  },
  acelerar(m) {
    const { c, filtro, vozes } = this.som, f = 42 + 78 * Math.sqrt(Math.min(m, 10) / 10)
    for (const { o, vezes } of vozes) o.frequency.setTargetAtTime(f * vezes, c.currentTime, .25)
    filtro.frequency.setTargetAtTime(180 + m * 130, c.currentTime, .25)
  },
}
function estrondo() {
  if (!motor.som) return
  const { c } = motor.som, dura = .9, ruido = c.createBuffer(1, c.sampleRate * dura, c.sampleRate), d = ruido.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4
  const f = c.createBufferSource(), filtro = c.createBiquadFilter(), g = c.createGain()
  f.buffer = ruido
  filtro.type = 'lowpass'
  filtro.frequency.setValueAtTime(3200, c.currentTime)
  filtro.frequency.exponentialRampToValueAtTime(140, c.currentTime + dura)
  g.gain.value = .5
  f.connect(filtro).connect(g).connect(c.destination)
  f.start()
}
$('som').addEventListener('click', () => {
  motor.som ? motor.desligar() : motor.ligar()
  $('som').setAttribute('aria-pressed', String(!!motor.som))
})

// ---------------------------------------------------------------- botões e prédios

$('zerar').addEventListener('click', () => {
  if (!dados) return
  parcial = { quando: Date.now(), total: dados.total }
  guardar('parcial', parcial)
  mostrar()
})
$('voltar').addEventListener('click', () => {
  parcial = null
  guardar('parcial', null)
  mostrar()
  $('zerar').focus()
})

function etiquetar(i) {
  const p = i === null ? null : estrada.predios[i], e = $('etiqueta')
  estrada.escolher(i)
  e.hidden = !p
  if (!p) return
  e.replaceChildren(Object.assign(document.createElement('strong'), { textContent: milhoes(p.tokens) }),
    `${diaPorExtenso(p.dia)}${p.eHoje ? ', hoje' : p.eRecorde ? ', o recorde' : ''}`)
  const meia = e.offsetWidth / 2 + 8
  e.style.left = `${Math.min(innerWidth - meia, Math.max(meia, p.x + p.l / 2))}px`
  e.style.top = `${Math.max(e.offsetHeight + 12, p.y - (p.eHoje ? 46 : 14))}px`
}
const cena = $('cena')
let escolhido = null
const escolher = i => { escolhido = i; etiquetar(i) }
for (const ev of ['pointermove', 'pointerdown']) cena.addEventListener(ev, e => { if (conducao.auto) escolher(estrada.procurar(e.offsetX, e.offsetY)) })
cena.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') escolher(null) })
cena.addEventListener('blur', () => escolher(null))
cena.addEventListener('keydown', e => {
  const n = estrada.predios.length, passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (!passo || !n || !e.shiftKey) return                 // sem Shift, as setas são para conduzir
  e.preventDefault()
  escolher(escolhido === null ? n - 1 : Math.min(n - 1, Math.max(0, escolhido + passo)))
  cena.setAttribute('aria-label', $('etiqueta').textContent)
})

// ---------------------------------------------------------------- andar

const hora = new URLSearchParams(location.search).get('hora')     // ?hora=18.5 mostra o céu dessa hora
if (hora !== null) estrada.agora = cidade.agora = () => { const d = new Date(); d.setHours(Math.floor(hora), (hora % 1) * 60); return d }

function medir() {
  const m = $('velocidade').getBoundingClientRect(), t = $('tablier').getBoundingClientRect()
  const c = cena.getBoundingClientRect()
  estrada.medir(m.left + m.width / 2 - c.left, aba() !== 'viagem' ? c.height : t.top - c.top, m.top - m.height * .045 - c.top)
  document.documentElement.style.setProperty('--horizonte', `${estrada.horizonte}px`)
  document.documentElement.style.setProperty('--volante', `${estrada.centro}px`)
  escolher(null)
}
function iluminar() {
  const noite = Math.min(1, Math.max(0, (4 - solEm(estrada.agora()).altura) / 10))
  document.documentElement.style.setProperty('--noite', noite.toFixed(2))
}
new ResizeObserver(medir).observe(cena)
iluminar()
setInterval(iluminar, 60_000)
medir()

// ---------------------------------------------------------------- conduzir

const TECLAS = {
  ArrowLeft: 'esquerda', KeyA: 'esquerda', ArrowRight: 'direita', KeyD: 'direita',
}
const AUSENTE = 10_000                                    // sem mexeres em nada, o piloto volta a pegar no volante
const comandos = {}
let mexeu = 0

function assumir() {
  if (conducao.auto) {
    conducao.assumir()
    conducao.recorde = ler('recorde') ?? 0
    escolher(null)
  }
  mexeu = performance.now()
  pontuar()
}
function largar() {
  for (const k in comandos) delete comandos[k]
  conducao.largar()
  pontuar()
}
let pontos = ''
function pontuar() {
  const c = conducao, novo = [c.auto, Math.round(c.v * 3.6), c.seguidos, c.recorde, c.batidas, !estrada.ritmo].join()
  if (novo === pontos) return
  pontos = novo
  $('piloto').setAttribute('aria-pressed', String(c.auto))
  $('jogo').hidden = c.auto
  document.body.classList.toggle('a-conduzir', !c.auto)
  if (c.auto) return
  $('kmh').textContent = Math.round(c.v * 3.6)
  $('parado').hidden = !!estrada.ritmo
  $('ultrapassados').textContent = c.seguidos
  $('melhor').textContent = c.recorde
  $('batidas').textContent = c.batidas
  if (c.recorde > (ler('recorde') ?? 0)) guardar('recorde', c.recorde)
}

addEventListener('keydown', e => {
  const acao = TECLAS[e.code]
  if (!acao || aba() !== 'viagem' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  comandos[acao] = true
  assumir()
})
addEventListener('keyup', e => { if (TECLAS[e.code]) delete comandos[TECLAS[e.code]] })
addEventListener('blur', largar)
document.addEventListener('visibilitychange', () => { if (document.hidden) largar() })
$('piloto').addEventListener('click', () => conducao.auto ? assumir() : largar())

// No telemóvel, ou com o rato: carrega no lado para onde queres ir.
cena.addEventListener('pointerdown', e => {
  if (conducao.auto) return
  cena.setPointerCapture(e.pointerId)
  virarPara(e)
})
cena.addEventListener('pointermove', e => { if (!conducao.auto && e.buttons) virarPara(e) })
for (const fim of ['pointerup', 'pointercancel']) cena.addEventListener(fim, () => { delete comandos.esquerda; delete comandos.direita })
function virarPara(e) {
  const direita = e.offsetX > estrada.centro
  comandos.direita = direita
  comandos.esquerda = !direita
  mexeu = performance.now()
}

function mudarAba() {
  const qual = aba(), fora = qual !== 'viagem'
  document.body.classList.toggle('outra-aba', fora)
  $('projetos').hidden = qual !== 'projetos'
  $('cidade').hidden = qual !== 'cidade'
  $('mundo').inert = $('tablier').inert = fora
  for (const a of $('abas').children) {
    if (a.hash === `#${qual}`) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  medir()                                                 // sem tablier, a estrada vai até ao fundo
  if (!fora) return
  largar()
  mostrarProjetos()
  cidade.medir()
  mostrarCidade()
  $(qual === 'cidade' ? 'terreno' : 'projetos').focus({ preventScroll: true })     // para as setas funcionarem logo
}
addEventListener('hashchange', mudarAba)
mudarAba()

let antes = performance.now(), lentos = 0, pintado = 0, inclinado = ''
function quadro(agora) {
  const passou = agora - antes, dt = Math.min(.05, passou / 1000), c = conducao
  antes = agora
  if (aba() === 'cidade') {                               // a estrada fica tapada: só se trata da cidade
    if (!quieto) cidade.andar(dt)
    if (!quieto || cidade.mudou || agora - pintado > 500) {
      cidade.desenhar()
      pintado = agora
      contarCidade()
    }
    requestAnimationFrame(quadro)
    return
  }
  if (Object.values(comandos).some(Boolean)) mexeu = agora
  else if (!c.auto && agora - mexeu > AUSENTE) largar()

  // Parado só pisca a luz do recorde: não vale a pena pintar 60 vezes por segundo.
  const parado = c.auto && (quieto || (!c.v && !estrada.ritmo))
  if (!(parado && quieto) && estrada.andar(dt, comandos)) estrondo()
  if (!parado || agora - pintado > 100) {
    const t = performance.now()
    estrada.desenhar(agora / 1000)
    pintado = agora
    // Se o PC não acompanha, baixa a nitidez da paisagem. Os mostradores ficam na mesma.
    lentos = performance.now() - t > 14 || (passou > 28 && passou < 250) ? lentos + 1 : Math.max(0, lentos - 1)
    if (lentos > 60 && estrada.nitidez > .6) {
      estrada.nitidez = Math.max(.6, estrada.nitidez * .8)
      lentos = 0
      medir()
    }
  }

  const abana = quieto ? 0 : c.tremor ** 2 * 16 + (c.tremor > 0 && c.tremor < .2 ? 1.5 : 0)
  const tomba = quieto ? 0 : -c.volante * Math.min(1, c.v / 30) * .7
  const jeito = abana || Math.abs(tomba) > .004
    ? `translate(${((Math.random() - .5) * abana).toFixed(1)}px,${((Math.random() - .5) * abana).toFixed(1)}px) rotate(${tomba.toFixed(3)}deg) scale(${(1 + Math.abs(tomba) * .03 + abana * .002).toFixed(4)})`
    : 'none'
  if (jeito !== inclinado) $('mundo').style.transform = inclinado = jeito
  $('volante').style.transform = `rotate(${(c.volante * 75).toFixed(1)}deg)`
  pontuar()
  if (motor.som) motor.acelerar(c.v * .06)
  for (const m of [vel, esc, dep]) m.mexer(dt)
  requestAnimationFrame(quadro)
}
requestAnimationFrame(quadro)

for (;;) {
  if (!document.hidden) await atualizar()
  await new Promise(f => setTimeout(f, 3000))
}
