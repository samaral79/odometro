// Guarda o jogo no browser sem que dois separadores abertos se estraguem um ao outro.
// Antes de mexer no jogo vê-se sempre se outro separador já gravou, e nesse caso continua-se a partir daí.
// Cada versão do formato tem a sua gaveta: uma página antiga esquecida aberta não escreve por cima da nova.

export class Guardado {
  constructor(versao, armazem) {
    this.versao = versao
    this.armazem = armazem
    this.gaveta = `cidade-v${versao}`
    this.texto = null             // o que este separador leu ou gravou pela última vez
  }

  ler(gaveta) { try { return this.armazem.getItem(gaveta) } catch { return null } }

  /** O jogo, se outro separador o mudou ou se ainda não foi lido. Senão, null. */
  novidades() {
    const texto = this.ler(this.gaveta)
    if (texto === null || texto === this.texto) return null
    this.texto = texto
    return abrir(texto)
  }

  /** O jogo guardado por uma versão anterior, da mais recente para a mais antiga. */
  anterior() {
    for (let v = this.versao - 1; v > 0; v--) { const g = abrir(this.ler(`cidade-v${v}`)); if (g) return g }
    return abrir(this.ler('cidade'))                      // até à versão 5 havia uma gaveta só
  }

  gravar(jogo) {
    this.texto = JSON.stringify(jogo)
    try { this.armazem.setItem(this.gaveta, this.texto) } catch {}
  }
}

function abrir(texto) { try { return JSON.parse(texto) } catch { return null } }
