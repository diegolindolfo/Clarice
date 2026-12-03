'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient, buscarTodasPaginas } from '@/lib/supabase'
import { anoLetivoAtual, anoRetrospectiva } from '@/lib/anoLetivo'
import { baixarCSV, gerarCSV } from '@/lib/csv'
import { toast_error, toast_success } from '@/components/Toast'

type TurmaRel = { nome: string | null } | { nome: string | null }[] | null
type AlunoRel = { nome: string | null; turmas: TurmaRel } | { nome: string | null; turmas: TurmaRel }[] | null

type AcessoRow = {
  aluno_matricula: number
  ano: number
  acessos: number
  downloads: number
  compartilhamentos: number
  primeiro_acesso: string
  ultimo_acesso: string
  alunos: AlunoRel
}

type AcessoRegistro = {
  matricula: number
  nome: string
  turma: string
  acessos: number
  downloads: number
  compartilhamentos: number
  primeiroAcesso: string
  ultimoAcesso: string
}

function extrairPrimeiro<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null
  return Array.isArray(rel) ? rel[0] ?? null : rel
}

function formatarDataHoraBR(iso: string): string {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Fortaleza',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data)
}

function erroTabelaInexistente(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: string; message?: string; details?: string }
  if (err.code === '42P01' || err.code === 'PGRST205') return true
  const msg = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase()
  return msg.includes('retrospectiva_acessos') && (msg.includes('does not exist') || msg.includes('could not find') || msg.includes('not found'))
}

export default function PainelRetrospectiva() {
  const anoAtual = useMemo(() => anoLetivoAtual(), [])
  const [anoSelecionado, setAnoSelecionado] = useState(() => anoRetrospectiva())
  const [registros, setRegistros] = useState<AcessoRegistro[]>([])
  const [totalLeitoresAno, setTotalLeitoresAno] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [migrationPendente, setMigrationPendente] = useState(false)
  const [erroCarga, setErroCarga] = useState('')

  const [busca, setBusca] = useState('')
  const [turmaFiltro, setTurmaFiltro] = useState('TODAS')
  const [somenteComCard, setSomenteComCard] = useState(false)

  const anosDisponiveis = useMemo(() => {
    const lista: number[] = []
    for (let y = anoAtual; y >= 2026; y--) lista.push(y)
    return lista.length > 0 ? lista : [anoAtual]
  }, [anoAtual])

  const carregar = useCallback(async () => {
    setCarregando(true)
    setMigrationPendente(false)
    setErroCarga('')

    try {
      const supabase = createClient()
      const inicioAno = `${anoSelecionado}-01-01`
      const fimAno = `${anoSelecionado}-12-31`

      const [acessosRes, leitoresRes] = await Promise.all([
        buscarTodasPaginas<AcessoRow>((from, to) =>
          supabase
            .from('retrospectiva_acessos')
            .select('aluno_matricula, ano, acessos, downloads, compartilhamentos, primeiro_acesso, ultimo_acesso, alunos(nome, turmas(nome))')
            .eq('ano', anoSelecionado)
            .order('ultimo_acesso', { ascending: false })
            .range(from, to)
        ),
        buscarTodasPaginas<{ aluno_matricula: number | null }>((from, to) =>
          supabase
            .from('emprestimos')
            .select('aluno_matricula')
            .gte('data_saida', inicioAno)
            .lte('data_saida', fimAno)
            .range(from, to)
        ),
      ])

      if (acessosRes.error) {
        if (erroTabelaInexistente(acessosRes.error)) {
          setMigrationPendente(true)
          setRegistros([])
        } else {
          const msg = (acessosRes.error as { message?: string }).message ?? 'Não foi possível carregar os acessos.'
          setErroCarga(msg)
        }
      } else {
        const normalizados: AcessoRegistro[] = acessosRes.data.map(row => {
          const aluno = extrairPrimeiro(row.alunos)
          const turmaObj = extrairPrimeiro(aluno?.turmas)
          return {
            matricula: row.aluno_matricula,
            nome: aluno?.nome?.trim() || `Matrícula ${row.aluno_matricula}`,
            turma: turmaObj?.nome?.trim() || 'Sem turma',
            acessos: row.acessos ?? 0,
            downloads: row.downloads ?? 0,
            compartilhamentos: row.compartilhamentos ?? 0,
            primeiroAcesso: row.primeiro_acesso,
            ultimoAcesso: row.ultimo_acesso,
          }
        })
        setRegistros(normalizados)
      }

      if (!leitoresRes.error) {
        const unicos = new Set<number>()
        for (const item of leitoresRes.data) {
          if (item.aluno_matricula != null) unicos.add(item.aluno_matricula)
        }
        setTotalLeitoresAno(unicos.size)
      }
    } catch (e: unknown) {
      setErroCarga(e instanceof Error ? e.message : 'Erro ao carregar dados.')
    } finally {
      setCarregando(false)
    }
  }, [anoSelecionado])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const turmasDisponiveis = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const r of registros) {
      mapa.set(r.turma, (mapa.get(r.turma) ?? 0) + 1)
    }
    return Array.from(mapa.entries())
      .map(([turma, alunosUnicos]) => ({ turma, alunosUnicos }))
      .sort((a, b) => b.alunosUnicos - a.alunosUnicos || a.turma.localeCompare(b.turma, 'pt-BR'))
  }, [registros])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return registros.filter(r => {
      if (turmaFiltro !== 'TODAS' && r.turma !== turmaFiltro) return false
      if (somenteComCard && r.downloads + r.compartilhamentos === 0) return false
      if (termo) {
        const bateNome = r.nome.toLowerCase().includes(termo)
        const bateMat = String(r.matricula).includes(termo)
        const bateTurma = r.turma.toLowerCase().includes(termo)
        if (!bateNome && !bateMat && !bateTurma) return false
      }
      return true
    })
  }, [registros, busca, turmaFiltro, somenteComCard])

  const resumo = useMemo(() => {
    let totalAberturas = 0
    let totalDownloads = 0
    let totalCompartilhamentos = 0
    for (const r of registros) {
      totalAberturas += r.acessos
      totalDownloads += r.downloads
      totalCompartilhamentos += r.compartilhamentos
    }
    const alunosUnicos = registros.length
    const percentualLeitores = totalLeitoresAno > 0
      ? Math.round((alunosUnicos / totalLeitoresAno) * 100)
      : null
    const turmaLider = turmasDisponiveis[0] ?? null

    return {
      alunosUnicos,
      percentualLeitores,
      totalAberturas,
      totalDownloads,
      totalCompartilhamentos,
      totalCards: totalDownloads + totalCompartilhamentos,
      turmaLider,
    }
  }, [registros, totalLeitoresAno, turmasDisponiveis])

  function handleExportarCSV() {
    if (filtrados.length === 0) {
      toast_error('Não há registros para exportar.')
      return
    }
    const cabecalhos = [
      'Aluno',
      'Turma',
      'Matrícula',
      'Acessos',
      'Downloads',
      'Compartilhamentos',
      'Primeiro acesso',
      'Último acesso',
    ]
    const linhas = filtrados.map(r => [
      r.nome,
      r.turma,
      r.matricula,
      r.acessos,
      r.downloads,
      r.compartilhamentos,
      formatarDataHoraBR(r.primeiroAcesso),
      formatarDataHoraBR(r.ultimoAcesso),
    ])
    baixarCSV(`acessos_retrospectiva_${anoSelecionado}.csv`, gerarCSV(cabecalhos, linhas))
    toast_success('CSV exportado com sucesso!')
  }

  return (
    <div className="space-y-6">
      {/* Barra superior de ações do painel */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="retro-ano" className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Ano da edição:
          </label>
          <select
            id="retro-ano"
            value={anoSelecionado}
            onChange={e => setAnoSelecionado(Number(e.target.value))}
            className="text-xs px-2.5 py-1.5 rounded-lg border bg-white"
            style={{ borderColor: 'var(--border)' }}
          >
            {anosDisponiveis.map(ano => (
              <option key={ano} value={ano}>{ano}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void carregar()}
            disabled={carregando}
            className="border text-xs px-3 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            {carregando ? 'Atualizando...' : 'Atualizar'}
          </button>
          <button
            type="button"
            onClick={handleExportarCSV}
            disabled={carregando || filtrados.length === 0}
            className="border text-xs px-3 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            ↓ Exportar CSV
          </button>
        </div>
      </div>

      {migrationPendente ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950 space-y-2">
          <p className="font-medium">Tabela de rastreamento ainda não configurada no banco</p>
          <p className="text-xs text-amber-900 leading-relaxed">
            Execute a migration <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">supabase/migrations/20261203_retrospectiva_acessos.sql</code> no SQL Editor do Supabase para começar a registrar e visualizar quem abriu, baixou ou compartilhou a Retrospectiva.
          </p>
        </div>
      ) : erroCarga ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Erro ao carregar acessos: {erroCarga}
        </div>
      ) : carregando ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="rounded-xl p-5 bg-gray-50 animate-pulse h-24" />
            ))}
          </div>
          <div className="h-56 bg-gray-50 rounded-xl animate-pulse" />
        </div>
      ) : (
        <>
          {/* Cards KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Alunos que acessaram</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{resumo.alunosUnicos}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {resumo.percentualLeitores !== null
                  ? `${resumo.percentualLeitores}% dos ${totalLeitoresAno} leitores de ${anoSelecionado}`
                  : `Edição ${anoSelecionado}`}
              </p>
            </div>

            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Total de aberturas</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{resumo.totalAberturas}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {resumo.alunosUnicos > 0
                  ? `Média de ${(resumo.totalAberturas / resumo.alunosUnicos).toFixed(1).replace('.', ',')} por aluno`
                  : 'Nenhuma visualização ainda'}
              </p>
            </div>

            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Cards salvos / enviados</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </div>
              <p className="text-2xl font-mono font-medium mt-2">{resumo.totalCards}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {resumo.totalDownloads} downloads · {resumo.totalCompartilhamentos} compartilhamentos
              </p>
            </div>

            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>Turma mais engajada</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                  <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                  <path d="M4 22h16" />
                  <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                  <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                  <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                </svg>
              </div>
              <p className="text-2xl font-medium mt-2 truncate">
                {resumo.turmaLider ? resumo.turmaLider.turma : '—'}
              </p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {resumo.turmaLider
                  ? `${resumo.turmaLider.alunosUnicos} ${resumo.turmaLider.alunosUnicos === 1 ? 'aluno acessou' : 'alunos acessaram'}`
                  : 'Aguardando acessos'}
              </p>
            </div>
          </div>

          {/* Resumo por turma */}
          {turmasDisponiveis.length > 0 && (
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
              <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Engajamento por turma
                </p>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {turmasDisponiveis.length} {turmasDisponiveis.length === 1 ? 'turma' : 'turmas'}
                </span>
              </div>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {turmasDisponiveis.map(t => {
                  const maxTurma = turmasDisponiveis[0]?.alunosUnicos || 1
                  const largura = Math.max(8, Math.round((t.alunosUnicos / maxTurma) * 100))
                  return (
                    <button
                      key={t.turma}
                      type="button"
                      onClick={() => setTurmaFiltro(prev => (prev === t.turma ? 'TODAS' : t.turma))}
                      className={`text-left rounded-lg border p-2.5 transition-colors ${
                        turmaFiltro === t.turma ? 'bg-blue-50 border-blue-300' : 'hover:bg-gray-50'
                      }`}
                      style={turmaFiltro === t.turma ? undefined : { borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium truncate">{t.turma}</span>
                        <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
                          {t.alunosUnicos}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${largura}%` }}
                        />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Buscar por aluno, turma ou matrícula..."
              className="flex-1 min-w-[220px] text-sm px-3 py-2 rounded-lg border bg-white"
              style={{ borderColor: 'var(--border)' }}
            />
            <select
              value={turmaFiltro}
              onChange={e => setTurmaFiltro(e.target.value)}
              className="text-xs px-3 py-2 rounded-lg border bg-white"
              style={{ borderColor: 'var(--border)' }}
              aria-label="Filtrar por turma"
            >
              <option value="TODAS">Todas as turmas</option>
              {turmasDisponiveis.map(t => (
                <option key={t.turma} value={t.turma}>
                  {t.turma} ({t.alunosUnicos})
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-lg border overflow-hidden text-xs" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setSomenteComCard(false)}
                className={`px-3 py-2 transition-colors ${!somenteComCard ? 'bg-gray-100 font-medium' : 'bg-white hover:bg-gray-50'}`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setSomenteComCard(true)}
                className={`px-3 py-2 border-l transition-colors ${somenteComCard ? 'bg-gray-100 font-medium' : 'bg-white hover:bg-gray-50'}`}
                style={{ borderColor: 'var(--border)' }}
              >
                Salvaram ou compartilharam
              </button>
            </div>
          </div>

          {/* Tabela de acessos */}
          <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Histórico de acessos ({filtrados.length})
              </p>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Ordenado pelo acesso mais recente
              </span>
            </div>

            {filtrados.length === 0 ? (
              <p className="text-center py-10 text-sm" style={{ color: 'var(--text-muted)' }}>
                {registros.length === 0
                  ? `Nenhum aluno acessou a Retrospectiva ${anoSelecionado} até o momento.`
                  : 'Nenhum acesso encontrado com os filtros selecionados.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[680px]">
                  <thead className="bg-gray-50 border-t" style={{ borderColor: 'var(--border)' }}>
                    <tr>
                      <th className="text-left px-4 py-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Aluno</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Turma</th>
                      <th className="text-center px-4 py-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Acessos</th>
                      <th className="text-center px-4 py-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Card</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Primeiro acesso</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Último acesso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtrados.map(r => (
                      <tr key={r.matricula} className="border-t hover:bg-gray-50/70" style={{ borderColor: 'var(--border)' }}>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-medium truncate">{r.nome}</p>
                              <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                                {r.matricula}
                              </p>
                            </div>
                            <a
                              href={`/passaporte/${r.matricula}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] px-2 py-1 rounded border hover:bg-gray-100 shrink-0"
                              style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                              title="Abrir passaporte do aluno em nova aba"
                            >
                              Passaporte ↗
                            </a>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs">{r.turma}</td>
                        <td className="px-4 py-2.5 text-center font-mono font-medium">{r.acessos}</td>
                        <td className="px-4 py-2.5 text-center">
                          {r.downloads === 0 && r.compartilhamentos === 0 ? (
                            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>
                          ) : (
                            <div className="inline-flex flex-wrap items-center justify-center gap-1">
                              {r.downloads > 0 && (
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                                  ↓ {r.downloads}
                                </span>
                              )}
                              {r.compartilhamentos > 0 && (
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-mono">
                                  ↗ {r.compartilhamentos}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                          {formatarDataHoraBR(r.primeiroAcesso)}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                          {formatarDataHoraBR(r.ultimoAcesso)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
