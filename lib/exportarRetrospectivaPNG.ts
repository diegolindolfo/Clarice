import type { DadosRetrospectiva, PerfilId } from './retrospectiva'

export type VarianteCardRetro = 'classico' | 'pergaminho' | 'estante'

const W = 1080
const H = 1920

const FONT_SERIF = '"DM Serif Display", Georgia, serif'
const FONT_SANS = '"DM Sans", system-ui, -apple-system, sans-serif'
const FONT_MONO = '"DM Mono", ui-monospace, monospace'

type CoresEmblema = {
  fundo: string
  anel: string
  traco: string
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const raio = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + raio, y)
  ctx.lineTo(x + w - raio, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + raio)
  ctx.lineTo(x + w, y + h - raio)
  ctx.quadraticCurveTo(x + w, y + h, x + w - raio, y + h)
  ctx.lineTo(x + raio, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - raio)
  ctx.lineTo(x, y + raio)
  ctx.quadraticCurveTo(x, y, x + raio, y)
  ctx.closePath()
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const palavras = texto.trim().split(/\s+/)
  const linhas: string[] = []
  let atual = ''

  for (const palavra of palavras) {
    const teste = atual ? `${atual} ${palavra}` : palavra
    if (ctx.measureText(teste).width <= maxWidth) {
      atual = teste
    } else {
      if (atual) linhas.push(atual)
      atual = palavra
      if (linhas.length >= maxLines) break
    }
  }
  if (atual && linhas.length < maxLines) linhas.push(atual)

  linhas.forEach((linha, i) => {
    let conteudo = linha
    if (i === maxLines - 1 && palavras.join(' ') !== linhas.join(' ')) {
      while (conteudo.length > 3 && ctx.measureText(`${conteudo}…`).width > maxWidth) {
        conteudo = conteudo.slice(0, -1).trimEnd()
      }
      conteudo = `${conteudo}…`
    }
    ctx.fillText(conteudo, x, y + i * lineHeight)
  })

  return y + linhas.length * lineHeight
}

function truncarTexto(ctx: CanvasRenderingContext2D, texto: string, maxWidth: number): string {
  if (ctx.measureText(texto).width <= maxWidth) return texto
  let s = texto
  while (s.length > 3 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1).trimEnd()
  }
  return `${s}…`
}

/** Ajusta o tamanho da fonte para caber sem truncar em linhas longas. */
function fitFontSize(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxWidth: number,
  startPx: number,
  minPx: number,
  weight: string,
  family: string,
): number {
  let px = startPx
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${family}`
    if (ctx.measureText(texto).width <= maxWidth) return px
    px -= 2
  }
  ctx.font = `${weight} ${minPx}px ${family}`
  return minPx
}

function slugArquivo(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

/** Medalhão vetorial para a Personalidade Literária (zero emojis). */
function desenharEmblemaCanvas(
  ctx: CanvasRenderingContext2D,
  perfilId: PerfilId,
  cx: number,
  cy: number,
  r: number,
  cores: CoresEmblema,
) {
  ctx.save()

  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = cores.fundo
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = cores.anel
  ctx.stroke()

  ctx.beginPath()
  ctx.setLineDash([3, 5])
  ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2)
  ctx.lineWidth = 1.5
  ctx.strokeStyle = cores.anel
  ctx.stroke()
  ctx.setLineDash([])

  ctx.strokeStyle = cores.traco
  ctx.fillStyle = cores.traco
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const s = r * 0.48

  if (perfilId === 'alma-de-biblioteca') {
    ctx.beginPath()
    ctx.moveTo(cx - s, cy - s * 0.28)
    ctx.lineTo(cx, cy - s * 0.92)
    ctx.lineTo(cx + s, cy - s * 0.28)
    ctx.closePath()
    ctx.stroke()

    for (const dx of [-s * 0.6, 0, s * 0.6]) {
      ctx.beginPath()
      ctx.moveTo(cx + dx, cy - s * 0.25)
      ctx.lineTo(cx + dx, cy + s * 0.65)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(cx - s * 0.95, cy + s * 0.65)
    ctx.lineTo(cx + s * 0.95, cy + s * 0.65)
    ctx.moveTo(cx - s * 1.05, cy + s * 0.92)
    ctx.lineTo(cx + s * 1.05, cy + s * 0.92)
    ctx.stroke()
  } else if (perfilId === 'chama-constante') {
    ctx.beginPath()
    ctx.moveTo(cx, cy - s)
    ctx.bezierCurveTo(cx + s * 0.85, cy - s * 0.2, cx + s * 0.85, cy + s * 0.85, cx, cy + s * 0.92)
    ctx.bezierCurveTo(cx - s * 0.85, cy + s * 0.85, cx - s * 0.85, cy - s * 0.15, cx, cy - s)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy + s * 0.05)
    ctx.bezierCurveTo(cx + s * 0.35, cy + s * 0.35, cx + s * 0.32, cy + s * 0.85, cx, cy + s * 0.88)
    ctx.bezierCurveTo(cx - s * 0.32, cy + s * 0.85, cx - s * 0.35, cy + s * 0.35, cx, cy + s * 0.05)
    ctx.stroke()
  } else if (perfilId === 'viajante-sem-fronteiras') {
    ctx.beginPath()
    ctx.arc(cx, cy, s * 0.92, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx, cy, s * 0.42, s * 0.92, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - s * 0.86, cy - s * 0.3)
    ctx.lineTo(cx + s * 0.86, cy - s * 0.3)
    ctx.moveTo(cx - s * 0.86, cy + s * 0.3)
    ctx.lineTo(cx + s * 0.86, cy + s * 0.3)
    ctx.stroke()
  } else if (perfilId === 'maratonista-paginas') {
    ctx.beginPath()
    ctx.moveTo(cx + s * 0.2, cy - s)
    ctx.lineTo(cx - s * 0.72, cy + s * 0.08)
    ctx.lineTo(cx - s * 0.05, cy + s * 0.08)
    ctx.lineTo(cx - s * 0.25, cy + s)
    ctx.lineTo(cx + s * 0.72, cy - s * 0.12)
    ctx.lineTo(cx + s * 0.06, cy - s * 0.12)
    ctx.closePath()
    ctx.stroke()
  } else if (perfilId === 'leitor-fiel') {
    ctx.beginPath()
    ctx.moveTo(cx + s * 0.85, cy - s * 0.85)
    ctx.quadraticCurveTo(cx - s * 0.4, cy - s * 0.6, cx - s * 0.65, cy + s * 0.45)
    ctx.lineTo(cx - s * 0.88, cy + s * 0.92)
    ctx.lineTo(cx - s * 0.4, cy + s * 0.68)
    ctx.quadraticCurveTo(cx + s * 0.65, cy + s * 0.4, cx + s * 0.85, cy - s * 0.85)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - s * 0.55, cy + s * 0.52)
    ctx.lineTo(cx + s * 0.28, cy - s * 0.28)
    ctx.stroke()
  } else if (perfilId === 'colecionador-historias') {
    drawRoundRect(ctx, cx - s * 0.8, cy - s * 0.82, s * 1.6, s * 0.42, 4)
    ctx.stroke()
    drawRoundRect(ctx, cx - s * 0.95, cy - s * 0.22, s * 1.75, s * 0.42, 4)
    ctx.stroke()
    drawRoundRect(ctx, cx - s * 0.72, cy + s * 0.38, s * 1.55, s * 0.42, 4)
    ctx.stroke()
  } else if (perfilId === 'desbravador-paginas') {
    ctx.beginPath()
    ctx.moveTo(cx, cy + s * 0.9)
    ctx.lineTo(cx, cy - s * 0.2)
    ctx.moveTo(cx - s * 0.55, cy + s * 0.9)
    ctx.lineTo(cx + s * 0.55, cy + s * 0.9)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.quadraticCurveTo(cx + s * 0.05, cy - s * 0.85, cx + s * 0.88, cy - s * 0.85)
    ctx.quadraticCurveTo(cx + s * 0.85, cy, cx, cy)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy + s * 0.28)
    ctx.quadraticCurveTo(cx - s * 0.05, cy - s * 0.45, cx - s * 0.78, cy - s * 0.45)
    ctx.quadraticCurveTo(cx - s * 0.75, cy + s * 0.28, cx, cy + s * 0.28)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.moveTo(cx, cy - s * 0.95)
    ctx.lineTo(cx + s * 0.26, cy - s * 0.26)
    ctx.lineTo(cx + s * 0.95, cy)
    ctx.lineTo(cx + s * 0.26, cy + s * 0.26)
    ctx.lineTo(cx, cy + s * 0.95)
    ctx.lineTo(cx - s * 0.26, cy + s * 0.26)
    ctx.lineTo(cx - s * 0.95, cy)
    ctx.lineTo(cx - s * 0.26, cy - s * 0.26)
    ctx.closePath()
    ctx.stroke()
  }

  ctx.restore()
}

function desenharCabecalhoComTurma(
  ctx: CanvasRenderingContext2D,
  padX: number,
  ano: number,
  turma: string,
  cores: { label: string; pillBg: string; pillFg: string; divider: string },
) {
  ctx.textBaseline = 'middle'
  ctx.fillStyle = cores.label
  ctx.font = `500 26px ${FONT_MONO}`
  ctx.fillText(`RETROSPECTIVA ${ano}`, padX, 108)

  if (turma) {
    ctx.font = `600 28px ${FONT_MONO}`
    const textoTurma = turma.toUpperCase()
    const pillW = Math.max(130, ctx.measureText(textoTurma).width + 52)
    const pillH = 54
    const pillX = W - padX - pillW
    const pillY = 81

    drawRoundRect(ctx, pillX, pillY, pillW, pillH, 27)
    ctx.fillStyle = cores.pillBg
    ctx.fill()

    ctx.fillStyle = cores.pillFg
    ctx.textAlign = 'center'
    ctx.fillText(textoTurma, pillX + pillW / 2, pillY + pillH / 2 + 1)
    ctx.textAlign = 'left'
  }

  ctx.textBaseline = 'top'
  ctx.strokeStyle = cores.divider
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(padX, 162)
  ctx.lineTo(W - padX, 162)
  ctx.stroke()
}

function desenharRodapeInstitucional(
  ctx: CanvasRenderingContext2D,
  padX: number,
  cores: { divider: string; biblioteca: string; escola: string },
) {
  ctx.strokeStyle = cores.divider
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(padX, 1712)
  ctx.lineTo(W - padX, 1712)
  ctx.stroke()

  ctx.textBaseline = 'top'
  ctx.fillStyle = cores.biblioteca
  ctx.font = `600 26px ${FONT_MONO}`
  ctx.fillText('BIBLIOTECA CLARICE LISPECTOR', padX, 1744)

  ctx.fillStyle = cores.escola
  ctx.font = `400 26px ${FONT_SANS}`
  ctx.fillText('EEEP Prof. José Augusto Torres', padX, 1790)
}

function montarTresDestaques(
  dados: DadosRetrospectiva,
): Array<{ label: string; valor: string; sub?: string }> {
  const melhorMesVal = dados.melhorMes
    ? `${dados.melhorMes.nome} · ${dados.melhorMes.total} ${dados.melhorMes.total === 1 ? 'livro' : 'livros'}`
    : dados.emLeituraAgora > 0
      ? `${dados.emLeituraAgora} ${dados.emLeituraAgora === 1 ? 'livro' : 'livros'} em leitura`
      : 'Primeiro capítulo'

  const generoVal = dados.generoFavorito ? dados.generoFavorito.nome : 'Diversos estilos'

  if (dados.ranking?.geral && dados.ranking.geralTotal) {
    const subTurma =
      dados.ranking.turma && dados.ranking.turmaTotal
        ? `#${dados.ranking.turma} de ${dados.ranking.turmaTotal} na turma`
        : undefined
    return [
      { label: 'MELHOR MÊS', valor: melhorMesVal },
      { label: 'GÊNERO FAVORITO', valor: generoVal },
      {
        label: `RANKING ${dados.ano}`,
        valor: `#${dados.ranking.geral} de ${dados.ranking.geralTotal} na escola`,
        sub: subTurma,
      },
    ]
  }

  if (dados.ranking?.turma && dados.ranking.turmaTotal) {
    return [
      { label: 'MELHOR MÊS', valor: melhorMesVal },
      { label: 'GÊNERO FAVORITO', valor: generoVal },
      {
        label: `RANKING ${dados.ano}`,
        valor: `#${dados.ranking.turma} de ${dados.ranking.turmaTotal} na turma`,
      },
    ]
  }

  const fallbackVal =
    dados.selosConquistados.length > 0
      ? `${dados.selosConquistados.length} ${dados.selosConquistados.length === 1 ? 'selo conquistado' : 'selos conquistados'}`
      : `${dados.mesesAtivos} ${dados.mesesAtivos === 1 ? 'mês ativo' : 'meses ativos'} em ${dados.ano}`

  return [
    { label: 'MELHOR MÊS', valor: melhorMesVal },
    { label: 'GÊNERO FAVORITO', valor: generoVal },
    { label: 'DESTAQUE NA ESCOLA', valor: fallbackVal },
  ]
}

function renderVarianteEditorial(
  ctx: CanvasRenderingContext2D,
  dados: DadosRetrospectiva,
  modo: 'classico' | 'pergaminho',
) {
  const isClaro = modo === 'pergaminho'
  const padX = 80
  const larguraUtil = W - padX * 2

  const paleta = isClaro
    ? {
        bg: '#F6F1E7',
        glow1: 'rgba(15, 81, 50, 0.08)',
        glow2: 'rgba(168, 124, 36, 0.09)',
        bordaExt: '#D6CCB8',
        bordaInt: 'rgba(23, 21, 19, 0.08)',
        headerLabel: '#0F5132',
        pillBg: '#0F5132',
        pillFg: '#F6F1E7',
        divider: '#DCD3C2',
        nome: '#171513',
        numero: '#171513',
        subNumero: '#0F5132',
        cardBg: '#FFFFFF',
        cardBorder: '#DDD3C1',
        accent: '#A87C24',
        texto: '#171513',
        textoSuave: '#57534E',
        emblema: {
          fundo: 'rgba(15, 81, 50, 0.09)',
          anel: 'rgba(15, 81, 50, 0.42)',
          traco: '#0F5132',
        },
        rodapeBib: '#0F5132',
        rodapeEsc: '#57534E',
      }
    : {
        bg: '#141210',
        glow1: 'rgba(231, 200, 115, 0.22)',
        glow2: 'rgba(16, 185, 129, 0.14)',
        bordaExt: 'rgba(231, 200, 115, 0.30)',
        bordaInt: 'rgba(255, 255, 255, 0.08)',
        headerLabel: '#E7C873',
        pillBg: '#E7C873',
        pillFg: '#141210',
        divider: 'rgba(255, 255, 255, 0.13)',
        nome: '#FAF8F4',
        numero: '#E7C873',
        subNumero: '#FAF8F4',
        cardBg: 'rgba(255, 255, 255, 0.055)',
        cardBorder: 'rgba(231, 200, 115, 0.28)',
        accent: '#E7C873',
        texto: '#FAF8F4',
        textoSuave: 'rgba(255, 255, 255, 0.78)',
        emblema: {
          fundo: 'rgba(231, 200, 115, 0.14)',
          anel: 'rgba(231, 200, 115, 0.55)',
          traco: '#E7C873',
        },
        rodapeBib: '#E7C873',
        rodapeEsc: 'rgba(255, 255, 255, 0.78)',
      }

  // Fundo e brilhos
  ctx.fillStyle = paleta.bg
  ctx.fillRect(0, 0, W, H)

  const g1 = ctx.createRadialGradient(W * 0.86, H * 0.14, 20, W * 0.86, H * 0.14, 720)
  g1.addColorStop(0, paleta.glow1)
  g1.addColorStop(1, 'transparent')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, W, H)

  const g2 = ctx.createRadialGradient(W * 0.14, H * 0.84, 20, W * 0.14, H * 0.84, 700)
  g2.addColorStop(0, paleta.glow2)
  g2.addColorStop(1, 'transparent')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, W, H)

  // Moldura dupla
  ctx.strokeStyle = paleta.bordaExt
  ctx.lineWidth = 2
  drawRoundRect(ctx, 32, 32, W - 64, H - 64, 38)
  ctx.stroke()

  ctx.strokeStyle = paleta.bordaInt
  ctx.lineWidth = 1
  drawRoundRect(ctx, 46, 46, W - 92, H - 92, 30)
  ctx.stroke()

  // Topo com ano e Turma em destaque
  desenharCabecalhoComTurma(ctx, padX, dados.ano, dados.aluno.turma, {
    label: paleta.headerLabel,
    pillBg: paleta.pillBg,
    pillFg: paleta.pillFg,
    divider: paleta.divider,
  })

  // Nome curto
  ctx.fillStyle = paleta.nome
  const nomeSize = fitFontSize(ctx, dados.aluno.nomeCurto, larguraUtil, 74, 54, '400', FONT_SERIF)
  ctx.font = `400 ${nomeSize}px ${FONT_SERIF}`
  ctx.fillText(truncarTexto(ctx, dados.aluno.nomeCurto, larguraUtil), padX, 204)

  // Número gigante + subtítulo limpo
  const yHero = 304
  ctx.fillStyle = paleta.numero
  ctx.font = `400 250px ${FONT_SERIF}`
  ctx.fillText(String(dados.totalLidosAno), padX, yHero)

  ctx.fillStyle = paleta.subNumero
  ctx.font = `600 40px ${FONT_SANS}`
  const rotuloLivros =
    dados.totalLidosAno === 1
      ? `Livro carimbado em ${dados.ano}`
      : `Livros carimbados em ${dados.ano}`
  ctx.fillText(rotuloLivros, padX, yHero + 258)

  // Card da Personalidade Literária
  const yPerfil = yHero + 344
  const perfilH = 264
  drawRoundRect(ctx, padX, yPerfil, larguraUtil, perfilH, 30)
  ctx.fillStyle = paleta.cardBg
  ctx.fill()
  ctx.strokeStyle = paleta.cardBorder
  ctx.lineWidth = 1.8
  ctx.stroke()

  const badgeR = 46
  const badgeCx = padX + 36 + badgeR
  const badgeCy = yPerfil + 78
  desenharEmblemaCanvas(ctx, dados.perfilLeitor.id, badgeCx, badgeCy, badgeR, paleta.emblema)

  const txPerfil = badgeCx + badgeR + 26
  const maxWPerfil = W - padX - 36 - txPerfil

  ctx.fillStyle = paleta.accent
  ctx.font = `500 23px ${FONT_MONO}`
  ctx.fillText('PERSONALIDADE LITERÁRIA', txPerfil, yPerfil + 30)

  ctx.fillStyle = paleta.texto
  fitFontSize(ctx, dados.perfilLeitor.titulo, maxWPerfil, 52, 38, '400', FONT_SERIF)
  ctx.fillText(truncarTexto(ctx, dados.perfilLeitor.titulo, maxWPerfil), txPerfil, yPerfil + 66)

  ctx.fillStyle = paleta.textoSuave
  ctx.font = `400 30px ${FONT_SANS}`
  drawWrappedText(ctx, dados.perfilLeitor.frase, padX + 36, yPerfil + 150, larguraUtil - 72, 40, 2)

  // 3 linhas grandes e espaçosas de destaque
  const linhas = montarTresDestaques(dados)
  const yInicioLinhas = yPerfil + perfilH + 52
  const passoLinha = 178

  linhas.forEach((item, idx) => {
    const ly = yInicioLinhas + idx * passoLinha

    if (idx > 0) {
      ctx.strokeStyle = paleta.divider
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(padX, ly - 24)
      ctx.lineTo(W - padX, ly - 24)
      ctx.stroke()
    }

    ctx.fillStyle = paleta.accent
    ctx.font = `500 24px ${FONT_MONO}`
    ctx.fillText(item.label, padX, ly + 8)

    ctx.fillStyle = paleta.texto
    fitFontSize(ctx, item.valor, larguraUtil, 46, 30, '600', FONT_SANS)
    ctx.fillText(truncarTexto(ctx, item.valor, larguraUtil), padX, ly + 48)

    if (item.sub) {
      ctx.fillStyle = paleta.textoSuave
      ctx.font = `400 26px ${FONT_SANS}`
      ctx.fillText(truncarTexto(ctx, item.sub, larguraUtil), padX, ly + 106)
    }
  })

  // Rodapé institucional
  desenharRodapeInstitucional(ctx, padX, {
    divider: paleta.divider,
    biblioteca: paleta.rodapeBib,
    escola: paleta.rodapeEsc,
  })
}

function renderVarianteEstante(ctx: CanvasRenderingContext2D, dados: DadosRetrospectiva) {
  const padX = 80
  const larguraUtil = W - padX * 2

  // Fundo verde-esmeralda profundo
  ctx.fillStyle = '#0D241E'
  ctx.fillRect(0, 0, W, H)

  const g1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 720)
  g1.addColorStop(0, 'rgba(231, 200, 115, 0.20)')
  g1.addColorStop(1, 'transparent')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, W, H)

  const g2 = ctx.createRadialGradient(W * 0.15, H * 0.82, 20, W * 0.15, H * 0.82, 700)
  g2.addColorStop(0, 'rgba(16, 185, 129, 0.16)')
  g2.addColorStop(1, 'transparent')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = 'rgba(231, 200, 115, 0.32)'
  ctx.lineWidth = 2
  drawRoundRect(ctx, 32, 32, W - 64, H - 64, 38)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(250, 246, 238, 0.10)'
  ctx.lineWidth = 1
  drawRoundRect(ctx, 46, 46, W - 92, H - 92, 30)
  ctx.stroke()

  desenharCabecalhoComTurma(ctx, padX, dados.ano, dados.aluno.turma, {
    label: '#E7C873',
    pillBg: '#E7C873',
    pillFg: '#0D241E',
    divider: 'rgba(250, 246, 238, 0.14)',
  })

  // Nome curto
  ctx.fillStyle = '#FAF6EE'
  fitFontSize(ctx, dados.aluno.nomeCurto, larguraUtil, 70, 50, '400', FONT_SERIF)
  ctx.fillText(truncarTexto(ctx, dados.aluno.nomeCurto, larguraUtil), padX, 198)

  // Faixa hero horizontal (total + personalidade)
  const yFaixa = 296
  const numStr = String(dados.totalLidosAno)
  ctx.fillStyle = '#E7C873'
  ctx.font = `400 186px ${FONT_SERIF}`
  ctx.fillText(numStr, padX, yFaixa)

  const numW = ctx.measureText(numStr).width
  const dirX = padX + numW + 34
  const dirW = W - padX - dirX

  ctx.fillStyle = '#FAF6EE'
  ctx.font = `600 36px ${FONT_SANS}`
  ctx.fillText(
    truncarTexto(
      ctx,
      dados.totalLidosAno === 1 ? 'Livro lido' : 'Livros lidos',
      dirW,
    ),
    dirX,
    yFaixa + 22,
  )

  ctx.fillStyle = '#E7C873'
  ctx.font = `600 36px ${FONT_SANS}`
  ctx.fillText(`em ${dados.ano}`, dirX, yFaixa + 68)

  // Pill da personalidade logo abaixo de "em 2026"
  desenharEmblemaCanvas(ctx, dados.perfilLeitor.id, dirX + 26, yFaixa + 148, 26, {
    fundo: 'rgba(231, 200, 115, 0.15)',
    anel: 'rgba(231, 200, 115, 0.55)',
    traco: '#E7C873',
  })
  ctx.fillStyle = 'rgba(250, 246, 238, 0.90)'
  fitFontSize(ctx, dados.perfilLeitor.titulo, dirW - 68, 30, 22, '500', FONT_SANS)
  ctx.fillText(truncarTexto(ctx, dados.perfilLeitor.titulo, dirW - 68), dirX + 66, yFaixa + 132)

  // Seção central: 3 livros que marcaram o ano
  const ySecao = 536
  ctx.fillStyle = '#E7C873'
  ctx.font = `500 24px ${FONT_MONO}`
  ctx.fillText(`LIVROS QUE MARCARAM MEU ${dados.ano}`, padX, ySecao)

  const livros = dados.destaquesLivros.slice(0, 3)
  const yCards = ySecao + 48
  const cardH = 248
  const cardGap = 24

  if (livros.length > 0) {
    livros.forEach((livro, i) => {
      const cy = yCards + i * (cardH + cardGap)
      drawRoundRect(ctx, padX, cy, larguraUtil, cardH, 28)
      ctx.fillStyle = 'rgba(250, 246, 238, 0.06)'
      ctx.fill()
      ctx.strokeStyle = i === 0 ? 'rgba(231, 200, 115, 0.42)' : 'rgba(250, 246, 238, 0.14)'
      ctx.lineWidth = i === 0 ? 1.8 : 1.2
      ctx.stroke()

      ctx.fillStyle = '#E7C873'
      ctx.font = `500 32px ${FONT_MONO}`
      ctx.fillText(`0${i + 1}`, padX + 34, cy + 40)

      const textoX = padX + 106
      const textoW = larguraUtil - 140

      ctx.fillStyle = '#FAF6EE'
      ctx.font = `400 44px ${FONT_SERIF}`
      const fimTituloY = drawWrappedText(ctx, livro.titulo, textoX, cy + 36, textoW, 54, 2)

      if (livro.autor) {
        ctx.fillStyle = 'rgba(250, 246, 238, 0.72)'
        ctx.font = `400 30px ${FONT_SANS}`
        ctx.fillText(truncarTexto(ctx, livro.autor, textoW), textoX, Math.max(cy + 148, fimTituloY + 12))
      }
    })
  } else {
    drawRoundRect(ctx, padX, yCards, larguraUtil, 340, 28)
    ctx.fillStyle = 'rgba(250, 246, 238, 0.06)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(231, 200, 115, 0.30)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = '#FAF6EE'
    ctx.font = `400 46px ${FONT_SERIF}`
    drawWrappedText(
      ctx,
      'Sua estante deste ano está pronta para os próximos capítulos.',
      padX + 42,
      yCards + 76,
      larguraUtil - 84,
      60,
      3,
    )
  }

  // Faixa de resumo abaixo dos livros (3 colunas com Ranking completo)
  const yResumo = 1446
  const resumoH = 188
  drawRoundRect(ctx, padX, yResumo, larguraUtil, resumoH, 26)
  ctx.fillStyle = 'rgba(250, 246, 238, 0.045)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(250, 246, 238, 0.12)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  const gapCols = 22
  const colW = (larguraUtil - 64 - gapCols * 2) / 3
  const melhorVal = dados.melhorMes
    ? `${dados.melhorMes.nome} (${dados.melhorMes.total})`
    : 'Em aberto'
  const genVal = dados.generoFavorito ? dados.generoFavorito.nome : 'Diversos'
  const rkVal =
    dados.ranking?.geral && dados.ranking.geralTotal
      ? `#${dados.ranking.geral} de ${dados.ranking.geralTotal}`
      : dados.ranking?.turma && dados.ranking.turmaTotal
        ? `#${dados.ranking.turma} de ${dados.ranking.turmaTotal}`
        : `${dados.selosConquistados.length} selos`

  const colsResumo = [
    { label: 'MELHOR MÊS', valor: melhorVal },
    { label: 'GÊNERO FAVORITO', valor: genVal },
    { label: 'RANKING', valor: rkVal },
  ]

  colsResumo.forEach((col, i) => {
    const cx = padX + 32 + i * (colW + gapCols)
    ctx.fillStyle = '#E7C873'
    ctx.font = `500 20px ${FONT_MONO}`
    ctx.fillText(col.label, cx, yResumo + 36)

    ctx.fillStyle = '#FAF6EE'
    fitFontSize(ctx, col.valor, colW, 34, 22, '600', FONT_SANS)
    ctx.fillText(truncarTexto(ctx, col.valor, colW), cx, yResumo + 88)
  })

  desenharRodapeInstitucional(ctx, padX, {
    divider: 'rgba(250, 246, 238, 0.14)',
    biblioteca: '#E7C873',
    escola: 'rgba(250, 246, 238, 0.78)',
  })
}

export async function gerarBlobRetrospectivaPNG(
  dados: DadosRetrospectiva,
  variante: VarianteCardRetro = 'classico',
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Geração de imagem disponível apenas no navegador.')
  }

  try {
    await document.fonts?.ready
  } catch {
    // Segue com fallbacks do sistema se fonts API falhar
  }

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Contexto 2D indisponível.')

  if (variante === 'pergaminho') {
    renderVarianteEditorial(ctx, dados, 'pergaminho')
  } else if (variante === 'estante') {
    renderVarianteEstante(ctx, dados)
  } else {
    renderVarianteEditorial(ctx, dados, 'classico')
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob) resolve(blob)
        else reject(new Error('Falha ao gerar arquivo PNG.'))
      },
      'image/png',
      1,
    )
  })
}

function dispararDownload(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function baixarRetrospectivaPNG(
  dados: DadosRetrospectiva,
  variante: VarianteCardRetro = 'classico',
): Promise<void> {
  const blob = await gerarBlobRetrospectivaPNG(dados, variante)
  const slug = slugArquivo(dados.aluno.nomeCurto) || 'leitor'
  dispararDownload(blob, `retrospectiva_${dados.ano}_${slug}_${variante}.png`)
}

export async function compartilharRetrospectivaPNG(
  dados: DadosRetrospectiva,
  variante: VarianteCardRetro = 'classico',
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await gerarBlobRetrospectivaPNG(dados, variante)
  const slug = slugArquivo(dados.aluno.nomeCurto) || 'leitor'
  const nomeArquivo = `retrospectiva_${dados.ano}_${slug}_${variante}.png`
  const file = new File([blob], nomeArquivo, { type: 'image/png' })

  if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function') {
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Minha Retrospectiva ${dados.ano} — Biblioteca Clarice Lispector`,
          text: `Li ${dados.totalLidosAno} ${dados.totalLidosAno === 1 ? 'livro' : 'livros'} em ${dados.ano} na Biblioteca Clarice Lispector!`,
        })
        return 'shared'
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return 'cancelled'
      }
    }
  }

  dispararDownload(blob, nomeArquivo)
  return 'downloaded'
}
