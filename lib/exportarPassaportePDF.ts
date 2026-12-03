import type jsPDF from 'jspdf'
import type { Carimbo, Selo, ResumoPassaporte } from './selos'
import { formatarTitulo } from './retrospectiva'
import { hojeLocal, iniciais } from './utils'

export type PassaporteParaPDF = {
  aluno: {
    nome: string
    matricula: number
    turma: string
  }
  resumo: ResumoPassaporte
  selos: Selo[]
  carimbos: Carimbo[]
  ranking: {
    turma: number | null
    turmaTotal: number
    geral: number | null
    geralTotal: number
    totalAluno: number
  } | null
}

type RGB = [number, number, number]

const COR_CARVAO: RGB = [22, 20, 18]
const COR_DOURADO: RGB = [200, 162, 74]
const COR_PERGAMINHO: RGB = [250, 248, 244]
const COR_BORDA: RGB = [228, 224, 216]
const COR_TEXTO: RGB = [26, 25, 23]
const COR_SECUNDARIO: RGB = [107, 114, 128]

function fmtData(d: string | null | undefined): string {
  if (!d) return ''
  const [data] = d.split('T')
  const [y, m, day] = data.split('-').map(Number)
  if (!y || !m || !day) return ''
  return new Date(y, m - 1, day).toLocaleDateString('pt-BR')
}

function mrzClean(raw: string, tamanho: number): string {
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '<')
  return base.length >= tamanho ? base.slice(0, tamanho) : base + '<'.repeat(tamanho - base.length)
}

function mrzNome(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  const sobrenome = partes.length > 1 ? partes.slice(1).join('<') : partes[0] ?? ''
  const primeiro = partes.length > 1 ? partes[0] : ''
  return mrzClean(`${sobrenome}<<${primeiro}`, 28)
}

function coresSeloPDF(seloId: string): { fundo: RGB; anel: RGB; traco: RGB } {
  const grupo = seloId.split('-')[0]
  if (grupo === 'volume') return { fundo: [236, 253, 245], anel: [110, 231, 183], traco: [5, 150, 105] }
  if (grupo === 'tipos') return { fundo: [245, 243, 255], anel: [196, 181, 253], traco: [124, 58, 237] }
  if (grupo === 'generos') return { fundo: [240, 249, 255], anel: [125, 211, 252], traco: [2, 132, 199] }
  if (grupo === 'constancia') return { fundo: [255, 251, 235], anel: [252, 211, 77], traco: [180, 83, 9] }
  return { fundo: [253, 248, 235], anel: [231, 200, 115], traco: [154, 113, 22] }
}

/** Desenha o medalhão vetorial do selo direto no PDF (zero emojis). */
function desenharSeloPDF(doc: jsPDF, seloId: string, cx: number, cy: number, r: number) {
  const idBase = seloId.startsWith('especial-leitor-do-ano') ? 'especial-leitor-do-ano' : seloId
  const { fundo, anel, traco } = coresSeloPDF(idBase)

  doc.setFillColor(...fundo)
  doc.setDrawColor(...anel)
  doc.setLineWidth(0.35)
  doc.circle(cx, cy, r, 'FD')

  doc.setLineWidth(0.2)
  doc.circle(cx, cy, r * 0.82, 'S')

  doc.setDrawColor(...traco)
  doc.setFillColor(...traco)
  doc.setLineWidth(0.45)

  const s = r * 0.45

  switch (idBase) {
    case 'volume-1': {
      // Broto / folhas em curva orgânica
      doc.line(cx, cy + s * 0.85, cx, cy - s * 0.25)
      doc.line(cx - s * 0.48, cy + s * 0.85, cx + s * 0.48, cy + s * 0.85)
      doc.lines(
        [
          [0.05 * s, -0.58 * s, 0.45 * s, -0.76 * s, 0.85 * s, -0.73 * s],
          [-0.05 * s, 0.55 * s, -0.45 * s, 0.73 * s, -0.85 * s, 0.73 * s],
        ],
        cx,
        cy - s * 0.05,
        [1, 1],
        'S',
        true,
      )
      doc.lines(
        [
          [-0.05 * s, -0.45 * s, -0.38 * s, -0.62 * s, -0.72 * s, -0.60 * s],
          [0.05 * s, 0.42 * s, 0.38 * s, 0.60 * s, 0.72 * s, 0.60 * s],
        ],
        cx,
        cy + s * 0.28,
        [1, 1],
        'S',
        true,
      )
      break
    }
    case 'volume-5': {
      // Livro aberto
      doc.rect(cx - s * 0.9, cy - s * 0.6, s * 0.9, s * 1.2, 'S')
      doc.rect(cx, cy - s * 0.6, s * 0.9, s * 1.2, 'S')
      doc.line(cx - s * 0.65, cy - s * 0.2, cx - s * 0.2, cy - s * 0.2)
      doc.line(cx - s * 0.65, cy + s * 0.2, cx - s * 0.2, cy + s * 0.2)
      doc.line(cx + s * 0.2, cy - s * 0.2, cx + s * 0.65, cy - s * 0.2)
      doc.line(cx + s * 0.2, cy + s * 0.2, cx + s * 0.65, cy + s * 0.2)
      break
    }
    case 'volume-10': {
      // Pilha de 3 livros
      doc.roundedRect(cx - s * 0.75, cy - s * 0.8, s * 1.5, s * 0.42, 0.5, 0.5, 'S')
      doc.roundedRect(cx - s * 0.9, cy - s * 0.2, s * 1.65, s * 0.42, 0.5, 0.5, 'S')
      doc.roundedRect(cx - s * 0.65, cy + s * 0.4, s * 1.45, s * 0.42, 0.5, 0.5, 'S')
      break
    }
    case 'volume-25': {
      // Capelo acadêmico
      doc.line(cx - s, cy - s * 0.15, cx, cy - s * 0.7)
      doc.line(cx, cy - s * 0.7, cx + s, cy - s * 0.15)
      doc.line(cx + s, cy - s * 0.15, cx, cy + s * 0.4)
      doc.line(cx, cy + s * 0.4, cx - s, cy - s * 0.15)
      doc.rect(cx - s * 0.55, cy + s * 0.15, s * 1.1, s * 0.55, 'S')
      doc.line(cx + s * 0.9, cy - s * 0.1, cx + s * 0.9, cy + s * 0.7)
      break
    }
    case 'volume-50': {
      // Troféu
      doc.rect(cx - s * 0.55, cy - s * 0.75, s * 1.1, s * 0.95, 'S')
      doc.line(cx, cy + s * 0.2, cx, cy + s * 0.75)
      doc.line(cx - s * 0.55, cy + s * 0.75, cx + s * 0.55, cy + s * 0.75)
      doc.line(cx - s * 0.55, cy - s * 0.55, cx - s * 0.9, cy - s * 0.55)
      doc.line(cx - s * 0.9, cy - s * 0.55, cx - s * 0.7, cy - s * 0.05)
      doc.line(cx + s * 0.55, cy - s * 0.55, cx + s * 0.9, cy - s * 0.55)
      doc.line(cx + s * 0.9, cy - s * 0.55, cx + s * 0.7, cy - s * 0.05)
      break
    }
    case 'volume-100': {
      // Estrela radiante
      doc.triangle(cx, cy - s, cx - s * 0.75, cy + s * 0.45, cx + s * 0.75, cy + s * 0.45, 'S')
      doc.triangle(cx, cy + s * 0.9, cx - s * 0.75, cy - s * 0.45, cx + s * 0.75, cy - s * 0.45, 'S')
      break
    }
    case 'tipos-3':
    case 'tipos-5': {
      // Facetas sobrepostas
      doc.rect(cx - s * 0.75, cy - s * 0.75, s * 0.95, s * 0.95, 'S')
      doc.rect(cx - s * 0.2, cy - s * 0.2, s * 0.95, s * 0.95, 'S')
      break
    }
    case 'generos-3': {
      // Bússola
      doc.circle(cx, cy, s * 0.85, 'S')
      doc.triangle(cx + s * 0.45, cy - s * 0.45, cx - s * 0.15, cy - s * 0.15, cx + s * 0.15, cy + s * 0.15, 'FD')
      doc.triangle(cx - s * 0.45, cy + s * 0.45, cx - s * 0.15, cy - s * 0.15, cx + s * 0.15, cy + s * 0.15, 'S')
      break
    }
    case 'generos-5': {
      // Mapa dobrado
      doc.line(cx - s * 0.9, cy - s * 0.5, cx - s * 0.3, cy - s * 0.75)
      doc.line(cx - s * 0.3, cy - s * 0.75, cx + s * 0.3, cy - s * 0.5)
      doc.line(cx + s * 0.3, cy - s * 0.5, cx + s * 0.9, cy - s * 0.75)
      doc.line(cx + s * 0.9, cy - s * 0.75, cx + s * 0.9, cy + s * 0.5)
      doc.line(cx + s * 0.9, cy + s * 0.5, cx + s * 0.3, cy + s * 0.75)
      doc.line(cx + s * 0.3, cy + s * 0.75, cx - s * 0.3, cy + s * 0.5)
      doc.line(cx - s * 0.3, cy + s * 0.5, cx - s * 0.9, cy + s * 0.75)
      doc.line(cx - s * 0.9, cy + s * 0.75, cx - s * 0.9, cy - s * 0.5)
      doc.line(cx - s * 0.3, cy - s * 0.75, cx - s * 0.3, cy + s * 0.5)
      doc.line(cx + s * 0.3, cy - s * 0.5, cx + s * 0.3, cy + s * 0.75)
      break
    }
    case 'generos-10': {
      // Globo
      doc.circle(cx, cy, s * 0.88, 'S')
      doc.ellipse(cx, cy, s * 0.38, s * 0.88, 'S')
      doc.line(cx - s * 0.85, cy - s * 0.28, cx + s * 0.85, cy - s * 0.28)
      doc.line(cx - s * 0.85, cy + s * 0.28, cx + s * 0.85, cy + s * 0.28)
      break
    }
    case 'constancia-3':
    case 'constancia-6': {
      // Chama orgânica em curva Bézier
      doc.lines(
        [
          [0.78 * s, 0.55 * s, 0.86 * s, 1.65 * s, 0, 1.76 * s],
          [-0.86 * s, -0.11 * s, -0.78 * s, -1.21 * s, 0, -1.76 * s],
        ],
        cx,
        cy - s * 0.92,
        [1, 1],
        'S',
        true,
      )
      if (seloId === 'constancia-6') {
        doc.lines(
          [
            [0.38 * s, 0.28 * s, 0.40 * s, 0.82 * s, 0, 0.88 * s],
            [-0.40 * s, -0.06 * s, -0.38 * s, -0.60 * s, 0, -0.88 * s],
          ],
          cx,
          cy - s * 0.08,
          [1, 1],
          'S',
          true,
        )
      }
      break
    }
    case 'constancia-12': {
      // Coroa
      doc.line(cx - s * 0.85, cy + s * 0.6, cx - s * 0.75, cy - s * 0.45)
      doc.line(cx - s * 0.75, cy - s * 0.45, cx - s * 0.3, cy + s * 0.05)
      doc.line(cx - s * 0.3, cy + s * 0.05, cx, cy - s * 0.7)
      doc.line(cx, cy - s * 0.7, cx + s * 0.3, cy + s * 0.05)
      doc.line(cx + s * 0.3, cy + s * 0.05, cx + s * 0.75, cy - s * 0.45)
      doc.line(cx + s * 0.75, cy - s * 0.45, cx + s * 0.85, cy + s * 0.6)
      doc.line(cx - s * 0.85, cy + s * 0.6, cx + s * 0.85, cy + s * 0.6)
      break
    }
    case 'especial-maratonista': {
      // Raio
      doc.line(cx + s * 0.2, cy - s * 0.9, cx - s * 0.65, cy + s * 0.1)
      doc.line(cx - s * 0.65, cy + s * 0.1, cx, cy + s * 0.1)
      doc.line(cx, cy + s * 0.1, cx - s * 0.2, cy + s * 0.9)
      doc.line(cx - s * 0.2, cy + s * 0.9, cx + s * 0.65, cy - s * 0.1)
      doc.line(cx + s * 0.65, cy - s * 0.1, cx, cy - s * 0.1)
      doc.line(cx, cy - s * 0.1, cx + s * 0.2, cy - s * 0.9)
      break
    }
    default: {
      // Medalha com fita
      doc.line(cx - s * 0.45, cy - s * 0.85, cx - s * 0.15, cy - s * 0.15)
      doc.line(cx + s * 0.45, cy - s * 0.85, cx + s * 0.15, cy - s * 0.15)
      doc.circle(cx, cy + s * 0.3, s * 0.58, 'S')
      doc.circle(cx, cy + s * 0.3, s * 0.18, 'FD')
      break
    }
  }
}

export async function exportarPassaportePDF(p: PassaporteParaPDF) {
  const jsPDFModule = await import('jspdf')
  const JsPDF = jsPDFModule.default
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = 210
  const H = 297
  const M = 14
  const conteudoW = W - M * 2

  const hojeISO = hojeLocal()
  const hojeCurto = fmtData(hojeISO)
  const nomeAluno = formatarTitulo(p.aluno.nome)

  // ── 1. Capa editorial estilo "República da Leitura" ────────────────────────
  const capaY = 12
  const capaH = 62

  doc.setFillColor(...COR_CARVAO)
  doc.roundedRect(M, capaY, conteudoW, capaH, 3.5, 3.5, 'F')

  doc.setDrawColor(...COR_DOURADO)
  doc.setLineWidth(0.35)
  doc.roundedRect(M + 2, capaY + 2, conteudoW - 4, capaH - 4, 2.5, 2.5, 'S')

  // Cabeçalho da capa
  doc.setFont('courier', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...COR_DOURADO)
  doc.text('REPÚBLICA DA LEITURA', M + 6, capaY + 8)

  doc.setTextColor(210, 206, 198)
  doc.text('BIBLIOTECA CLARICE LISPECTOR', W - M - 6, capaY + 8, { align: 'right' })

  doc.setDrawColor(65, 60, 54)
  doc.setLineWidth(0.2)
  doc.line(M + 6, capaY + 11, W - M - 6, capaY + 11)

  // Moldura 3x4 em pergaminho com iniciais
  const fotoX = M + 6
  const fotoY = capaY + 14.5
  const fotoW = 24
  const fotoH = 31
  doc.setFillColor(...COR_PERGAMINHO)
  doc.setDrawColor(...COR_DOURADO)
  doc.setLineWidth(0.3)
  doc.roundedRect(fotoX, fotoY, fotoW, fotoH, 1.5, 1.5, 'FD')

  const iniciaisAluno = iniciais(nomeAluno)
  doc.setFont('times', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(...COR_CARVAO)
  doc.text(iniciaisAluno, fotoX + fotoW / 2, fotoY + fotoH / 2 + 2.5, { align: 'center' })

  doc.setFont('courier', 'normal')
  doc.setFontSize(6)
  doc.setTextColor(170, 165, 155)
  doc.text('3 x 4', fotoX + fotoW / 2, fotoY + fotoH + 3.2, { align: 'center' })

  // Dados do portador
  const dadosX = fotoX + fotoW + 7
  doc.setFont('courier', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...COR_DOURADO)
  doc.text('PASSAPORTE DE LEITURA', dadosX, capaY + 18)

  doc.setFont('times', 'bold')
  doc.setFontSize(15.5)
  doc.setTextColor(250, 248, 244)
  const nomeTrunc = doc.splitTextToSize(nomeAluno.toUpperCase(), W - M - 8 - dadosX)[0] ?? nomeAluno
  doc.text(nomeTrunc, dadosX, capaY + 25)

  // Grade de metadados na capa
  const col2X = dadosX + 54
  doc.setFont('courier', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(168, 162, 154)
  doc.text('MATRÍCULA', dadosX, capaY + 32)
  doc.text('TURMA', col2X, capaY + 32)
  doc.text('EMISSÃO', dadosX, capaY + 41)
  doc.text('CARIMBOS', col2X, capaY + 41)

  doc.setFont('courier', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(250, 248, 244)
  doc.text(String(p.aluno.matricula), dadosX, capaY + 36.2)
  doc.text(p.aluno.turma || '—', col2X, capaY + 36.2)
  doc.text(hojeCurto, dadosX, capaY + 45.2)
  doc.setTextColor(...COR_DOURADO)
  doc.text(String(p.resumo.lidos), col2X, capaY + 45.2)

  // Linha MRZ inferior dentro da capa
  doc.setDrawColor(55, 51, 46)
  doc.line(M + 6, capaY + 50.5, W - M - 6, capaY + 50.5)
  doc.setFont('courier', 'normal')
  doc.setFontSize(6.8)
  doc.setTextColor(175, 168, 156)
  doc.text(`P<BRA${mrzNome(nomeAluno)}<<<<<<<<<<<<<<<<`, M + 6, capaY + 55)
  doc.text(
    `${mrzClean(String(p.aluno.matricula), 10)}BRA${mrzClean(p.aluno.turma || '', 6)}<<<<<<<<<<<<<<<<<<<<`,
    M + 6,
    capaY + 58.3,
  )

  // ── 2. Grade de 4 KPIs em cards arredondados ───────────────────────────────
  let y = capaY + capaH + 7
  const kpiGap = 3.5
  const kpiW = (conteudoW - kpiGap * 3) / 4
  const kpiH = 18

  const kpis = [
    { valor: p.resumo.lidos, rotulo: p.resumo.lidos === 1 ? 'CARIMBO' : 'CARIMBOS' },
    { valor: p.resumo.emLeitura, rotulo: 'EM LEITURA' },
    { valor: p.resumo.generosDistintos, rotulo: p.resumo.generosDistintos === 1 ? 'GÊNERO' : 'GÊNEROS' },
    {
      valor: p.resumo.mesesConsecutivos,
      rotulo: p.resumo.mesesConsecutivos === 1 ? 'MÊS SEGUIDO' : 'MESES SEGUIDOS',
    },
  ]

  kpis.forEach((k, idx) => {
    const kx = M + idx * (kpiW + kpiGap)
    doc.setFillColor(...COR_PERGAMINHO)
    doc.setDrawColor(...COR_BORDA)
    doc.setLineWidth(0.25)
    doc.roundedRect(kx, y, kpiW, kpiH, 2, 2, 'FD')

    doc.setFont('courier', 'bold')
    doc.setFontSize(15)
    doc.setTextColor(...COR_TEXTO)
    doc.text(String(k.valor), kx + kpiW / 2, y + 9.2, { align: 'center' })

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(...COR_SECUNDARIO)
    doc.text(k.rotulo, kx + kpiW / 2, y + 14.5, { align: 'center' })
  })

  y += kpiH + 6

  // ── 3. Faixa de Ranking do Ano ─────────────────────────────────────────────
  if (p.ranking) {
    const anoAtual = hojeISO.slice(0, 4)
    const rkH = 17
    doc.setFillColor(...COR_PERGAMINHO)
    doc.setDrawColor(...COR_BORDA)
    doc.roundedRect(M, y, conteudoW, rkH, 2, 2, 'FD')

    doc.setFillColor(...COR_DOURADO)
    doc.rect(M, y, 1.8, rkH, 'F')

    const colsRk: Array<{ label: string; valor: string; x: number }> = [
      {
        label: `NA TURMA (${anoAtual})`,
        valor: p.ranking.turma ? `#${p.ranking.turma} de ${p.ranking.turmaTotal}` : '—',
        x: M + 8,
      },
      {
        label: 'GERAL NA ESCOLA',
        valor: p.ranking.geral ? `#${p.ranking.geral} de ${p.ranking.geralTotal}` : '—',
        x: M + 68,
      },
      {
        label: 'LIVROS NO ANO',
        valor: `${p.ranking.totalAluno} ${p.ranking.totalAluno === 1 ? 'livro' : 'livros'}`,
        x: M + 132,
      },
    ]

    for (const c of colsRk) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.5)
      doc.setTextColor(...COR_SECUNDARIO)
      doc.text(c.label, c.x, y + 6)

      doc.setFont('courier', 'bold')
      doc.setFontSize(10.5)
      doc.setTextColor(...COR_TEXTO)
      doc.text(c.valor, c.x, y + 12.5)
    }

    y += rkH + 7
  }

  // ── 4. Selos Conquistados em grade visual de medalhões desenhados ──────────
  const conquistados = p.selos.filter(s => s.conquistado)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...COR_SECUNDARIO)
  doc.text(`SELOS CONQUISTADOS (${conquistados.length} DE ${p.selos.length})`, M, y)
  y += 4

  if (conquistados.length > 0) {
    const colGap = 4
    const cardW = (conteudoW - colGap) / 2
    const cardH = 18
    const rowGap = 3

    for (let i = 0; i < conquistados.length; i += 2) {
      if (y + cardH > H - 22) {
        doc.addPage()
        y = 18
      }

      const par = conquistados.slice(i, i + 2)
      par.forEach((selo, j) => {
        const cxCard = M + j * (cardW + colGap)
        doc.setFillColor(255, 255, 255)
        doc.setDrawColor(...COR_BORDA)
        doc.setLineWidth(0.25)
        doc.roundedRect(cxCard, y, cardW, cardH, 2, 2, 'FD')

        // Medalhão vetorial à esquerda
        desenharSeloPDF(doc, selo.id, cxCard + 9.5, y + cardH / 2, 5.8)

        // Textos
        const tx = cxCard + 18.5
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9)
        doc.setTextColor(...COR_TEXTO)
        doc.text(selo.nome, tx, y + 6.5)

        if (selo.dataConquista) {
          doc.setFont('courier', 'normal')
          doc.setFontSize(7)
          doc.setTextColor(...COR_SECUNDARIO)
          doc.text(fmtData(selo.dataConquista), cxCard + cardW - 3.5, y + 6.5, { align: 'right' })
        }

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.5)
        doc.setTextColor(...COR_SECUNDARIO)
        const descLine = doc.splitTextToSize(selo.descricao, cardW - 22)[0] ?? selo.descricao
        doc.text(descLine, tx, y + 12.2)
      })

      y += cardH + rowGap
    }
    y += 4
  } else {
    doc.setFillColor(...COR_PERGAMINHO)
    doc.setDrawColor(...COR_BORDA)
    doc.roundedRect(M, y, conteudoW, 13, 2, 2, 'FD')
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8.5)
    doc.setTextColor(...COR_SECUNDARIO)
    doc.text('Nenhum selo conquistado ainda. Devolva seu primeiro livro para começar!', M + 5, y + 8)
    y += 18
  }

  // ── 5. Carimbos do Passaporte (tabela editorial) ───────────────────────────
  if (y > H - 42) {
    doc.addPage()
    y = 18
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...COR_SECUNDARIO)
  doc.text(`CARIMBOS DO PASSAPORTE (${p.carimbos.length})`, M, y)
  y += 3

  if (p.carimbos.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Data', 'Título', 'Autor', 'Gênero', 'Status']],
      body: p.carimbos.map(c => [
        fmtData(c.data_devolucao_real ?? c.data_saida),
        c.titulo ? formatarTitulo(c.titulo) : '(Sem título)',
        c.autor ? formatarTitulo(c.autor) : '—',
        c.genero ? formatarTitulo(c.genero) : '—',
        c.em_atraso ? 'Em atraso' : c.status === 'DEVOLVIDO' ? 'Carimbado' : 'Em leitura',
      ]),
      headStyles: {
        fillColor: COR_CARVAO,
        textColor: [250, 248, 244],
        fontStyle: 'bold',
        fontSize: 8,
        cellPadding: 2.8,
      },
      bodyStyles: {
        fontSize: 7.8,
        textColor: COR_TEXTO,
        cellPadding: 2.5,
      },
      alternateRowStyles: { fillColor: COR_PERGAMINHO },
      columnStyles: {
        0: { cellWidth: 22, halign: 'center', font: 'courier' },
        1: { cellWidth: 68 },
        2: { cellWidth: 42 },
        3: { cellWidth: 28 },
        4: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      },
      didParseCell(data) {
        if (data.section === 'body' && data.column.index === 4) {
          const val = String(data.cell.raw ?? '')
          if (val === 'Carimbado') {
            data.cell.styles.textColor = [5, 150, 105]
          } else if (val === 'Em atraso') {
            data.cell.styles.textColor = [185, 28, 28]
          } else {
            data.cell.styles.textColor = [180, 83, 9]
          }
        }
      },
      margin: { left: M, right: M, bottom: 18 },
    })
  } else {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8.5)
    doc.setTextColor(...COR_SECUNDARIO)
    doc.text('Nenhum empréstimo registrado ainda.', M, y + 6)
  }

  // ── 6. Rodapé institucional em todas as páginas ────────────────────────────
  const totalPaginas = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages()
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i)
    doc.setDrawColor(...COR_BORDA)
    doc.setLineWidth(0.2)
    doc.line(M, H - 12.5, W - M, H - 12.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...COR_SECUNDARIO)
    doc.text(
      `Biblioteca Clarice Lispector · EEEP Prof. José Augusto Torres`,
      M,
      H - 8,
    )
    doc.text(`Página ${i} de ${totalPaginas}`, W - M, H - 8, { align: 'right' })
  }

  const slug = (nomeAluno || 'passaporte')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  doc.save(`passaporte_${slug}_${p.aluno.matricula}.pdf`)
}
