// O motor 3D: desenha blocos e caixas com WebGL 2, com perspetiva, luz do sol e sombras.
// As cenas não falam com ele diretamente: usam o Mundo, em blocos.js, que lhe passa tudo o que há para desenhar.

const N = 8                                               // píxeis de lado de uma textura
const POR_VERTICE = 13                                    // posição 3, normal 3, uv 2, cor 4, brilha 1
const SOMBRA = 2048                                       // lado do mapa de sombras

// ---------------------------------------------------------------- matrizes 4 x 4, por colunas, como o WebGL quer

export const mat = {
  mult(a, b) {
    const r = new Float32Array(16)
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k]
      r[c * 4 + l] = s
    }
    return r
  },
  /** Uma vista com estes três eixos (direita, cima, para trás) e o olho neste sítio. */
  vista(d, c, t, olho) {
    const p = (v) => -(v[0] * olho[0] + v[1] * olho[1] + v[2] * olho[2])
    return new Float32Array([d[0], c[0], t[0], 0, d[1], c[1], t[1], 0, d[2], c[2], t[2], 0, p(d), p(c), p(t), 1])
  },
  perspetiva(fov, aspeto, perto, longe) {
    const f = 1 / Math.tan(fov / 2), n = 1 / (perto - longe)
    return new Float32Array([f / aspeto, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) * n, -1, 0, 0, 2 * longe * perto * n, 0])
  },
  orto(r, perto, longe) {
    const n = 1 / (perto - longe)
    return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 * n, 0, 0, 0, (longe + perto) * n, 1])
  },
  inversa(m) {
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06)
    return new Float32Array([
      (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
      (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
      (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
      (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d,
    ])
  },
  aplicar(m, x, y, z) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15]
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w]
  },
}

// ---------------------------------------------------------------- geometria

/** Junta vértices e índices. Uma malha guardada é uma destas, já mandada para a placa gráfica. */
export class Monte {
  constructor() { this.v = []; this.i = [] }
  get vazio() { return !this.i.length }

  /** Um quadrilátero com os cantos por ordem. `uv` são os quatro cantos da textura, `cor` é [r, g, b, a] de 0 a 1. */
  quadra(p, n, uv, cor, brilha) {
    const base = this.v.length / POR_VERTICE
    for (let k = 0; k < 4; k++) this.v.push(p[k][0], p[k][1], p[k][2], n[0], n[1], n[2], uv[k][0], uv[k][1], cor[0], cor[1], cor[2], cor[3], brilha)
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
}

// As seis faces de um cubo: a normal, os cantos (em 0..1) e que desenho usa.
// Nos lados, u corre na horizontal e v de cima para baixo, como nas texturas de 8 x 8.
export const FACES = [
  { n: [0, 0, 1], face: 'c', cantos: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], face: 'c', cantos: [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]] },
  { n: [0, 1, 0], face: 'e', cantos: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [1, 0, 0], face: 'd', cantos: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]] },
  { n: [0, -1, 0], face: 'e', cantos: [[1, 0, 1], [0, 0, 1], [0, 0, 0], [1, 0, 0]] },
  { n: [-1, 0, 0], face: 'd', cantos: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
]

// ---------------------------------------------------------------- shaders

const VERTICES = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec2 aUv; in vec4 aCor; in float aBrilha;
uniform mat4 uVP, uLuzVP; uniform vec4 uPor;               // uPor: desvio x, y, z e o esticão em z
out vec3 vNor; out vec2 vUv; out vec4 vCor; out float vBrilha; out vec4 vLuz;
void main() {
  vec3 p = vec3(aPos.xy, aPos.z * uPor.w) + uPor.xyz;
  vNor = aNor; vUv = aUv; vCor = aCor; vBrilha = aBrilha;
  vLuz = uLuzVP * vec4(p + aNor * .06, 1.);
  gl_Position = uVP * vec4(p, 1.);
}`

const PIXEIS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vNor; in vec2 vUv; in vec4 vCor; in float vBrilha; in vec4 vLuz;
uniform sampler2D uAtlas; uniform sampler2DShadow uSombra;
uniform vec3 uSol; uniform float uNoite, uComSombra;
out vec4 cor;
float sombra() {
  vec3 p = vLuz.xyz / vLuz.w * .5 + .5;
  if (uComSombra < .5 || p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
  float s = 0., t = 1. / ${SOMBRA}.;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) s += texture(uSombra, vec3(p.xy + vec2(a, b) * t, p.z - .0012));
  return s / 9.;
}
void main() {
  vec4 t = texture(uAtlas, vUv);
  vec3 base = t.rgb * vCor.rgb;
  bool acesa = vBrilha > .5 || t.a < .75;
  vec3 tinta = vec3(1. - uNoite * .74, 1. - uNoite * .67, 1. - uNoite * .46);
  float dif = max(dot(normalize(vNor), uSol), 0.) * mix(.28, 1., sombra()), luz = .5 + .68 * dif - (vNor.z < -.5 ? .12 : 0.);
  vec3 c = acesa && uNoite > .15 ? base : min(base * luz, 1.) * tinta;
  cor = vec4(c * vCor.a, vCor.a);
}`

const SO_PROFUNDIDADE = `#version 300 es
in vec3 aPos; uniform mat4 uVP; uniform vec4 uPor;
void main() { gl_Position = uVP * vec4(vec3(aPos.xy, aPos.z * uPor.w) + uPor.xyz, 1.); }`
const NADA = `#version 300 es
precision mediump float; out vec4 c; void main() { c = vec4(1.); }`

const BRILHOS_V = `#version 300 es
in vec3 aPos; in vec2 aCanto; in vec4 aCor;
uniform mat4 uVP; uniform vec3 uDireita, uCima;
out vec2 vCanto; out vec4 vCor;
void main() {
  vCanto = aCanto; vCor = aCor;
  gl_Position = uVP * vec4(aPos + (uDireita * aCanto.x + uCima * aCanto.y) * aCor.a, 1.);
}`
const BRILHOS_P = `#version 300 es
precision mediump float;
in vec2 vCanto; in vec4 vCor; out vec4 cor;
void main() {
  float r = length(vCanto);
  if (r > 1.) discard;
  float a = exp(-7.5 * r) * (1. - r) * vCor.b;
  cor = vec4(vec3(1., .77, .28) * a, a);
}`

function programa(gl, v, p, nomes) {
  const fazer = (tipo, fonte) => {
    const s = gl.createShader(tipo)
    gl.shaderSource(s, fonte)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const pr = gl.createProgram()
  gl.attachShader(pr, fazer(gl.VERTEX_SHADER, v))
  gl.attachShader(pr, fazer(gl.FRAGMENT_SHADER, p))
  gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr))
  const u = { pr }
  for (const n of nomes) u[n] = gl.getUniformLocation(pr, n)
  return u
}

// ---------------------------------------------------------------- o motor

const motores = new WeakMap()

export class Motor {
  /** Um motor por tela: põe uma tela de WebGL por baixo dela, do mesmo tamanho. A de cima fica para letreiros e balões. */
  static de(tela) {
    let m = motores.get(tela)
    if (!m) motores.set(tela, m = new Motor(tela))
    return m
  }

  constructor(tela) {
    this.tela = document.createElement('canvas')
    this.tela.className = 'tres-d'
    this.tela.setAttribute('aria-hidden', 'true')
    tela.before(this.tela)
    const gl = this.gl = this.tela.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true })
    if (!gl) throw new Error('Este navegador não tem WebGL 2')
    this.malhas = new FinalizationRegistry(({ vao, vb, ib }) => { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib) })
    this.p = programa(gl, VERTICES, PIXEIS, ['uVP', 'uLuzVP', 'uPor', 'uAtlas', 'uSombra', 'uSol', 'uNoite', 'uComSombra'])
    this.ps = programa(gl, SO_PROFUNDIDADE, NADA, ['uVP', 'uPor'])
    this.pb = programa(gl, BRILHOS_V, BRILHOS_P, ['uVP', 'uDireita', 'uCima'])
    this.dinamico = this.criar()
    this.transparente = this.criar()
    this.vaoBrilhos = gl.createVertexArray()
    this.bufBrilhos = gl.createBuffer()
    gl.bindVertexArray(this.vaoBrilhos)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufBrilhos)
    const pb = this.pb.pr
    for (const [nome, n, desvio] of [['aPos', 3, 0], ['aCanto', 2, 3], ['aCor', 4, 5]]) {
      const l = gl.getAttribLocation(pb, nome)
      gl.enableVertexAttribArray(l)
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, desvio * 4)
    }
    this.ibBrilhos = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibBrilhos)
    gl.bindVertexArray(null)
    // O mapa de sombras.
    this.profundidade = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.profundidade)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SOMBRA, SOMBRA)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
    this.fbo = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.profundidade, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.atlas = null
  }

  /**
   * Faz o atlas com todas as texturas, uma por linha e com as três faces lado a lado. O canal alfa diz o que brilha de noite.
   * `pintar(nome, u, v, face, r)` devolve [r, g, b] ou [r, g, b, 1].
   */
  preparar(nomes, pintar) {
    const gl = this.gl, colunas = 16, linhas = Math.ceil((nomes.length * 3 + 1) / colunas), L = colunas * N, A = linhas * N
    const px = new Uint8Array(L * A * 4).fill(255)
    this.uv = new Map()
    let k = 1                                             // o primeiro quadrado fica branco, para as caixas lisas
    for (const nome of nomes) for (const face of ['c', 'e', 'd']) {
      const x0 = (k % colunas) * N, y0 = Math.floor(k / colunas) * N
      for (const [u, v, c] of pintar(nome, face)) {
        const i = ((y0 + v) * L + x0 + u) * 4
        px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3] ? 128 : 255
      }
      const f = .02                                       // um pouco para dentro, para não apanhar o vizinho
      this.uv.set(face + nome, [(x0 + f) / L, (y0 + f) / A, (x0 + N - f) / L, (y0 + N - f) / A])
      k++
    }
    this.branco = [.5 / L, .5 / A]
    this.atlas = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.atlas)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, L, A, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  }

  /** Uma malha nova, ainda vazia. */
  criar() {
    const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vb)
    for (const [nome, n, desvio] of [['aPos', 3, 0], ['aNor', 3, 3], ['aUv', 2, 6], ['aCor', 4, 8], ['aBrilha', 1, 12]]) {
      const l = gl.getAttribLocation(this.p.pr, nome)
      gl.enableVertexAttribArray(l)
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, POR_VERTICE * 4, desvio * 4)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib)
    gl.bindVertexArray(null)
    const malha = { vao, vb, ib, n: 0 }
    return malha
  }

  /** Manda um monte para uma malha. Sem malha, cria uma que se apaga sozinha quando ninguém a usar. */
  enviar(monte, malha) {
    const gl = this.gl
    if (!malha) {
      malha = this.criar()
      this.malhas.register(malha, { vao: malha.vao, vb: malha.vb, ib: malha.ib })
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, malha.vb)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(monte.v), gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, malha.ib)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(monte.i), gl.DYNAMIC_DRAW)
    malha.n = monte.i.length
    return malha
  }

  /**
   * Desenha uma imagem. `cena` tem: vp (a câmara), luz (a câmara do sol), sol (para onde está o sol), noite, L e A,
   * pecas ([malha, x, y, z, estica]), opaco e vidro (montes deste quadro) e brilhos ([x, y, z, raio, força]).
   */
  desenhar(cena) {
    const gl = this.gl, { L, A } = cena
    if (this.tela.width !== L || this.tela.height !== A) { this.tela.width = L; this.tela.height = A }
    this.enviar(cena.opaco, this.dinamico)
    this.enviar(cena.vidro, this.transparente)
    const todas = [...cena.pecas, [this.dinamico, 0, 0, 0, 1]]
    const passar = (u, lista) => {
      for (const [m, x, y, z, e] of lista) {
        if (!m.n) continue
        gl.uniform4f(u.uPor, x, y, z, e)
        gl.bindVertexArray(m.vao)
        gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0)
      }
    }
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.BLEND)

    // 1. A sombra: o mundo visto do sol, só a distância.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.viewport(0, 0, SOMBRA, SOMBRA)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.ps.pr)
    gl.uniformMatrix4fv(this.ps.uVP, false, cena.luz)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(2, 4)
    passar(this.ps, todas)
    gl.disable(gl.POLYGON_OFFSET_FILL)

    // 2. O mundo visto da câmara.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, L, A)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const u = this.p
    gl.useProgram(u.pr)
    gl.uniformMatrix4fv(u.uVP, false, cena.vp)
    gl.uniformMatrix4fv(u.uLuzVP, false, cena.luz)
    gl.uniform3fv(u.uSol, cena.sol)
    gl.uniform1f(u.uNoite, cena.noite)
    gl.uniform1f(u.uComSombra, cena.semSombra ? 0 : 1)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.atlas)
    gl.uniform1i(u.uAtlas, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.profundidade)
    gl.uniform1i(u.uSombra, 1)
    passar(u, todas)

    // 3. O que é meio transparente, depois do resto e sem esconder o que está atrás.
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    passar(u, [[this.transparente, 0, 0, 0, 1]])

    // 4. Os brilhos: quadrados virados para a câmara, que somam luz.
    if (cena.brilhos.length) {
      const v = [], ind = []
      cena.brilhos.forEach(([x, y, z, raio, forca], k) => {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push(x, y, z, a, b, 0, 0, Math.min(1, forca), raio)
        ind.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
      })
      gl.useProgram(this.pb.pr)
      gl.uniformMatrix4fv(this.pb.uVP, false, cena.vp)
      gl.uniform3fv(this.pb.uDireita, cena.direita)
      gl.uniform3fv(this.pb.uCima, cena.cima)
      gl.bindVertexArray(this.vaoBrilhos)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufBrilhos)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibBrilhos)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ind), gl.DYNAMIC_DRAW)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_INT, 0)
    }
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
  }
}
