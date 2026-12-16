// O que se vê pelo para-brisas. 1 milhão de tokens = 1 km, por isso 1000 tokens = 1 metro.
// A cidade ao fundo é o gráfico: um prédio por dia, com a altura do que se gastou nesse dia.

import { acaso, sementeDe } from './planta.js'

const LISBOA = { lat: 38.72, lon: -9.14 }
const ALTURA_OLHOS = 1.35
const MEIA_ESTRADA = 6.2
// Do que são feitas as fachadas, de dia: vidro azulado, pedra, tijolo, betão branco e vidro escuro.
const MATERIAIS = [[112, 138, 168], [178, 162, 138], [152, 98, 80], [206, 207, 204], [66, 76, 94], [112, 138, 168]]
const CORES = [[176, 44, 36], [204, 208, 206], [42, 88, 134], [98, 108, 62], [214, 164, 66]]
const PERTO = 3
const RENTE = .4             // o mais perto do olho que um carro ainda se desenha
const LONGE = 900
const FUNDO = .06            // quanto fundo têm os prédios da cidade, em fração do caminho até ao ponto de fuga

// ---------------------------------------------------------------- carro em 3D
// Metros: x para a direita, y para cima, z para a frente, com a traseira em z = 0.

// Oito cantos: os quatro de baixo e os quatro de cima, que podem ser mais estreitos (um tejadilho).
const solido = ([a0, a1, b0, b1, y0], [c0, c1, d0, d1, y1]) =>
  [[a0, y0, b0], [a1, y0, b0], [c1, y1, d0], [c0, y1, d0], [a0, y0, b1], [a1, y0, b1], [c1, y1, d1], [c0, y1, d1]]
const LADOS = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5], [3, 2, 6, 7], [0, 1, 5, 4]]   // trás, frente, lados, cima, baixo
const menos = (a, b) => a.map((v, i) => v - b[i])
function peca(v, cores) {
  const centro = v.reduce((s, q) => s.map((a, j) => a + q[j] / 8), [0, 0, 0])
  return {
    v, faces: LADOS.map((i, f) => {
      const a = menos(v[i[1]], v[i[0]]), b = menos(v[i[3]], v[i[0]])
      let normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const fora = menos(v[i[0]], centro), d = Math.hypot(...normal) || 1
      if (normal[0] * fora[0] + normal[1] * fora[1] + normal[2] * fora[2] < 0) normal = normal.map(k => -k)
      return { i, normal: normal.map(k => k / d), cor: cores[f] }
    }),
  }
}
const MEIO = [0, .75, 2.1]                                // à volta daqui é que roda quando voa
const LUZ = (() => { const l = [-.35, .85, -.4], d = Math.hypot(...l); return l.map(v => v / d) })()
const CARRO = [
  ...[.78, 3.4].flatMap(z => [-1, 1].map(s => peca(solido([s * .52, s * .86, z - .33, z + .33, 0], [s * .52, s * .86, z - .33, z + .33, .62]), Array(6).fill('roda')))),
  peca(solido([-.9, .9, 0, 4.2, .3], [-.9, .9, 0, 4.2, .95]), ['corpo', 'corpo', 'corpo', 'corpo', 'corpo', 'baixo']),
  peca(solido([-.82, .82, .95, 3.05, .95], [-.68, .68, 1.4, 2.6, 1.42]), ['vidro', 'vidro', 'vidro', 'vidro', 'corpo', 'corpo']),
  peca(solido([-.28, .28, 1.65, 2.15, 1.42], [-.28, .28, 1.65, 2.15, 1.54]), Array(6).fill('luz')),   // sessão do Claude
]
const CORPO = CARRO[4]
const plano = (x0, x1, y0, y1) => [[x0, y0, -.02], [x1, y0, -.02], [x1, y1, -.02], [x0, y1, -.02]]
const TRASEIRA = [
  [plano(-.92, .92, .3, .44), [26, 29, 32]], [plano(-.25, .25, .5, .62), [233, 235, 228]],
  [plano(-.84, -.56, .7, .86), [255, 59, 37]], [plano(.56, .84, .7, .86), [255, 59, 37]],
]

// ---------------------------------------------------------------- cor

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
export const misturar = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const rgb = (c, a = 1) => `rgb(${c.map(Math.round).join(' ')} / ${a})`

// Cores do céu pela altura do sol, em graus. `luz` é quanto as luzes da rua estão acesas.
const CEUS = [
  { sol: -16, cima: '#081229', meio: '#13264f', fundo: '#31456f', predio: '#0b142b', serra: '#16223f', chao: '#0c1518', asfalto: '#1a1e26', luz: 1 },
  { sol: -7, cima: '#122450', meio: '#345088', fundo: '#c58d86', predio: '#141d38', serra: '#2a3557', chao: '#131d1f', asfalto: '#22262e', luz: 1 },
  { sol: -1, cima: '#2c4f86', meio: '#b98a92', fundo: '#ffb36b', predio: '#2b2c46', serra: '#5d5570', chao: '#26302a', asfalto: '#33353b', luz: .8 },
  { sol: 7, cima: '#3f7fbd', meio: '#a9c6d2', fundo: '#ffe0ac', predio: '#5c6478', serra: '#8d93a0', chao: '#566a44', asfalto: '#4b4d51', luz: .1 },
  { sol: 22, cima: '#2f7fc4', meio: '#83bce2', fundo: '#dcedf0', predio: '#64809a', serra: '#93aebd', chao: '#6d8a4e', asfalto: '#5a5d61', luz: 0 },
].map(c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'string' ? hex(v) : v])))

export function ceuPara(sol) {
  if (sol <= CEUS[0].sol) return CEUS[0]
  for (let i = 1; i < CEUS.length; i++) {
    const a = CEUS[i - 1], b = CEUS[i]
    if (sol > b.sol) continue
    const t = (sol - a.sol) / (b.sol - a.sol)
    return Object.fromEntries(Object.keys(a).map(k =>
      [k, Array.isArray(a[k]) ? misturar(a[k], b[k], t) : a[k] + (b[k] - a[k]) * t]))
  }
  return CEUS.at(-1)
}

/** Altura do sol em Lisboa e em que parte do dia vai: -1 ao nascer, 0 ao meio-dia, 1 ao pôr. */
export function solEm(d) {
  const r = Math.PI / 180
  const doAno = (d - new Date(d.getFullYear(), 0, 1)) / 864e5
  const decl = -23.44 * Math.cos(2 * Math.PI * (doAno + 10) / 365.25) * r
  const meioDia = 12 - LISBOA.lon / 15 - d.getTimezoneOffset() / 60
  const h = ((d.getHours() + d.getMinutes() / 60 - meioDia) * 15 + 540) % 360 - 180
  const altura = Math.asin(Math.sin(LISBOA.lat * r) * Math.sin(decl)
    + Math.cos(LISBOA.lat * r) * Math.cos(decl) * Math.cos(h * r)) / r
  return { altura, volta: h / 90 }
}

export function brilho(cor, tamanho = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = tamanho
  const x = c.getContext('2d'), m = tamanho / 2
  const g = x.createRadialGradient(m, m, 0, m, m, m)
  for (const [t, a] of [[0, 1], [.07, .7], [.16, .3], [.32, .11], [.55, .035], [.8, .008], [1, 0]]) g.addColorStop(t, rgb(cor, a))
  x.fillStyle = g
  x.fillRect(0, 0, tamanho, tamanho)
  return c
}

export class Estrada {
  constructor(tela, fundo, conducao) {
    this.conducao = conducao
    this.tela = tela
    this.x = tela.getContext('2d')
    this.fundo = fundo        // o céu e a cidade: só se pintam quando mudam
    this.nitidez = Math.min(devicePixelRatio || 1, 1.5)
    this.dias = []
    this.hojeDia = ''
    this.alvo = 0             // metros segundo o contador
    this.posicao = 0          // o mesmo, mas a andar sem saltos: diz quando passa cada quilómetro
    this.percurso = 0         // o que a paisagem já andou, também quando és tu a conduzir
    this.marcos = []          // { em, km }
    this.ritmo = 0            // a velocidade dos tokens, em metros por segundo
    this.outros = 0           // outras sessões a andar
    this.curva = 0
    this.placa = null         // { nome, km }
    this.escolhido = -1
    this.predios = []
    this.quente = brilho([255, 196, 120])
    this.vermelho = brilho([255, 60, 40])
    this.agora = () => new Date()
    this.medir()
  }

  /** `centro` é o x do volante, `tablier` o y onde ele começa e `topo` o do mostrador grande. */
  medir(centro, tablier, topo) {
    this.L = this.fundo.clientWidth
    this.A = this.fundo.clientHeight
    this.centro = centro ?? this.L / 2
    this.tablier = Math.min(tablier ?? this.A, this.A)
    this.horizonte = Math.max(60, Math.round(Math.min(this.tablier, topo ?? this.A) * .76))
    this.foco = Math.max(this.L * .42, this.A * .8)
    this.perto = Math.min(PERTO, ALTURA_OLHOS * this.foco / (this.A - this.horizonte + 1))   // o chão vai até ao fundo do ecrã
    // A estrada mais larga, a que custa mais a pintar, fica tapada pelo tablier: a tela da frente acaba
    // um pouco abaixo dele, com folga para os cantos redondos e para o mundo inclinar nas curvas.
    this.fim = Math.min(this.A, this.tablier + 64)
    this.tela.style.height = `${this.fim}px`
    for (const [c, alto] of [[this.tela, this.fim], [this.fundo, this.A]]) {
      c.width = Math.round(this.L * this.nitidez)
      c.height = Math.round(alto * this.nitidez)
      c.getContext('2d').setTransform(this.nitidez, 0, 0, this.nitidez, 0, 0)
    }
    this.pintarFundo()
  }

  dados({ dias, dia, total, porMinuto, aAndar, placa }) {
    const mudou = dia !== this.hojeDia || dias.length !== this.dias.length
      || Math.abs((dias.at(-1)?.[1] ?? 0) - (this.dias.at(-1)?.[1] ?? 0)) > 2e6
    this.alvo = total / 1000
    if (!this.posicao) this.posicao = this.percurso = this.alvo
    this.ritmo = porMinuto / 1000 / 60
    this.outros = Math.max(0, Math.min(aAndar - 1, 5))
    this.placa = placa
    if (mudou) {
      this.dias = dias
      this.hojeDia = dia
      this.pintarFundo()
    }
  }

  // -------------------------------------------------------------- céu e cidade

  pintarFundo() {
    const x = this.fundo.getContext('2d'), { L, horizonte: H } = this
    const { altura, volta } = solEm(this.agora())
    const ceu = this.ceu = ceuPara(altura)
    this.solX = L / 2 + volta * L * .38
    this.minuto = Math.floor(this.agora() / 6e4)

    const g = x.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, rgb(ceu.cima)); g.addColorStop(.55, rgb(ceu.meio)); g.addColorStop(1, rgb(ceu.fundo))
    x.fillStyle = g
    x.fillRect(0, 0, L, H + 1)

    if (altura < -5) {
      const r = acaso(11), forca = Math.min(1, (-altura - 5) / 8)
      for (let i = 0; i < L / 5; i++) {
        const y = r() ** 1.5 * H * .85
        x.fillStyle = `rgb(255 250 235 / ${(forca * (.25 + r() * .7) * (1 - y / H)).toFixed(3)})`
        const t = r() < .06 ? 1.9 : 1.1
        x.fillRect(r() * L, y, t, t)
      }
      this.lua(x, L * .16, H * .24, Math.max(15, H * .05))
    } else if (altura > -4) {
      const sx = this.solX, sy = H - Math.max(-2, altura) / 75 * H * 1.35, raio = Math.max(16, H * .055)
      const b = x.createRadialGradient(sx, sy, 0, sx, sy, H * .9)
      b.addColorStop(0, 'rgb(255 244 214 / .85)'); b.addColorStop(.12, 'rgb(255 226 170 / .38)'); b.addColorStop(1, 'rgb(255 220 160 / 0)')
      x.fillStyle = b
      x.fillRect(0, 0, L, H)
      x.fillStyle = '#fff8e2'
      x.beginPath(); x.arc(sx, sy, raio, 0, 7); x.fill()
    }
    this.nuvens(x, ceu)

    x.fillStyle = rgb(ceu.serra)
    x.beginPath(); x.moveTo(0, H + 2)
    for (let i = 0; i <= L + 8; i += 8) {
      x.lineTo(i, H - H * (.07 + .045 * Math.sin(i / 210 + 1) + .025 * Math.sin(i / 83) + .008 * Math.sin(i / 23)))
    }
    x.lineTo(L, H + 2); x.fill()

    this.cidade(x, ceu)

    const n = x.createLinearGradient(0, H * .8, 0, H)
    n.addColorStop(0, rgb(ceu.fundo, 0)); n.addColorStop(1, rgb(ceu.fundo, .34))
    x.fillStyle = n
    x.fillRect(0, H * .8, L, H * .2)

    const c = x.createLinearGradient(0, H, 0, this.A)
    c.addColorStop(0, rgb(misturar(ceu.chao, ceu.fundo, .35))); c.addColorStop(.25, rgb(ceu.chao)); c.addColorStop(1, rgb(misturar(ceu.chao, [0, 0, 0], .35)))
    x.fillStyle = c
    x.fillRect(0, H, L, this.A - H)

    // A névoa depende da distância, e a distância só depende da altura no ecrã.
    const tinta = (cor, alfa = 1) => {
      const t = this.x.createLinearGradient(0, H, 0, this.A)
      for (const p of [0, .01, .025, .05, .1, .2, .4, 1]) {
        const z = ALTURA_OLHOS * this.foco / Math.max(1, p * (this.A - H))
        t.addColorStop(p, rgb(misturar(cor, ceu.fundo, (1 - Math.exp(-z / 330)) * .75), alfa))
      }
      return t
    }
    this.tintas = {
      berma: tinta(misturar(ceu.asfalto, ceu.chao, .3)), asfalto: tinta(ceu.asfalto),
      risca: tinta([236, 234, 222], ceu.luz > .5 ? .72 : .92),
    }
  }

  lua(x, cx, cy, r) {
    const b = x.createRadialGradient(cx, cy, r * .5, cx, cy, r * 6)
    for (const [t, a] of [[0, .3], [.2, .14], [.45, .045], [.75, .01], [1, 0]]) b.addColorStop(t, `rgb(214 226 255 / ${a})`)
    x.fillStyle = b
    x.fillRect(cx - r * 6, cy - r * 6, r * 12, r * 12)
    x.fillStyle = '#eef0e4'
    x.beginPath()
    x.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2)
    x.ellipse(cx, cy, r * .45, r, 0, Math.PI / 2, -Math.PI / 2, true)
    x.fill()
  }

  nuvens(x, ceu) {
    const { L, horizonte: H } = this, r = acaso(5), dia = ceu.luz < .5
    const nuvem = brilho(misturar(ceu.fundo, [255, 255, 255], dia ? .6 : .05))
    x.save()
    for (let i = 0; i < 8; i++) {
      const cx = r() * L, cy = H * (.14 + r() * .48), w = L * (.07 + r() * .1)
      x.globalAlpha = dia ? .8 : .32
      for (let k = 0; k < 7; k++) {
        const l = w * (1.2 + r() * 1.6), a = H * (.05 + r() * .07)
        x.drawImage(nuvem, cx + (r() - .5) * w * 1.7 - l / 2, cy + (r() - .5) * H * .025 - a / 2, l, a)
      }
    }
    x.restore()
  }

  cidade(x, ceu) {
    const { L, horizonte: H } = this
    this.predios = []
    if (!this.dias.length) return
    const margem = Math.max(12, L * .025)
    const dias = this.dias.slice(-Math.max(14, Math.floor((L - 2 * margem) / 11)))
    const passo = Math.min((L - 2 * margem) / dias.length, 62)
    const inicio = (L - passo * dias.length) / 2
    const recorde = Math.max(...this.dias.map(d => d[1]))

    dias.forEach(([dia, tokens], i) => {
      const px = Math.round(inicio + i * passo), pl = Math.max(3, Math.round(passo - Math.min(5, passo * .14)))
      const pa = Math.max(4, Math.round(tokens / recorde * H * .66))
      const r = acaso(sementeDe(dia) + 3), material = Math.floor(r() * MATERIAIS.length), estilo = r(), recua = r()
      const p = { dia, tokens, x: px, y: H - pa, l: pl, a: pa, eHoje: dia === this.hojeDia, eRecorde: tokens === recorde, escolhido: i === this.escolhido, material, estilo: estilo < .55 ? 'grelha' : estilo < .8 ? 'faixas' : 'colunas' }
      // Os mais altos às vezes têm o topo mais estreito. A altura não muda, que é ela que diz quanto se gastou.
      const topo = pa > H * .26 && pl > 14 && recua < .5 && !p.eHoje ? Math.round(pa * (.12 + recua * .2)) : 0, dentro = Math.round(pl * .16)
      p.partes = topo ? [{ x: px, l: pl, y: H - pa + topo, ate: H }, { x: px + dentro, l: pl - 2 * dentro, y: H - pa, ate: H - pa + topo }] : [{ x: px, l: pl, y: H - pa, ate: H }]
      this.predios.push(p)
    })
    // Em 3D, com um só ponto de fuga ao fundo da estrada: primeiro as paredes de lado, que ficam para trás,
    // das que estão mais longe do meio para as mais perto, e depois as fachadas, todas à mesma distância.
    const vx = this.centro ?? L / 2
    for (const p of [...this.predios].sort((a, b) => Math.abs(b.x + b.l / 2 - vx) - Math.abs(a.x + a.l / 2 - vx))) this.parede(x, p, ceu, vx)
    for (const p of this.predios) this.fachada(x, p, ceu, vx)
  }

  /** A grelha das janelas de um prédio: em quadrados, em faixas deitadas ou em colunas. */
  janelas(p) {
    const jl = p.l > 24 ? 4 : 3, ja = p.l > 24 ? 5 : 4
    const [l, a, px, py] = p.estilo === 'faixas' ? [jl + 2, ja, jl + 2, ja + 4] : p.estilo === 'colunas' ? [jl, ja + 3, jl + 3, ja + 3] : [jl, ja, jl + 3, ja + 4]
    const colunas = Math.floor((p.l - 4 + px - l) / px)
    return { l, a, px, py, colunas, folga: (p.l - (colunas - 1) * px - l) / 2 }
  }

  corDaJanela(x, r, p, acesa) {
    const sorte = r(), tom = r(), ligada = p.escolhido || sorte < (p.eHoje ? .85 : .42)
    if (ligada && acesa > .05) x.fillStyle = tom < .75 ? `rgb(255 ${196 + tom * 40} ${110 + tom * 60} / ${(p.escolhido ? 1 : (.45 + tom * .5) * acesa).toFixed(2)})` : `rgb(190 220 255 / ${(.6 * acesa).toFixed(2)})`
    else x.fillStyle = acesa > .5 ? 'rgb(255 255 255 / .035)' : `rgb(225 242 250 / ${p.escolhido ? .75 : .16 + sorte * .22})`
  }

  /** A cor da fachada: o material de dia, e à noite todos ficam escuros como o céu. */
  corpo(p, ceu) {
    const base = misturar(ceu.predio, MATERIAIS[p.material], (1 - ceu.luz) * .7)
    return misturar(base, ceu.fundo, p.escolhido ? .22 : .04 + acaso(sementeDe(p.dia))() * .09)
  }

  /** A parede de lado que se vê: a direita nos prédios à esquerda da estrada e a esquerda nos da direita. */
  parede(x, p, ceu, vx) {
    for (const parte of [...p.partes].reverse()) this.lado(x, p, parte, ceu, vx)
  }

  lado(x, p, { x: qx, l: ql, y: qy }, ceu, vx) {
    const H = this.horizonte, esquerda = qx + ql <= vx
    if (!esquerda && qx < vx) return                           // o que está mesmo ao fundo da estrada não mostra lados
    const xe = esquerda ? qx + ql : qx
    // Um ponto da aresta da frente, a uma altura y, levado uma parte t do caminho para o fundo.
    const aoFundo = (y, t) => [xe + (vx - xe) * FUNDO * t, y + (H - y) * FUNDO * t]
    const [bx, by] = aoFundo(qy, 1)
    if (Math.abs(bx - xe) < .6) return
    const dia = 1 - ceu.luz, deFrente = esquerda ? this.solX > xe : this.solX < xe
    const corpo = this.corpo(p, ceu), cor = misturar(corpo, [0, 0, 0], dia * (deFrente ? .1 : .34) + (1 - dia) * .28)
    const g = x.createLinearGradient(xe, 0, bx, 0)
    g.addColorStop(0, rgb(cor)); g.addColorStop(1, rgb(misturar(cor, [0, 0, 0], .25)))
    x.fillStyle = g
    x.beginPath(); x.moveTo(xe, qy); x.lineTo(bx, by); x.lineTo(bx, H); x.lineTo(xe, H); x.fill()
    x.fillStyle = rgb(misturar(corpo, [255, 255, 255], .12 * dia + .04))       // a aresta do telhado
    x.beginPath(); x.moveTo(xe, qy); x.lineTo(bx, by); x.lineTo(bx, by + 1.2); x.lineTo(xe, qy + 1.2); x.fill()

    const j = this.janelas(p), colunas = Math.floor(Math.abs(bx - xe) / (p.estilo === 'faixas' ? 4 : 6))
    if (!colunas) return
    const r = acaso(sementeDe(p.dia) + 7), largo = p.estilo === 'faixas' ? 1 : .55
    for (let y = qy + 6; y < H - 6; y += j.py) {
      for (let c = 0; c < colunas; c++) {
        const t0 = (c + .25) / colunas, t1 = (c + .25 + largo) / colunas
        this.corDaJanela(x, r, p, ceu.luz)
        const q = [aoFundo(y, t0), aoFundo(y, t1), aoFundo(y + j.a, t1), aoFundo(y + j.a, t0)]
        x.beginPath(); x.moveTo(...q[0]); for (const v of q.slice(1)) x.lineTo(...v); x.fill()
      }
    }
  }

  fachada(x, p, ceu, vx) {
    const H = this.horizonte, r = acaso(sementeDe(p.dia)), corpo = this.corpo(p, ceu)
    r()                                                       // o primeiro número já foi para a cor
    const j = this.janelas(p), topo = p.partes.at(-1)
    for (const q of p.partes) {
      const face = x.createLinearGradient(q.x, 0, q.x + q.l, 0)
      face.addColorStop(0, rgb(misturar(corpo, [255, 255, 255], .07))); face.addColorStop(.7, rgb(corpo)); face.addColorStop(1, rgb(misturar(corpo, [0, 0, 0], .22)))
      x.fillStyle = face
      x.fillRect(q.x, q.y, q.l, q.ate - q.y)
      x.fillStyle = rgb(misturar(corpo, [255, 255, 255], .14 * (1 - ceu.luz) + .05))    // o parapeito
      x.fillRect(q.x, q.y, q.l, 1.5)
    }

    // O telhado é só feitio, e é baixo para não mexer na leitura das alturas. Também tem fundo.
    if (topo.l > 12 && p.a > 24 && !p.eHoje) {
      const { x: px, y: py, l: pl } = topo, feitio = r(), caixa = (a, l, alto) => this.caixinha(x, px + pl * a, py, pl * l, alto, corpo, ceu, vx)
      if (feitio < .3) caixa(.28, .4, 4)
      else if (feitio < .5) { x.fillStyle = rgb(corpo); x.fillRect(px + pl * .5, py - 11, 1.5, 11) }
      else if (feitio < .72) { caixa(.15, .2, 3); caixa(.6, .22, 5) }
      else this.deposito(x, px + pl * .62, py, Math.min(9, pl * .22), corpo, ceu)
    }

    // As janelas seguem uma grelha só, para ficarem alinhadas no topo mais estreito.
    for (const q of p.partes) {
      for (let y = p.y + 6; y < H - 6; y += j.py) {
        if (y < q.y + 5 || y + j.a > q.ate - (q.ate < H ? 2 : 0)) continue
        for (let c = 0; c < j.colunas; c++) {
          const wx = p.x + j.folga + c * j.px
          if (wx < q.x + 2 || wx + j.l > q.x + q.l - 2) continue
          this.corDaJanela(x, r, p, ceu.luz)
          x.fillRect(wx, y, j.l, j.a)
        }
      }
    }
    if (p.eHoje) this.grua(x, p, ceu)
  }

  /** Uma caixa no telhado (casa das máquinas), com a parede de lado virada para o meio. */
  caixinha(x, cx, chao, l, alto, corpo, ceu, vx) {
    const H = this.horizonte, esquerda = cx + l <= vx, xe = esquerda ? cx + l : cx
    if (esquerda || cx >= vx) {
      const t = FUNDO * .35, bx = xe + (vx - xe) * t, topo = chao - alto
      x.fillStyle = rgb(misturar(corpo, [0, 0, 0], .3))
      x.beginPath(); x.moveTo(xe, topo); x.lineTo(bx, topo + (H - topo) * t); x.lineTo(bx, chao); x.lineTo(xe, chao); x.fill()
    }
    x.fillStyle = rgb(corpo)
    x.fillRect(cx, chao - alto, l, alto)
  }

  /** Um depósito de água redondo, em pernas, como nos telhados de Nova Iorque. */
  deposito(x, cx, chao, l, corpo, ceu) {
    const cor = misturar(corpo, [140, 100, 70], .35 * (1 - ceu.luz)), alto = l * 1.05, pernas = l * .45, topo = chao - pernas - alto
    x.fillStyle = rgb(misturar(cor, [0, 0, 0], .2))
    x.fillRect(cx + l * .12, chao - pernas, 1, pernas); x.fillRect(cx + l * .82, chao - pernas, 1, pernas)
    const g = x.createLinearGradient(cx, 0, cx + l, 0)
    g.addColorStop(0, rgb(misturar(cor, [255, 255, 255], .1))); g.addColorStop(.6, rgb(cor)); g.addColorStop(1, rgb(misturar(cor, [0, 0, 0], .3)))
    x.fillStyle = g
    x.fillRect(cx, topo, l, alto)
    x.beginPath(); x.moveTo(cx - .5, topo); x.lineTo(cx + l / 2, topo - l * .4); x.lineTo(cx + l + .5, topo); x.fill()      // o chapéu
  }

  // O prédio de hoje ainda está em obras.
  grua(x, p, ceu) {
    const a = Math.max(30, this.horizonte * .11), cx = p.x + p.l * .5, topo = p.y - a
    x.strokeStyle = rgb(misturar([240, 170, 60], ceu.predio, ceu.luz * .25))
    x.lineWidth = 2
    x.beginPath()
    x.moveTo(cx, p.y); x.lineTo(cx, topo - 6)
    x.moveTo(cx + 14, topo); x.lineTo(cx - 44, topo)
    x.stroke()
    x.lineWidth = 1
    x.beginPath()
    x.moveTo(cx, topo - 6); x.lineTo(cx - 40, topo); x.moveTo(cx, topo - 6); x.lineTo(cx + 13, topo)
    x.moveTo(cx - 34, topo); x.lineTo(cx - 34, topo + a * .45)
    x.stroke()
    x.fillStyle = x.strokeStyle
    x.fillRect(cx - 37, topo + a * .45, 6, 4)
    x.fillRect(cx + 9, topo, 6, 6)
  }

  /** O prédio debaixo do rato, ou null. */
  procurar(px, py) {
    if (py > this.horizonte + 10) return null
    const i = this.predios.findIndex(p => px >= p.x - 2 && px <= p.x + p.l + 2)
    return i >= 0 && py > this.predios[i].y - 60 ? i : null
  }

  escolher(i) {
    if (i === null) i = -1
    if (i === this.escolhido) return
    this.escolhido = i
    this.pintarFundo()
  }

  // -------------------------------------------------------------- estrada

  ponto(lado, z, altura = 0) {
    const e = this.foco / z
    return [this.centro + (lado - this.conducao.x + .35 + this.curva * z * z) * e, this.horizonte + (ALTURA_OLHOS - altura) * e, e]
  }

  // Uma superfície que segue a estrada toda, do horizonte até ao carro.
  tira(a, b, tinta) {
    const x = this.x, volta = []
    x.fillStyle = tinta
    x.beginPath()
    for (let z = LONGE; z > this.perto; z /= 1.22) {
      const p = this.ponto(a, z)
      x.lineTo(p[0], p[1])
      volta.push(this.ponto(b, z))
    }
    const p = this.ponto(a, this.perto), q = this.ponto(b, this.perto)
    x.lineTo(p[0], p[1]); x.lineTo(q[0], q[1])
    while (volta.length) { const v = volta.pop(); x.lineTo(v[0], v[1]) }
    x.fill()
  }

  faixa(a, b, z1, z2) {
    const x = this.x, p = this.ponto(a, z1), q = this.ponto(b, z1), r = this.ponto(b, z2), s = this.ponto(a, z2)
    x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.lineTo(r[0], r[1]); x.lineTo(s[0], s[1]); x.fill()
  }

  /** Faz andar o carro e o mundo. Devolve true se houve uma batida. */
  andar(dt, comandos) {
    const c = this.conducao
    const bateu = c.passo(dt, { comandos, ritmo: this.ritmo, curva: this.curva, sessoes: this.outros })
    this.percurso += c.v * dt
    this.curva = (Math.sin(this.percurso / 700) + .6 * Math.sin(this.percurso / 310 + 2)) * 6e-5

    // Anda ao ritmo dos tokens e vai-se acertando com o contador, sem dar saltos.
    const antes = this.posicao
    this.posicao += this.ritmo * dt
    const atraso = this.alvo - this.posicao
    this.posicao += Math.abs(atraso) > 5000 ? atraso : atraso * Math.min(1, dt / 90)
    const km = Math.floor((this.posicao + 400) / 1000)
    if (c.auto && antes && km > Math.floor((antes + 400) / 1000)) this.marcos.push({ em: this.percurso + 400, km })
    this.marcos = this.marcos.filter(m => m.em > this.percurso)
    return bateu
  }

  desenhar(tempo) {
    const { x, L, ceu } = this
    if (Math.floor(this.agora() / 6e4) !== this.minuto) this.pintarFundo()

    x.clearRect(0, 0, L, this.fim)
    this.farolRecorde(tempo)

    const nevoa = z => (1 - Math.exp(-z / 330)) * .75
    this.tira(-MEIA_ESTRADA - 1.6, -MEIA_ESTRADA + .05, this.tintas.berma)      // só as bermas: o asfalto tapava o resto
    this.tira(MEIA_ESTRADA - .05, MEIA_ESTRADA + 1.6, this.tintas.berma)
    this.tira(-MEIA_ESTRADA, MEIA_ESTRADA, this.tintas.asfalto)
    this.tira(-MEIA_ESTRADA + .1, -MEIA_ESTRADA + .32, this.tintas.risca)
    this.tira(MEIA_ESTRADA - .32, MEIA_ESTRADA - .1, this.tintas.risca)
    const CICLO = 13
    for (let k = Math.floor((this.percurso + PERTO) / CICLO); k * CICLO - this.percurso < 320; k++) {
      const z = k * CICLO - this.percurso, a = Math.max(this.perto, z), b = z + 5
      if (b <= this.perto) continue
      x.fillStyle = rgb(misturar([236, 234, 222], ceu.fundo, nevoa(a)), ceu.luz > .5 ? .8 : .95)
      this.faixa(-2.14, -1.98, b, a)
      this.faixa(1.98, 2.14, b, a)
    }
    this.coisas()
  }

  farolRecorde(tempo) {
    const p = this.predios.find(p => p.eRecorde)
    if (!p || this.ceu.luz < .3) return
    const pulso = .25 + .75 * Math.max(0, Math.sin(tempo * 1.8)) ** 3
    this.luz(this.vermelho, p.x + p.l / 2, p.y - 3, 34, pulso)
  }

  luz(imagem, cx, cy, tamanho, forca) {
    const x = this.x
    x.save()
    x.globalCompositeOperation = 'lighter'
    x.globalAlpha = Math.min(1, forca)
    x.drawImage(imagem, cx - tamanho / 2, cy - tamanho / 2, tamanho, tamanho)
    x.restore()
  }

  // Tudo o que está em pé, do mais longe para o mais perto.
  coisas() {
    const lista = [], pos = this.percurso
    const cada = (passo, ate, desvio, f) => {
      for (let k = Math.ceil((pos + PERTO - desvio) / passo); k * passo + desvio - pos < ate; k++) lista.push([k * passo + desvio - pos, f, k])
    }
    cada(45, 620, 0, this.candeeiro)
    cada(9, 430, 4, this.arvore)
    for (const m of this.marcos) if (m.em - pos > PERTO) lista.push([m.em - pos, this.marco, m.km])
    if (this.placa) cada(1000, 520, 500, this.portico)
    for (const c of this.conducao.carros) if (c.z + 4.4 > RENTE) lista.push([c.z + 2.1, this.carro, c])
    for (const d of this.conducao.pedacos) if (d.z > 1.5) lista.push([d.z, this.pedaco, d])
    lista.sort((a, b) => b[0] - a[0])
    for (const [z, f, k] of lista) f.call(this, z, k)
  }

  candeeiro(z, k) {
    const { x, ceu } = this, lado = k % 2 ? 1 : -1
    const base = this.ponto(lado * 8.4, z), topo = this.ponto(lado * 8.4, z, 9), braco = this.ponto(lado * 5.9, z, 9.4), e = base[2]
    const n = (1 - Math.exp(-z / 330)) * .8
    x.strokeStyle = rgb(misturar(ceu.luz > .5 ? [52, 60, 74] : [126, 136, 142], ceu.fundo, n))
    x.lineWidth = Math.max(.7, e * .14)
    x.beginPath(); x.moveTo(base[0], base[1]); x.lineTo(topo[0], topo[1])
    x.quadraticCurveTo(topo[0], braco[1], braco[0], braco[1]); x.stroke()
    if (ceu.luz < .15) return
    const forca = ceu.luz * Math.min(1, 1.25 - z / 620)
    this.luz(this.quente, braco[0], braco[1], Math.min(340, 14 + e * 7), forca)
    const poca = this.ponto(lado * 4.6, z)
    if (poca[1] > this.tablier + 80) return
    x.save()
    x.globalCompositeOperation = 'lighter'
    x.globalAlpha = forca * .3
    x.drawImage(this.quente, poca[0] - e * 6, poca[1] - e * .9, e * 12, e * 1.8)
    x.restore()
  }

  // Pinheiros-mansos, oliveiras e mato, sempre nos mesmos sítios da estrada.
  arvore(z, k) {
    const { x, ceu } = this, r = acaso(k * 7919), lado = r() < .5 ? -1 : 1
    const longe = lado * (13 + r() * r() * 60), manso = r() < .45, a = manso ? 6 + r() * 4 : 2 + r() * 2.6
    const b = this.ponto(longe, z), e = b[2]
    if (b[0] < -e * 6 || b[0] > this.L + e * 6) return
    const n = (1 - Math.exp(-z / 330)) * .8, copa = misturar(misturar(manso ? [46, 78, 46] : [98, 112, 72], ceu.chao, ceu.luz * .72), ceu.fundo, n)
    const elipse = (dx, alto, l, h, cor) => { x.fillStyle = rgb(cor); x.beginPath(); x.ellipse(b[0] + dx * e, b[1] - alto * e, l * e, h * e, 0, 0, 7); x.fill() }
    if (manso) {
      x.fillStyle = rgb(misturar(misturar([92, 66, 50], ceu.chao, ceu.luz * .6), ceu.fundo, n))
      x.fillRect(b[0] - e * .14, b[1] - a * .85 * e, e * .28, a * .85 * e)
    }
    const l = manso ? a * .42 : a * .52, h = manso ? a * .17 : a * .46, alto = manso ? a * .86 : a * .5
    elipse(0, alto, l, h, misturar(copa, [0, 0, 0], .2))
    elipse(-l * .3, alto + h * .3, l * .62, h * .72, copa)
    elipse(l * .34, alto + h * .22, l * .5, h * .62, misturar(copa, [255, 240, 200], .05 * (1 - ceu.luz)))
  }

  marco(z, k) {
    const { x } = this, p = this.ponto(7.4, z, 1.9), e = p[2], l = e * 1.5, a = e * .85
    const base = this.ponto(7.4, z)
    x.fillStyle = '#8c969b'
    x.fillRect(p[0] - e * .04, p[1], Math.max(1, e * .08), base[1] - p[1])
    this.chapa(p[0] - l / 2, p[1] - a / 2, l, a, '#1f7a46')
    if (a > 7) this.escrever(String(k), p[0], p[1], a * .62, l * .86)
  }

  portico(z) {
    const { x, placa } = this, e = this.foco / z, esq = this.ponto(-7.8, z, 8.2), dir = this.ponto(7.8, z, 8.2), chao = this.ponto(-7.8, z)
    x.fillStyle = this.ceu.luz > .5 ? '#48525e' : '#8c979c'
    const g = Math.max(1, e * .22)
    x.fillRect(esq[0], esq[1], g, chao[1] - esq[1])
    x.fillRect(dir[0] - g, dir[1], g, chao[1] - dir[1])
    x.fillRect(esq[0], esq[1], dir[0] - esq[0], g)
    const c = this.ponto(0, z, 7.3), l = e * 9.6, a = e * 2.9
    this.chapa(c[0] - l / 2, c[1] - a / 2, l, a, '#1d4f9c')
    if (a < 9) return
    this.escrever(placa.nome, c[0] - l * .44, c[1], a * .44, l * .58, 'left')
    this.escrever(`${placa.km} km`, c[0] + l * .44, c[1], a * .44, l * .28, 'right')
  }

  chapa(px, py, l, a, cor) {
    const x = this.x, borda = Math.max(.6, a * .05)
    x.fillStyle = '#f3f5f2'
    x.beginPath(); x.roundRect(px, py, l, a, a * .1); x.fill()
    x.fillStyle = cor
    x.beginPath(); x.roundRect(px + borda, py + borda, l - 2 * borda, a - 2 * borda, a * .07); x.fill()
  }

  escrever(texto, px, py, tamanho, largura, lado = 'center') {
    const x = this.x
    x.fillStyle = '#fff'
    x.font = `700 ${tamanho}px "Nimbus Sans Narrow", "Liberation Sans Narrow", "Arial Narrow", sans-serif`
    x.textAlign = lado
    x.textBaseline = 'middle'
    x.fillText(texto, px, py, largura)
  }

  // O carro é feito de sólidos de verdade, rodados no ar à volta do meio e postos na estrada com `ponto`,
  // por isso vê-se de lado quando está noutra faixa, por cima quando está longe e às avessas quando voa.
  carro(_, c) {
    const { x, ceu } = this, z = c.z, n = Math.max(0, 1 - Math.exp(-z / 330)) * .8
    const cam = this.conducao.x - .35, curva = this.curva
    const g = c.voa ? c.giro : 0, t = c.voa ? c.tombo : 0, cg = Math.cos(g), sg = Math.sin(g), ct = Math.cos(t), st = Math.sin(t)
    const rodar = ([px, py, pz]) => { const y = py * ct - pz * st; return [px * cg + y * sg, y * cg - px * sg, py * st + pz * ct] }
    const mundo = v => { const r = rodar([v[0], v[1] - MEIO[1], v[2] - MEIO[2]]); return [c.x + r[0], c.y + MEIO[1] + r[1], z + MEIO[2] + r[2]] }
    // Ao passar ao teu lado, o que já está atrás do olho corta-se, e o resto continua até sair do ecrã.
    // Na tua faixa corta-se mais à frente: ali o que está perto está debaixo do teu capô.
    const rente = Math.abs(c.x - this.conducao.x) < 2.2 ? 2.4 : RENTE
    const cortar = q => q.flatMap((a, k) => {
      const b = q[(k + 1) % q.length], fica = a[2] >= rente
      if (fica === (b[2] >= rente)) return fica ? [a] : []
      const t = (rente - a[2]) / (b[2] - a[2]), meio = a.map((v, j) => v + (b[j] - v) * t)
      return fica ? [a, meio] : [meio]
    })
    const desenhar = (pontos, tinta) => {
      const q = cortar(pontos)
      if (q.length < 3) return
      x.fillStyle = tinta
      x.beginPath(); for (const p of q) { const s = this.ponto(p[0], p[2], p[1]); x.lineTo(s[0], s[1]) } x.fill()
    }

    // A sombra é a planta do carro no chão.
    desenhar([[-1, -.2], [1, -.2], [1, 4.4], [-1, 4.4]].map(([a, b]) => [c.x + a, 0, z + b]), `rgb(0 0 0 / ${(.32 / (1 + c.y * .5)).toFixed(2)})`)

    const corpo = misturar(CORES[c.cor], ceu.predio, ceu.luz * .5)
    const tinta = { corpo, vidro: misturar([60, 78, 92], ceu.meio, .4), roda: [13, 15, 18], baixo: [35, 39, 43], luz: [255, 217, 138] }
    const pintar = (pontos, cor, sol = 1) => desenhar(pontos, rgb(misturar(cor.map(v => v * sol), ceu.fundo, n)))
    const pecas = c.sessao ? CARRO : CARRO.slice(0, -1)
    const cima = rodar([0, 1, 0]), m0 = mundo(MEIO)                              // visto por baixo (às avessas ou no ar), as rodas ficam à frente
    const ordem = cima[0] * (cam - m0[0] - curva * m0[2] * m0[2]) + cima[1] * (ALTURA_OLHOS - m0[1]) - cima[2] * m0[2] < 0 ? [...pecas].reverse() : pecas
    for (const peca of ordem) {
      const v = peca.v.map(mundo)
      peca.faces.forEach(({ i, normal, cor }, f) => {
        const m = rodar(normal), meio = i.reduce((s, k) => s.map((a, j) => a + v[k][j] / 4), [0, 0, 0])
        const olhar = [cam - meio[0] - curva * meio[2] * meio[2], ALTURA_OLHOS - meio[1], -meio[2]]
        if (m[0] * olhar[0] + m[1] * olhar[1] + m[2] * olhar[2] <= 0) return     // virada para o outro lado
        pintar(i.map(k => v[k]), tinta[cor], .6 + .4 * Math.max(0, m[0] * LUZ[0] + m[1] * LUZ[1] + m[2] * LUZ[2]))
        if (peca === CORPO && f === 0) for (const [q, cor] of TRASEIRA) pintar(q.map(mundo), cor)
      })
    }
    if (c.voa || z < PERTO) return
    const e = this.foco / z
    if (ceu.luz > .2) for (const s of [-1, 1]) { const p = this.ponto(c.x + s * .7, z, .78); this.luz(this.vermelho, p[0], p[1], e * 1.7 + 8, .8 * ceu.luz) }
    if (c.sessao) { const p = this.ponto(c.x, z + 1.9, 1.5); this.luz(this.quente, p[0], p[1], e * 1.5 + 8, .35 + .5 * ceu.luz) }
  }

  pedaco(z, d) {
    const x = this.x, p = this.ponto(d.x, z, d.y), l = Math.max(1.5, d.l * p[2])
    if (d.faisca) return this.luz(this.quente, p[0], p[1], l * 5 + 6, Math.min(1, d.vida * 2))
    x.save()
    x.translate(p[0], p[1])
    x.rotate(d.giro)
    x.fillStyle = d.giro % 2 > 1 ? '#2a2f33' : rgb(CORES[d.cor])
    x.fillRect(-l / 2, -l / 3, l, l * .66)
    x.restore()
  }
}
