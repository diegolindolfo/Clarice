'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient, buscarTodasPaginas } from '@/lib/supabase'
import { anoLetivoAtual, anoRetrospectiva } from '@/lib/anoLetivo'
import { baixarCSV, gerarCSV } from '@/lib/csv'
import { toast_error, toast_success } from '@/components/Toast'

type TurmaRel = { nome: string | null } | { nome: string | null }[] | null
type AlunoRel = { nome: string | null; turmas: TurmaRel } | { nome: string | null; turmas: TurmaRel }[] | null
type AcervoRel = { titulo: string | null; autor: string | null; genero: string | null } | { titulo: string | null; autor: string | null; genero: string | null }[] | null
type ExemplarRel = { acervo: AcervoRel } | { acervo: AcervoRel }[] | null

type EmprestimoAnoRow = {
  aluno_matricula: number | null
  sala_na_data: string | null
  data_saida: string
  status: string
  aluno: AlunoRel
  exemplar: ExemplarRel
}

type DevolucaoAnoRow = {
  data_devolucao_real: string | null
}

type RenovacaoAnoRow = {
  renovado_em: string | null
}

const MESES_SIGLA = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MESES_NOME = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

function extrairPrimeiro<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] ?? null : val
}

function extrairMesIndex(dataISO: string | null | undefined): number | null {
  if (!dataISO || dataISO.length < 7) return null
  const mes = Number(dataISO.slice(5, 7))
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return null
  return mes - 1
}

export default function PainelAnual() {
  const anoAtual = useMemo(() => anoLetivoAtual(), [])
  const [anoSelecionado, setAnoSelecionado] = useState(() => anoRetrospectiva())
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [exportandoPDF, setExportandoPDF] = useState(false)

  const [emprestimos, setEmprestimos] = useState<EmprestimoAnoRow[]>([])
  const [devolucoes, setDevolucoes] = useState<DevolucaoAnoRow[]>([])
  const [renovacoes, setRenovacoes] = useState<RenovacaoAnoRow[]>([])

  const anosDisponiveis = useMemo(() => {
    const limiteSuperior = Math.max(anoAtual, anoRetrospectiva(), 2026)
    const lista: number[] = []
    for (let y = limiteSuperior; y >= 2026; y--) lista.push(y)
    return lista
  }, [anoAtual])

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErroCarga('')
    try {
      const supabase = createClient()
      const inicio = `${anoSelecionado}-01-01`
      const fim = `${anoSelecionado}-12-31`

      const [empRes, devRes, renRes] = await Promise.all([
        buscarTodasPaginas<EmprestimoAnoRow>((from, to) =>
          supabase
            .from('emprestimos')
            .select('aluno_matricula, sala_na_data, data_saida, status, aluno:alunos(nome, turmas(nome)), exemplar:livros_exemplares(acervo:acervo_id(titulo, autor, genero))')
            .gte('data_saida', inicio)
            .lte('data_saida', fim)
            .range(from, to)
        ),
        buscarTodasPaginas<DevolucaoAnoRow>((from, to) =>
          supabase
            .from('emprestimos')
            .select('data_devolucao_real')
            .eq('status', 'DEVOLVIDO')
            .gte('data_devolucao_real', inicio)
            .lte('data_devolucao_real', fim)
            .range(from, to)
        ),
        buscarTodasPaginas<RenovacaoAnoRow>((from, to) =>
          supabase
            .from('emprestimos')
            .select('renovado_em')
            .not('renovado_em', 'is', null)
            .gte('renovado_em', inicio)
            .lte('renovado_em', fim)
            .range(from, to)
        ),
      ])

      if (empRes.error) {
        throw new Error((empRes.error as { message?: string }).message ?? 'Erro ao carregar empréstimos do ano.')
      }
      if (devRes.error) {
        throw new Error((devRes.error as { message?: string }).message ?? 'Erro ao carregar devoluções do ano.')
      }
      if (renRes.error) {
        throw new Error((renRes.error as { message?: string }).message ?? 'Erro ao carregar renovações do ano.')
      }

      setEmprestimos(empRes.data)
      setDevolucoes(devRes.data)
      setRenovacoes(renRes.data)
    } catch (e: unknown) {
      setErroCarga(e instanceof Error ? e.message : 'Erro ao carregar relatório anual.')
    } finally {
      setCarregando(false)
    }
  }, [anoSelecionado])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const dados = useMemo(() => {
    const serieMensal = MESES_NOME.map((nome, idx) => ({
      mesIndex: idx,
      sigla: MESES_SIGLA[idx],
      nome,
      emprestimos: 0,
      devolucoes: 0,
      renovacoes: 0,
      leitoresSet: new Set<number>(),
    }))

    const leitoresAno = new Set<number>()
    const livrosMap = new Map<string, { titulo: string; autor: string; total: number }>()
    const turmasMap = new Map<string, number>()
    const generosMap = new Map<string, number>()
    const alunosMap = new Map<
      number,
      { matricula: number; nome: string; total: number; turmasFreq: Map<string, number> }
    >()

    for (const row of emprestimos) {
      const mIdx = extrairMesIndex(row.data_saida)
      if (mIdx !== null) {
        serieMensal[mIdx].emprestimos++
        if (row.aluno_matricula != null) {
          serieMensal[mIdx].leitoresSet.add(row.aluno_matricula)
        }
      }

      const alunoObj = extrairPrimeiro(row.aluno)
      const turmaAtualObj = extrairPrimeiro(alunoObj?.turmas)
      const turmaHistorica = row.sala_na_data?.trim() || turmaAtualObj?.nome?.trim() || 'Sem turma'

      turmasMap.set(turmaHistorica, (turmasMap.get(turmaHistorica) ?? 0) + 1)

      if (row.aluno_matricula != null) {
        leitoresAno.add(row.aluno_matricula)
        let reg = alunosMap.get(row.aluno_matricula)
        if (!reg) {
          reg = {
            matricula: row.aluno_matricula,
            nome: alunoObj?.nome?.trim() || `Matrícula ${row.aluno_matricula}`,
            total: 0,
            turmasFreq: new Map<string, number>(),
          }
          alunosMap.set(row.aluno_matricula, reg)
        }
        reg.total++
        reg.turmasFreq.set(turmaHistorica, (reg.turmasFreq.get(turmaHistorica) ?? 0) + 1)
      }

      const exemplarObj = extrairPrimeiro(row.exemplar)
      const acervoObj = extrairPrimeiro(exemplarObj?.acervo)
      const titulo = acervoObj?.titulo?.trim() || '(Sem título)'
      const autor = acervoObj?.autor?.trim() || ''
      const chaveLivro = `${titulo.toLowerCase()}::${autor.toLowerCase()}`
      const livroAtual = livrosMap.get(chaveLivro)
      if (livroAtual) {
        livroAtual.total++
      } else {
        livrosMap.set(chaveLivro, { titulo, autor, total: 1 })
      }

      const genero = acervoObj?.genero?.trim()
      if (genero) {
        generosMap.set(genero, (generosMap.get(genero) ?? 0) + 1)
      }
    }

    for (const row of devolucoes) {
      const mIdx = extrairMesIndex(row.data_devolucao_real)
      if (mIdx !== null) serieMensal[mIdx].devolucoes++
    }

    for (const row of renovacoes) {
      const mIdx = extrairMesIndex(row.renovado_em)
      if (mIdx !== null) serieMensal[mIdx].renovacoes++
    }

    const meses = serieMensal.map(m => ({
      mesIndex: m.mesIndex,
      sigla: m.sigla,
      nome: m.nome,
      emprestimos: m.emprestimos,
      devolucoes: m.devolucoes,
      renovacoes: m.renovacoes,
      leitoresUnicos: m.leitoresSet.size,
    }))

    const totalEmprestimos = emprestimos.length
    const totalDevolucoes = devolucoes.length
    const totalRenovacoes = renovacoes.length
    const leitoresUnicos = leitoresAno.size
    const obrasDistintas = livrosMap.size
    const generosDistintos = generosMap.size

    const mesesAtivos = meses.filter(m => m.emprestimos > 0 || m.devolucoes > 0 || m.renovacoes > 0).length
    const mediaMensal = mesesAtivos > 0 ? totalEmprestimos / mesesAtivos : 0

    const maxEmprestimosMes = Math.max(...meses.map(m => m.emprestimos), 0)
    const mesPico =
      maxEmprestimosMes > 0
        ? meses.find(m => m.emprestimos === maxEmprestimosMes) ?? null
        : null

    const livrosTop = Array.from(livrosMap.values())
      .sort((a, b) => b.total - a.total || a.titulo.localeCompare(b.titulo, 'pt-BR'))
      .slice(0, 10)

    const turmasRanking = Array.from(turmasMap.entries())
      .map(([turma, total]) => ({ turma, total }))
      .sort((a, b) => b.total - a.total || a.turma.localeCompare(b.turma, 'pt-BR'))

    const alunosTop = Array.from(alunosMap.values())
      .map(a => {
        let turmaPrincipal = 'Sem turma'
        let maxFreq = -1
        for (const [t, freq] of a.turmasFreq.entries()) {
          if (freq > maxFreq) {
            maxFreq = freq
            turmaPrincipal = t
          }
        }
        return {
          matricula: a.matricula,
          nome: a.nome,
          turma: turmaPrincipal,
          total: a.total,
        }
      })
      .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
      .slice(0, 10)

    const totalComGenero = Array.from(generosMap.values()).reduce((acc, n) => acc + n, 0)
    const generosTop = Array.from(generosMap.entries())
      .map(([nome, total]) => ({
        nome,
        total,
        pct: totalComGenero > 0 ? Math.round((total / totalComGenero) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
      .slice(0, 8)

    return {
      totalEmprestimos,
      totalDevolucoes,
      totalRenovacoes,
      leitoresUnicos,
      obrasDistintas,
      generosDistintos,
      mesesAtivos,
      mediaMensal,
      maxEmprestimosMes,
      mesPico,
      meses,
      livrosTop,
      turmasRanking,
      alunosTop,
      generosTop,
    }
  }, [emprestimos, devolucoes, renovacoes])

  function handleExportarCSV() {
    if (dados.totalEmprestimos === 0 && dados.totalDevolucoes === 0 && dados.totalRenovacoes === 0) {
      toast_error(`Não há movimento registrado em ${anoSelecionado} para exportar.`)
      return
    }
    const cabecalhos = ['Mês', 'Empréstimos', 'Devoluções', 'Renovações', 'Leitores únicos']
    const linhas: (string | number)[][] = dados.meses.map(m => [
      m.nome,
      m.emprestimos,
      m.devolucoes,
      m.renovacoes,
      m.leitoresUnicos,
    ])
    linhas.push([
      `Total ${anoSelecionado}`,
      dados.totalEmprestimos,
      dados.totalDevolucoes,
      dados.totalRenovacoes,
      dados.leitoresUnicos,
    ])

    baixarCSV(`relatorio_anual_${anoSelecionado}.csv`, gerarCSV(cabecalhos, linhas))
    toast_success('CSV anual exportado com sucesso!')
  }

  async function exportarPDFAnual() {
    setExportandoPDF(true)
    try {
      const jsPDF = (await import('jspdf')).default
      const autoTable = (await import('jspdf-autotable')).default

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const hoje = new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })

      // Header
      doc.setFillColor(12, 68, 124)
      doc.rect(0, 0, 210, 28, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.text('Clarice — Relatório Anual', 14, 12)
      doc.setFontSize(11)
      doc.setFont('helvetica', 'normal')
      doc.text(`Ano ${anoSelecionado} · Biblioteca Clarice Lispector`, 14, 20)
      doc.setFontSize(9)
      doc.text(`Gerado em ${hoje}`, 196, 12, { align: 'right' })

      const garantirEspaco = (yAtual: number, minAltura = 42): number => {
        if (yAtual > 297 - minAltura) {
          doc.addPage()
          return 20
        }
        return yAtual
      }

      let y = 36
      doc.setTextColor(40, 40, 40)
      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.text('Resumo Geral', 14, y)
      y += 2

      autoTable(doc, {
        startY: y,
        head: [['Indicador', 'Valor']],
        body: [
          ['Empréstimos realizados', String(dados.totalEmprestimos)],
          ['Devoluções registradas', String(dados.totalDevolucoes)],
          ['Renovações', String(dados.totalRenovacoes)],
          ['Leitores únicos', String(dados.leitoresUnicos)],
          ['Obras distintas emprestadas', String(dados.obrasDistintas)],
          ['Gêneros explorados', String(dados.generosDistintos)],
        ],
        headStyles: { fillColor: [12, 68, 124], fontSize: 9 },
        bodyStyles: { fontSize: 9 },
        columnStyles: { 1: { cellWidth: 35, halign: 'center', fontStyle: 'bold' } },
        margin: { left: 14, right: 14 },
      })

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
      y = garantirEspaco(y, 70)

      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.text(`Comparativo Mensal (${anoSelecionado})`, 14, y)
      y += 2

      autoTable(doc, {
        startY: y,
        head: [['Mês', 'Empréstimos', 'Devoluções', 'Renovações', 'Leitores únicos']],
        body: [
          ...dados.meses.map(m => [
            m.nome,
            String(m.emprestimos),
            String(m.devolucoes),
            String(m.renovacoes),
            String(m.leitoresUnicos),
          ]),
          [
            'Total',
            String(dados.totalEmprestimos),
            String(dados.totalDevolucoes),
            String(dados.totalRenovacoes),
            String(dados.leitoresUnicos),
          ],
        ],
        headStyles: { fillColor: [12, 68, 124], fontSize: 9 },
        bodyStyles: { fontSize: 8.5 },
        columnStyles: {
          1: { halign: 'center' },
          2: { halign: 'center' },
          3: { halign: 'center' },
          4: { halign: 'center' },
        },
        didParseCell: hookData => {
          if (hookData.section === 'body' && hookData.row.index === dados.meses.length) {
            hookData.cell.styles.fontStyle = 'bold'
            hookData.cell.styles.fillColor = [243, 244, 246]
          }
        },
        margin: { left: 14, right: 14 },
      })

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10

      if (dados.livrosTop.length > 0) {
        y = garantirEspaco(y, 55)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text('Livros Mais Emprestados (Top 10)', 14, y)
        y += 2

        autoTable(doc, {
          startY: y,
          head: [['#', 'Título', 'Autor', 'Empréstimos']],
          body: dados.livrosTop.map((l, i) => [String(i + 1), l.titulo, l.autor || '—', String(l.total)]),
          headStyles: { fillColor: [12, 68, 124], fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            3: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
          },
          margin: { left: 14, right: 14 },
        })

        y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
      }

      if (dados.turmasRanking.length > 0) {
        y = garantirEspaco(y, 55)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text('Turmas Mais Ativas', 14, y)
        y += 2

        autoTable(doc, {
          startY: y,
          head: [['#', 'Turma', 'Empréstimos']],
          body: dados.turmasRanking.map((t, i) => [String(i + 1), t.turma, String(t.total)]),
          headStyles: { fillColor: [12, 68, 124], fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            2: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
          },
          margin: { left: 14, right: 14 },
        })

        y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
      }

      if (dados.alunosTop.length > 0) {
        y = garantirEspaco(y, 55)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text('Top Leitores do Ano (Top 10)', 14, y)
        y += 2

        autoTable(doc, {
          startY: y,
          head: [['#', 'Aluno', 'Turma', 'Empréstimos']],
          body: dados.alunosTop.map((a, i) => [String(i + 1), a.nome, a.turma, String(a.total)]),
          headStyles: { fillColor: [12, 68, 124], fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            3: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
          },
          margin: { left: 14, right: 14 },
        })

        y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
      }

      if (dados.generosTop.length > 0) {
        y = garantirEspaco(y, 50)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.text('Gêneros Mais Lidos (Top 8)', 14, y)
        y += 2

        autoTable(doc, {
          startY: y,
          head: [['Gênero', 'Empréstimos', 'Participação']],
          body: dados.generosTop.map(g => [g.nome, String(g.total), `${g.pct}%`]),
          headStyles: { fillColor: [12, 68, 124], fontSize: 9 },
          bodyStyles: { fontSize: 8.5 },
          columnStyles: {
            1: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
            2: { cellWidth: 28, halign: 'center' },
          },
          margin: { left: 14, right: 14 },
        })
      }

      const totalPaginas = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages()
      for (let i = 1; i <= totalPaginas; i++) {
        doc.setPage(i)
        doc.setFontSize(7)
        doc.setTextColor(150)
        doc.text(
          `Clarice — Biblioteca Escolar  ·  Relatório Anual ${anoSelecionado}  ·  Página ${i} de ${totalPaginas}`,
          105,
          290,
          { align: 'center' }
        )
      }

      doc.save(`relatorio_anual_${anoSelecionado}.pdf`)
      toast_success('Relatório anual PDF gerado com sucesso!')
    } catch (e: unknown) {
      toast_error(e instanceof Error ? e.message : 'Erro ao gerar PDF anual')
    } finally {
      setExportandoPDF(false)
    }
  }

  const maxTurma = dados.turmasRanking[0]?.total || 1
  const maxGenero = dados.generosTop[0]?.total || 1
  const semDados =
    dados.totalEmprestimos === 0 && dados.totalDevolucoes === 0 && dados.totalRenovacoes === 0

  return (
    <div className="space-y-6">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="anual-ano" className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Ano de referência:
          </label>
          <select
            id="anual-ano"
            value={anoSelecionado}
            onChange={e => setAnoSelecionado(Number(e.target.value))}
            className="text-xs px-2.5 py-1.5 rounded-lg border"
            style={{ borderColor: 'var(--border)' }}
          >
            {anosDisponiveis.map(ano => (
              <option key={ano} value={ano}>{ano}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="border text-xs px-3 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
            style={{ borderColor: 'var(--border)' }}
          >
            {carregando ? 'Atualizando...' : 'Atualizar'}
          </button>
          <button
            type="button"
            onClick={handleExportarCSV}
            disabled={carregando || semDados}
            className="border text-xs px-3 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
            style={{ borderColor: 'var(--border)' }}
          >
            ↓ Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => void exportarPDFAnual()}
            disabled={carregando || exportandoPDF || semDados}
            className="border text-xs px-3 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
            style={{ borderColor: 'var(--border)' }}
          >
            {exportandoPDF ? 'Gerando PDF...' : '↓ Exportar PDF'}
          </button>
        </div>
      </div>

      {erroCarga ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Erro ao carregar relatório anual: {erroCarga}
        </div>
      ) : carregando ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="rounded-xl p-5 bg-gray-50 animate-pulse h-24" />
            ))}
          </div>
          <div className="h-56 bg-gray-50 rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-64 bg-gray-50 rounded-xl animate-pulse" />
            <div className="h-64 bg-gray-50 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : semDados ? (
        <div className="border rounded-xl p-10 text-center text-sm" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
          Nenhum movimento registrado na biblioteca em {anoSelecionado}.
        </div>
      ) : (
        <>
          {/* 4 KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Empréstimos</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{dados.totalEmprestimos}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {dados.mesesAtivos > 0
                  ? `Média de ${dados.mediaMensal.toFixed(1).replace('.', ',')} / mês ativo`
                  : `Ano ${anoSelecionado}`}
              </p>
            </div>

            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Devoluções</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{dados.totalDevolucoes}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {dados.totalRenovacoes} {dados.totalRenovacoes === 1 ? 'renovação' : 'renovações'} no ano
              </p>
            </div>

            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Leitores únicos</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{dados.leitoresUnicos}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {dados.leitoresUnicos > 0
                  ? `${(dados.totalEmprestimos / dados.leitoresUnicos).toFixed(1).replace('.', ',')} livros por leitor`
                  : 'Sem registros'}
              </p>
            </div>

            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Obras distintas</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect width="7" height="18" x="3" y="3" rx="1" />
                  <rect width="7" height="18" x="14" y="3" rx="1" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{dados.obrasDistintas}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {dados.generosDistintos} {dados.generosDistintos === 1 ? 'gênero explorado' : 'gêneros explorados'}
              </p>
            </div>
          </div>

          {/* Evolução mensal (Jan-Dez) */}
          <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            <div className="bg-gray-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Evolução mensal ({anoSelecionado})
              </p>
              {dados.mesPico && (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Pico: {dados.mesPico.nome} ({dados.mesPico.emprestimos})
                </span>
              )}
            </div>

            {/* Gráfico de 12 barras */}
            <div className="px-4 pt-5 pb-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-32">
                {dados.meses.map(m => {
                  const pct = dados.maxEmprestimosMes > 0
                    ? Math.round((m.emprestimos / dados.maxEmprestimosMes) * 100)
                    : 0
                  const altura = m.emprestimos > 0 ? Math.max(8, pct) : 2
                  const ehPico = dados.mesPico?.mesIndex === m.mesIndex && m.emprestimos > 0
                  return (
                    <div
                      key={m.sigla}
                      className="flex flex-col items-center justify-end h-full gap-1"
                      title={`${m.nome}: ${m.emprestimos} empréstimos · ${m.devolucoes} devoluções`}
                    >
                      <span className="text-[10px] font-mono leading-none" style={{ color: m.emprestimos > 0 ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                        {m.emprestimos > 0 ? m.emprestimos : ''}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t transition-[height,background-color] duration-300 ${
                            m.emprestimos === 0
                              ? 'bg-gray-100'
                              : ehPico
                                ? 'bg-blue-600'
                                : 'bg-emerald-600/80'
                          }`}
                          style={{ height: `${altura}%` }}
                        />
                      </div>
                      <span className="text-[10px]" style={{ color: ehPico ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                        {m.sigla}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Tabela mensal completa */}
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border)' }}>
              <table className="w-full text-sm min-w-[540px]">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Mês</th>
                    <th className="text-center px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Empréstimos</th>
                    <th className="text-center px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Devoluções</th>
                    <th className="text-center px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Renovações</th>
                    <th className="text-center px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Leitores únicos</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.meses.map(m => (
                    <tr key={m.mesIndex} className="border-t hover:bg-gray-50" style={{ borderColor: 'var(--border)' }}>
                      <td className="px-4 py-2 font-medium">{m.nome}</td>
                      <td className="px-4 py-2 text-center font-mono">{m.emprestimos}</td>
                      <td className="px-4 py-2 text-center font-mono">{m.devolucoes}</td>
                      <td className="px-4 py-2 text-center font-mono">{m.renovacoes}</td>
                      <td className="px-4 py-2 text-center font-mono">{m.leitoresUnicos}</td>
                    </tr>
                  ))}
                  <tr className="border-t bg-gray-50 font-medium" style={{ borderColor: 'var(--border)' }}>
                    <td className="px-4 py-2">Total {anoSelecionado}</td>
                    <td className="px-4 py-2 text-center font-mono">{dados.totalEmprestimos}</td>
                    <td className="px-4 py-2 text-center font-mono">{dados.totalDevolucoes}</td>
                    <td className="px-4 py-2 text-center font-mono">{dados.totalRenovacoes}</td>
                    <td className="px-4 py-2 text-center font-mono">{dados.leitoresUnicos}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Grid 2x2 de Rankings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1. Livros mais emprestados */}
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Livros mais emprestados (Top 10)
                </p>
              </div>
              {dados.livrosTop.length === 0 ? (
                <p className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>Sem dados</p>
              ) : (
                dados.livrosTop.map((l, i) => (
                  <div key={`${l.titulo}-${i}`} className="flex items-center gap-3 px-4 py-2.5 border-t text-sm" style={{ borderColor: 'var(--border)' }}>
                    <span className="text-xs font-mono w-5 text-center" style={{ color: 'var(--text-muted)' }}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{l.titulo}</p>
                      {l.autor && (
                        <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{l.autor}</p>
                      )}
                    </div>
                    <span className="font-mono font-medium text-sm">{l.total}</span>
                  </div>
                ))
              )}
            </div>

            {/* 2. Top leitores */}
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Top leitores do ano (Top 10)
                </p>
              </div>
              {dados.alunosTop.length === 0 ? (
                <p className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>Sem dados</p>
              ) : (
                dados.alunosTop.map((a, i) => (
                  <div key={a.matricula} className="flex items-center gap-3 px-4 py-2.5 border-t text-sm" style={{ borderColor: 'var(--border)' }}>
                    <span className="text-xs font-mono w-5 text-center" style={{ color: 'var(--text-muted)' }}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{a.nome}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {a.turma}
                      </p>
                    </div>
                    <a
                      href={`/passaporte/${a.matricula}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] px-2 py-0.5 rounded border hover:bg-gray-100 shrink-0"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                      title="Abrir passaporte do aluno em nova aba"
                    >
                      Passaporte ↗
                    </a>
                    <span className="font-mono font-medium text-sm w-7 text-right">{a.total}</span>
                  </div>
                ))
              )}
            </div>

            {/* 3. Turmas mais ativas */}
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Turmas mais ativas
                </p>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Histórico do ano
                </span>
              </div>
              {dados.turmasRanking.length === 0 ? (
                <p className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>Sem dados</p>
              ) : (
                <div className="p-4 space-y-2.5 border-t" style={{ borderColor: 'var(--border)' }}>
                  {dados.turmasRanking.map((t, i) => {
                    const largura = Math.max(6, Math.round((t.total / maxTurma) * 100))
                    return (
                      <div key={t.turma} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium truncate">
                            <span className="font-mono mr-2" style={{ color: 'var(--text-muted)' }}>{i + 1}.</span>
                            {t.turma}
                          </span>
                          <span className="font-mono font-medium">{t.total}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-[width] duration-300"
                            style={{ width: `${largura}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* 4. Gêneros mais lidos */}
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Gêneros mais lidos (Top 8)
                </p>
              </div>
              {dados.generosTop.length === 0 ? (
                <p className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Sem gêneros cadastrados nas obras emprestadas
                </p>
              ) : (
                <div className="p-4 space-y-2.5 border-t" style={{ borderColor: 'var(--border)' }}>
                  {dados.generosTop.map(g => {
                    const largura = Math.max(6, Math.round((g.total / maxGenero) * 100))
                    return (
                      <div key={g.nome} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium truncate">{g.nome}</span>
                          <span className="font-mono shrink-0" style={{ color: 'var(--text-secondary)' }}>
                            {g.total} ({g.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-[width] duration-300"
                            style={{ width: `${largura}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
