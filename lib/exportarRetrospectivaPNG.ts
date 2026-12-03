import type { DadosRetrospectiva, PerfilId } from './retrospectiva'

const W = 1080
const H = 1920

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

function slugArquivo(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

/** Medalhão vetorial dourado para a Personalidade Literária (sem emojis). */
function desenharEmblemaCanvas(
  ctx: CanvasRenderingContext2D,
  perfilId: PerfilId,
  cx: number,
  cy: number,
  r: number,
) {
  ctx.save()

  // Fundo e anéis do medalhão
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(231, 200, 115, 0.14)'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = 'rgba(231, 200, 115, 0.55)'
  ctx.stroke()

  ctx.beginPath()
  ctx.setLineDash([3, 5])
  ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2)
  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(231, 200, 115, 0.45)'
  ctx.stroke()
  ctx.setLineDash([])

  // Traço central
  ctx.strokeStyle = '#e7c873'
  ctx.fillStyle = '#e7c873'
  ctx.lineWidth = 2.8
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const s = r * 0.48

  if (perfilId === 'alma-de-biblioteca') {
    // Frontão e 3 colunas clássicas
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
    // Chama dupla estilizada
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
    // Globo com meridianos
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
    // Raio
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
    // Pena de escrita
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
    // Pilha de 3 livros
    drawRoundRect(ctx, cx - s * 0.8, cy - s * 0.82, s * 1.6, s * 0.42, 4)
    ctx.stroke()
    drawRoundRect(ctx, cx - s * 0.95, cy - s * 0.22, s * 1.75, s * 0.42, 4)
    ctx.stroke()
    drawRoundRect(ctx, cx - s * 0.72, cy + s * 0.38, s * 1.55, s * 0.42, 4)
    ctx.stroke()
  } else if (perfilId === 'desbravador-paginas') {
    // Broto/folha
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
    // Estrela de 4 pontas (Próximo Capítulo)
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

export async function gerarBlobRetrospectivaPNG(dados: DadosRetrospectiva): Promise<Blob> {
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

  const fontSerif = '"DM Serif Display", Georgia, serif'
  const fontSans = '"DM Sans", system-ui, -apple-system, sans-serif'
  const fontMono = '"DM Mono", ui-monospace, monospace'

  // 1. Fundo editorial escuro com brilhos sutis
  ctx.fillStyle = '#141210'
  ctx.fillRect(0, 0, W, H)

  const gradOuro = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 720)
  gradOuro.addColorStop(0, 'rgba(231, 200, 115, 0.20)')
  gradOuro.addColorStop(1, 'rgba(231, 200, 115, 0)')
  ctx.fillStyle = gradOuro
  ctx.fillRect(0, 0, W, H)

  const gradEsmeralda = ctx.createRadialGradient(W * 0.15, H * 0.82, 20, W * 0.15, H * 0.82, 700)
  gradEsmeralda.addColorStop(0, 'rgba(16, 185, 129, 0.16)')
  gradEsmeralda.addColorStop(1, 'rgba(16, 185, 129, 0)')
  ctx.fillStyle = gradEsmeralda
  ctx.fillRect(0, 0, W, H)

  // Moldura dupla estilo passaporte
  ctx.strokeStyle = 'rgba(231, 200, 115, 0.28)'
  ctx.lineWidth = 2
  drawRoundRect(ctx, 40, 40, W - 80, H - 80, 36)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.lineWidth = 1
  drawRoundRect(ctx, 54, 54, W - 108, H - 108, 28)
  ctx.stroke()

  const padX = 92

  // 2. Cabeçalho institucional
  ctx.fillStyle = '#e7c873'
  ctx.font = `500 22px ${fontMono}`
  ctx.textBaseline = 'top'
  ctx.fillText('REPÚBLICA DA LEITURA', padX, 96)

  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.fillText(`RETROSPECTIVA ${dados.ano}`, W - padX, 96)
  ctx.textAlign = 'left'

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padX, 144)
  ctx.lineTo(W - padX, 144)
  ctx.stroke()

  // 3. Nome do aluno + Turma
  ctx.fillStyle = '#faf8f4'
  ctx.font = `400 54px ${fontSerif}`
  const y = drawWrappedText(ctx, dados.aluno.nome.toUpperCase(), padX, 182, W - padX * 2, 62, 2)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.60)'
  ctx.font = `500 24px ${fontMono}`
  const metaAluno = dados.aluno.turma
    ? `${dados.aluno.turma} · MAT. ${dados.aluno.matricula}`
    : `MAT. ${dados.aluno.matricula}`
  ctx.fillText(metaAluno, padX, y + 10)

  // 4. Número gigante em serif
  const yHero = y + 72
  ctx.fillStyle = '#e7c873'
  ctx.font = `400 184px ${fontSerif}`
  ctx.fillText(String(dados.totalLidosAno), padX, yHero)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.font = `600 26px ${fontMono}`
  const rotuloLivros =
    dados.totalLidosAno === 1
      ? `LIVRO CARIMBADO EM ${dados.ano}`
      : `LIVROS CARIMBADOS EM ${dados.ano}`
  ctx.fillText(rotuloLivros, padX, yHero + 190)

  // 5. Card de Personalidade Literária com emblema vetorial desenhado
  const yPerfil = yHero + 258
  const perfilH = 224
  drawRoundRect(ctx, padX, yPerfil, W - padX * 2, perfilH, 28)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(231, 200, 115, 0.25)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  const badgeR = 36
  const badgeCx = padX + 34 + badgeR
  const badgeCy = yPerfil + 66
  desenharEmblemaCanvas(ctx, dados.perfilLeitor.id, badgeCx, badgeCy, badgeR)

  const textoPerfilX = badgeCx + badgeR + 24
  const textoPerfilMaxW = W - padX - 34 - textoPerfilX

  ctx.fillStyle = '#e7c873'
  ctx.font = `500 20px ${fontMono}`
  ctx.fillText('PERSONALIDADE LITERÁRIA', textoPerfilX, yPerfil + 28)

  ctx.fillStyle = '#ffffff'
  ctx.font = `400 42px ${fontSerif}`
  ctx.fillText(
    truncarTexto(ctx, dados.perfilLeitor.titulo, textoPerfilMaxW),
    textoPerfilX,
    yPerfil + 62,
  )

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
  ctx.font = `400 24px ${fontSans}`
  drawWrappedText(ctx, dados.perfilLeitor.frase, padX + 34, yPerfil + 132, W - padX * 2 - 68, 34, 2)

  // 6. Grade 2x2 de destaques
  const yGrid = yPerfil + perfilH + 28
  const gap = 22
  const cardW = (W - padX * 2 - gap) / 2
  const cardH = 152

  const melhorMesVal = dados.melhorMes
    ? `${dados.melhorMes.nome} (${dados.melhorMes.total})`
    : 'Em aberto'
  const generoVal = dados.generoFavorito ? dados.generoFavorito.nome : '—'
  const rankingVal =
    dados.ranking?.geral && dados.ranking.geralTotal
      ? `#${dados.ranking.geral} de ${dados.ranking.geralTotal}`
      : dados.emLeituraAgora > 0
        ? `${dados.emLeituraAgora} em leitura`
        : '—'
  const rankingSub =
    dados.ranking?.topPercentual && dados.ranking.geral
      ? `Top ${dados.ranking.topPercentual}% da escola`
      : 'Na escola'
  const selosVal =
    dados.selosConquistados.length === 1
      ? '1 selo'
      : `${dados.selosConquistados.length} selos`

  const mesesSub = `${dados.mesesAtivos} ${dados.mesesAtivos === 1 ? 'mês ativo' : 'meses ativos'}`
  const generosSub = `${dados.generosDistintos} ${dados.generosDistintos === 1 ? 'gênero' : 'gêneros'}`

  const cards = [
    { label: 'MELHOR MÊS', valor: melhorMesVal, sub: mesesSub },
    { label: 'GÊNERO FAVORITO', valor: generoVal, sub: generosSub },
    { label: 'RANKING NA ESCOLA', valor: rankingVal, sub: rankingSub },
    {
      label: 'SELOS CONQUISTADOS',
      valor: selosVal,
      sub: dados.autorFavorito ? `Top autor: ${dados.autorFavorito.nome}` : 'Passaporte oficial',
    },
  ]

  cards.forEach((c, idx) => {
    const col = idx % 2
    const row = Math.floor(idx / 2)
    const cx = padX + col * (cardW + gap)
    const cy = yGrid + row * (cardH + gap)

    drawRoundRect(ctx, cx, cy, cardW, cardH, 22)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)'
    ctx.font = `500 18px ${fontMono}`
    ctx.fillText(c.label, cx + 26, cy + 24)

    ctx.fillStyle = '#faf8f4'
    ctx.font = `600 32px ${fontSans}`
    ctx.fillText(truncarTexto(ctx, c.valor, cardW - 52), cx + 26, cy + 60)

    ctx.fillStyle = '#e7c873'
    ctx.font = `400 20px ${fontSans}`
    ctx.fillText(truncarTexto(ctx, c.sub, cardW - 52), cx + 26, cy + 106)
  })

  // 7. Mini gráfico mensal (12 barras)
  const yChart = yGrid + cardH * 2 + gap + 36
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)'
  ctx.font = `500 18px ${fontMono}`
  ctx.fillText(`RITMO MENSAL DE ${dados.ano}`, padX, yChart)

  const maxMes = Math.max(...dados.porMes.map(m => m.total), 1)
  const barAreaW = W - padX * 2
  const barSlot = barAreaW / 12
  const barW = Math.floor(barSlot * 0.52)
  const chartBaseY = yChart + 132
  const maxBarH = 88

  dados.porMes.forEach((m, i) => {
    const bx = padX + i * barSlot + (barSlot - barW) / 2
    const bh = m.total > 0 ? Math.max(12, Math.round((m.total / maxMes) * maxBarH)) : 6
    const isPico = dados.melhorMes?.mesIndex === m.mesIndex && m.total > 0

    drawRoundRect(ctx, bx, chartBaseY - bh, barW, bh, 6)
    ctx.fillStyle = isPico
      ? '#e7c873'
      : m.total > 0
        ? 'rgba(255, 255, 255, 0.55)'
        : 'rgba(255, 255, 255, 0.12)'
    ctx.fill()

    ctx.fillStyle = isPico ? '#e7c873' : 'rgba(255, 255, 255, 0.45)'
    ctx.font = `500 17px ${fontMono}`
    ctx.textAlign = 'center'
    ctx.fillText(m.sigla[0], bx + barW / 2, chartBaseY + 12)
  })
  ctx.textAlign = 'left'

  // 8. Destaques da estante (até 4 livros)
  const yLivros = chartBaseY + 62
  const livrosLista = dados.destaquesLivros.slice(0, 4)
  if (livrosLista.length > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)'
    ctx.font = `500 18px ${fontMono}`
    ctx.fillText('DESTAQUES DA ESTANTE', padX, yLivros)

    livrosLista.forEach((livro, i) => {
      const ly = yLivros + 36 + i * 54
      ctx.fillStyle = '#e7c873'
      ctx.font = `500 22px ${fontMono}`
      ctx.fillText(`0${i + 1}`, padX, ly)

      ctx.fillStyle = '#faf8f4'
      ctx.font = `500 25px ${fontSans}`
      const textoLivro = livro.autor ? `${livro.titulo} · ${livro.autor}` : livro.titulo
      ctx.fillText(truncarTexto(ctx, textoLivro, W - padX * 2 - 48), padX + 48, ly - 1)
    })
  }

  // 9. Rodapé institucional + MRZ decorativo
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padX, H - 150)
  ctx.lineTo(W - padX, H - 150)
  ctx.stroke()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
  ctx.font = `500 19px ${fontMono}`
  ctx.fillText('BIBLIOTECA CLARICE LISPECTOR · EEEP PROF. JOSÉ AUGUSTO TORRES', padX, H - 126)

  ctx.fillStyle = 'rgba(231, 200, 115, 0.50)'
  ctx.font = `400 18px ${fontMono}`
  const mrzBase = `P<BRA<${slugArquivo(dados.aluno.nome).toUpperCase().replace(/_/g, '<')}<<${dados.ano}<<CLARICE<<<<<<<<<<<<<<<<<<<`
  ctx.fillText(mrzBase.slice(0, 52), padX, H - 94)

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

export async function baixarRetrospectivaPNG(dados: DadosRetrospectiva): Promise<void> {
  const blob = await gerarBlobRetrospectivaPNG(dados)
  const slug = slugArquivo(dados.aluno.nome) || String(dados.aluno.matricula)
  dispararDownload(blob, `retrospectiva_${dados.ano}_${slug}.png`)
}

export async function compartilharRetrospectivaPNG(
  dados: DadosRetrospectiva,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await gerarBlobRetrospectivaPNG(dados)
  const slug = slugArquivo(dados.aluno.nome) || String(dados.aluno.matricula)
  const nomeArquivo = `retrospectiva_${dados.ano}_${slug}.png`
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
