'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient, buscarTodasPaginas } from '@/lib/supabase'
import { anoRetrospectiva } from '@/lib/anoLetivo'
import { baixarCSV, gerarCSV } from '@/lib/csv'
import { toast_error, toast_success } from '@/components/Toast'

type TurmaRel = { nome: string | null } | { nome: string | null }[] | null

type AlunoAtivoRow = {
  matricula: number
  nome: string
  turma_id: number | null
  turmas: TurmaRel
}

type AlunoAtivo = {
  matricula: number
  nome: string
  turma: string
}

type EmprestimoAbertoRow = {
  id: string
  aluno_matricula: number
  status: string
  data_saida: string
  exemplar:
    | { acervo: { titulo: string | null } | { titulo: string | null }[] | null }
    | { acervo: { titulo: string | null } | { titulo: string | null }[] | null }[]
    | null
}

type EmprestimoAberto = {
  id: string
  matricula: number
  titulo: string
  status: string
}

type HistoricoRow = {
  situacao: string
  registrado_em: string
}

type Situacao = 'promovido' | 'retido' | 'concluinte' | 'equipe' | 'mantido'

type LinhaPrevia = {
  origem: string
  destino: string
  total: number
  promovidos: number
  retidos: number
  concluintes: number
  ehEquipe: boolean
}

function extrairPrimeiro<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? val[0] ?? null : val
}

function classificarAluno(turmaNome: string, ehRetido: boolean): { situacao: Situacao; destino: string } {
  const limpa = turmaNome.trim()
  if (ehRetido) {
    return { situacao: 'retido', destino: `${limpa || 'Sem turma'} (retido)` }
  }
  if (limpa.toUpperCase() === 'EEEP') {
    return { situacao: 'equipe', destino: 'EEEP (Equipe — não muda)' }
  }
  const match = limpa.match(/^([123])º\s*(.+)$/)
  if (match) {
    const serie = Number(match[1])
    const letra = match[2].trim()
    if (serie === 3) {
      return { situacao: 'concluinte', destino: 'Concluinte (inativo)' }
    }
    return { situacao: 'promovido', destino: `${serie + 1}º ${letra}` }
  }
  return { situacao: 'mantido', destino: `${limpa || 'Sem turma'} (mantido)` }
}

function formatarDataHoraBR(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Fortaleza',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export default function ViradaAnoLetivoPage() {
  const anoOrigem = useMemo(() => anoRetrospectiva(), [])
  const anoDestino = anoOrigem + 1
  const textoConfirmacaoEsperado = `VIRAR ${anoDestino}`

  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')
  const [alunos, setAlunos] = useState<AlunoAtivo[]>([])
  const [emprestimosAbertos, setEmprestimosAbertos] = useState<EmprestimoAberto[]>([])
  const [historicoExistente, setHistoricoExistente] = useState<{
    registradoEm: string
    contagens: Record<string, number>
  } | null>(null)

  const [retidosTexto, setRetidosTexto] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [executando, setExecutando] = useState(false)
  const [resultadoVirada, setResultadoVirada] = useState<Record<string, number> | null>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErroCarga('')
    try {
      const supabase = createClient()

      const [histRes, alunosRes, empRes] = await Promise.all([
        buscarTodasPaginas<HistoricoRow>((from, to) =>
          supabase
            .from('alunos_turmas_historico')
            .select('situacao, registrado_em')
            .eq('ano', anoOrigem)
            .range(from, to)
        ),
        buscarTodasPaginas<AlunoAtivoRow>((from, to) =>
          supabase
            .from('alunos')
            .select('matricula, nome, turma_id, turmas(nome)')
            .eq('ativo', true)
            .order('nome')
            .range(from, to)
        ),
        buscarTodasPaginas<EmprestimoAbertoRow>((from, to) =>
          supabase
            .from('emprestimos')
            .select('id, aluno_matricula, status, data_saida, exemplar:livros_exemplares(acervo:acervo_id(titulo))')
            .neq('status', 'DEVOLVIDO')
            .range(from, to)
        ),
      ])

      if (histRes.error) {
        const msg = (histRes.error as { message?: string }).message ?? 'Erro ao verificar histórico da virada.'
        throw new Error(msg)
      }
      if (alunosRes.error) {
        const msg = (alunosRes.error as { message?: string }).message ?? 'Erro ao carregar alunos ativos.'
        throw new Error(msg)
      }

      if (histRes.data.length > 0) {
        const contagens: Record<string, number> = {}
        for (const h of histRes.data) {
          contagens[h.situacao] = (contagens[h.situacao] ?? 0) + 1
        }
        setHistoricoExistente({
          registradoEm: histRes.data[0].registrado_em,
          contagens,
        })
      } else {
        setHistoricoExistente(null)
      }

      const listaAlunos: AlunoAtivo[] = alunosRes.data.map(a => {
        const t = extrairPrimeiro(a.turmas)
        return {
          matricula: a.matricula,
          nome: a.nome,
          turma: t?.nome?.trim() ?? '',
        }
      })
      setAlunos(listaAlunos)

      if (!empRes.error) {
        const abertos: EmprestimoAberto[] = empRes.data.map(e => {
          const ex = extrairPrimeiro(e.exemplar)
          const ac = extrairPrimeiro(ex?.acervo)
          return {
            id: e.id,
            matricula: e.aluno_matricula,
            titulo: ac?.titulo?.trim() || '(sem título)',
            status: e.status,
          }
        })
        setEmprestimosAbertos(abertos)
      }
    } catch (e: unknown) {
      setErroCarga(e instanceof Error ? e.message : 'Não foi possível carregar os dados.')
    } finally {
      setCarregando(false)
    }
  }, [anoOrigem])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const mapaAlunos = useMemo(() => {
    const map = new Map<number, AlunoAtivo>()
    for (const a of alunos) map.set(a.matricula, a)
    return map
  }, [alunos])

  const analiseRetidos = useMemo(() => {
    const tokens = retidosTexto
      .split(/[\s,;]+/)
      .map(s => s.trim())
      .filter(Boolean)

    const validosSet = new Set<number>()
    const invalidos: string[] = []
    const naoEncontrados: number[] = []

    for (const tk of tokens) {
      if (!/^\d+$/.test(tk)) {
        invalidos.push(tk)
        continue
      }
      const num = Number(tk)
      if (mapaAlunos.has(num)) {
        validosSet.add(num)
      } else if (!naoEncontrados.includes(num)) {
        naoEncontrados.push(num)
      }
    }

    const reconhecidos = Array.from(validosSet).map(m => mapaAlunos.get(m)!)
    return {
      matriculas: Array.from(validosSet),
      set: validosSet,
      reconhecidos,
      invalidos,
      naoEncontrados,
    }
  }, [retidosTexto, mapaAlunos])

  const previa = useMemo(() => {
    const porGrupo = new Map<string, LinhaPrevia>()
    let totalPromovidos = 0
    let totalConcluintes = 0
    let totalRetidos = 0
    let totalEquipe = 0
    let totalMantidos = 0

    const concluintesSet = new Set<number>()

    for (const a of alunos) {
      const ehRetido = analiseRetidos.set.has(a.matricula)
      const { situacao, destino } = classificarAluno(a.turma, ehRetido)
      const origem = a.turma || 'Sem turma'

      if (situacao === 'promovido') totalPromovidos++
      else if (situacao === 'concluinte') {
        totalConcluintes++
        concluintesSet.add(a.matricula)
      } else if (situacao === 'retido') totalRetidos++
      else if (situacao === 'equipe') totalEquipe++
      else totalMantidos++

      const chave = `${origem}::${destino}`
      const atual = porGrupo.get(chave) ?? {
        origem,
        destino,
        total: 0,
        promovidos: 0,
        retidos: 0,
        concluintes: 0,
        ehEquipe: situacao === 'equipe',
      }
      atual.total++
      if (situacao === 'promovido') atual.promovidos++
      if (situacao === 'retido') atual.retidos++
      if (situacao === 'concluinte') atual.concluintes++
      porGrupo.set(chave, atual)
    }

    const linhas = Array.from(porGrupo.values()).sort((a, b) =>
      a.origem.localeCompare(b.origem, 'pt-BR') || a.destino.localeCompare(b.destino, 'pt-BR')
    )

    const pendenciasConcluintes = emprestimosAbertos
      .filter(e => concluintesSet.has(e.matricula))
      .map(e => {
        const aluno = mapaAlunos.get(e.matricula)
        return {
          ...e,
          nome: aluno?.nome ?? `Matrícula ${e.matricula}`,
          turma: aluno?.turma ?? '',
        }
      })

    return {
      linhas,
      totalPromovidos,
      totalConcluintes,
      totalRetidos,
      totalEquipe,
      totalMantidos,
      pendenciasConcluintes,
    }
  }, [alunos, analiseRetidos.set, emprestimosAbertos, mapaAlunos])

  function baixarBackupCSV() {
    if (alunos.length === 0) {
      toast_error('Não há alunos ativos para exportar.')
      return
    }
    const csv = gerarCSV(
      ['Matrícula', 'Nome', 'Turma'],
      alunos.map(a => [a.matricula, a.nome, a.turma])
    )
    baixarCSV(`backup_alunos_${anoOrigem}.csv`, csv)
    toast_success('Backup CSV baixado!')
  }

  async function confirmarVirada() {
    if (confirmacao.trim() !== textoConfirmacaoEsperado) return
    setExecutando(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.rpc('virar_ano_letivo', {
        p_ano_origem: anoOrigem,
        p_retidos: analiseRetidos.matriculas,
      })

      if (error) {
        toast_error(error.message || 'Erro ao executar virada de ano letivo.')
        return
      }

      setResultadoVirada((data ?? {}) as Record<string, number>)
      setConfirmacao('')
      toast_success(`Virada ${anoOrigem} → ${anoDestino} concluída com sucesso!`)
      await carregar()
    } catch (e: unknown) {
      toast_error(e instanceof Error ? e.message : 'Erro ao executar virada.')
    } finally {
      setExecutando(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/alunos"
            className="text-xs hover:underline inline-block mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            ← Voltar para Alunos
          </Link>
          <h1 className="text-xl font-medium">
            Virada {anoOrigem} → {anoDestino}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Grava o histórico das turmas de {anoOrigem}, inativa os concluintes do 3º ano e promove 1º e 2º anos.
          </p>
        </div>

        <button
          type="button"
          onClick={baixarBackupCSV}
          disabled={carregando || alunos.length === 0}
          className="border text-xs px-3 py-2 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
          style={{ borderColor: 'var(--border)' }}
        >
          ↓ Baixar CSV de backup
        </button>
      </div>

      {carregando ? (
        <div className="space-y-4">
          <div className="h-24 rounded-xl bg-gray-50 animate-pulse" />
          <div className="h-64 rounded-xl bg-gray-50 animate-pulse" />
        </div>
      ) : erroCarga ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-2">
          <p className="font-medium">Não foi possível preparar a virada</p>
          <p className="text-xs">{erroCarga}</p>
        </div>
      ) : historicoExistente ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-3">
          <div>
            <p className="text-sm font-medium text-emerald-950">
              Virada de {anoOrigem} já realizada em {formatarDataHoraBR(historicoExistente.registradoEm)}
            </p>
            <p className="text-xs text-emerald-900 mt-1">
              O histórico das turmas de {anoOrigem} já está salvo. Esta operação não pode ser executada duas vezes para o mesmo ano.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { chave: 'promovido', label: 'Promovidos' },
              { chave: 'concluinte', label: 'Concluintes' },
              { chave: 'retido', label: 'Retidos' },
              { chave: 'equipe', label: 'Equipe (EEEP)' },
              { chave: 'mantido', label: 'Mantidos' },
            ].map(item => (
              <div key={item.chave} className="rounded-lg bg-white border border-emerald-200 p-3 text-center">
                <p className="text-lg font-mono font-medium text-emerald-950">
                  {historicoExistente.contagens[item.chave] ?? 0}
                </p>
                <p className="text-[11px] text-emerald-800">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-emerald-900">
              Depois da virada, importe o CSV do novo 1º ano em{' '}
              <Link href="/importar" className="underline font-medium">
                Importar
              </Link>
              .
            </p>
            {resultadoVirada && (
              <span className="text-[11px] font-mono text-emerald-800">
                Resultado registrado agora
              </span>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Resumo da prévia */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Promovidos (1º→2º, 2º→3º)</p>
              <p className="text-2xl font-mono font-medium mt-1">{previa.totalPromovidos}</p>
            </div>
            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Concluintes (3º→inativo)</p>
              <p className="text-2xl font-mono font-medium mt-1">{previa.totalConcluintes}</p>
            </div>
            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Retidos (mantêm a turma)</p>
              <p className="text-2xl font-mono font-medium mt-1">{previa.totalRetidos}</p>
            </div>
            <div className="rounded-xl p-4 bg-gray-50 border" style={{ borderColor: 'var(--border)' }}>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Equipe (EEEP)</p>
              <p className="text-2xl font-mono font-medium mt-1">{previa.totalEquipe}</p>
            </div>
          </div>

          {/* Alerta de livros em aberto com concluintes */}
          {previa.pendenciasConcluintes.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  Atenção: {previa.pendenciasConcluintes.length}{' '}
                  {previa.pendenciasConcluintes.length === 1
                    ? 'empréstimo em aberto com aluno concluinte'
                    : 'empréstimos em aberto com alunos concluintes'}
                </p>
                <Link href="/emprestimos" className="text-xs underline font-medium">
                  Ver em Empréstimos →
                </Link>
              </div>
              <p className="text-xs text-amber-900">
                Esses alunos do 3º ano serão marcados como inativos na virada. O ideal é recolher os exemplares antes de confirmar:
              </p>
              <ul className="text-xs space-y-1 pt-1">
                {previa.pendenciasConcluintes.map(p => (
                  <li key={p.id} className="font-mono">
                    · {p.nome} ({p.turma}) — {p.titulo}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Campo de retidos */}
          <div className="border rounded-xl p-4 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <div>
              <label htmlFor="retidos-input" className="block text-sm font-medium">
                Matrículas de alunos retidos (uma por linha ou separadas por vírgula)
              </label>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Quem estiver nesta lista permanecerá ativo na mesma turma em {anoDestino}.
              </p>
            </div>

            <textarea
              id="retidos-input"
              rows={3}
              value={retidosTexto}
              onChange={e => setRetidosTexto(e.target.value)}
              placeholder="Ex: 2805315, 2901420"
              className="w-full text-sm font-mono p-3 rounded-lg border bg-white"
              style={{ borderColor: 'var(--border)' }}
            />

            {analiseRetidos.reconhecidos.length > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Retidos reconhecidos ({analiseRetidos.reconhecidos.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analiseRetidos.reconhecidos.map(a => (
                    <span
                      key={a.matricula}
                      className="px-2 py-0.5 rounded-full border bg-gray-50 text-[11px]"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {a.nome} ({a.turma} · {a.matricula})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(analiseRetidos.naoEncontrados.length > 0 || analiseRetidos.invalidos.length > 0) && (
              <p className="text-xs text-amber-800">
                {analiseRetidos.naoEncontrados.length > 0 && (
                  <>Não encontrados entre os ativos: {analiseRetidos.naoEncontrados.join(', ')}. </>
                )}
                {analiseRetidos.invalidos.length > 0 && (
                  <>Valores ignorados (não numéricos): {analiseRetidos.invalidos.join(', ')}.</>
                )}
              </p>
            )}
          </div>

          {/* Tabela prévia origem -> destino */}
          <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            <div className="bg-gray-50 px-4 py-2.5 flex items-center justify-between">
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Prévia de movimentação por turma ({alunos.length} ativos)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead className="bg-gray-50 border-t" style={{ borderColor: 'var(--border)' }}>
                  <tr>
                    <th className="text-left px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Origem ({anoOrigem})</th>
                    <th className="text-left px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Destino ({anoDestino})</th>
                    <th className="text-center px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Total</th>
                    <th className="text-left px-4 py-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {previa.linhas.map((l, idx) => (
                    <tr key={`${l.origem}-${l.destino}-${idx}`} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="px-4 py-2 font-medium">{l.origem}</td>
                      <td className="px-4 py-2">{l.destino}</td>
                      <td className="px-4 py-2 text-center font-mono">{l.total}</td>
                      <td className="px-4 py-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {l.ehEquipe
                          ? 'Equipe — não muda'
                          : l.concluintes > 0
                            ? 'Marca como concluinte (inativo, passaporte ativo)'
                            : l.retidos > 0
                              ? 'Mantém turma e status ativo'
                              : l.promovidos > 0
                                ? 'Promove para a série seguinte'
                                : 'Mantém turma atual'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bloco de confirmação */}
          <div className="border border-red-200 bg-red-50/50 rounded-xl p-5 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-medium text-red-950">Confirmar virada para {anoDestino}</p>
              <p className="text-xs text-red-900">
                Execute esta ação apenas após o encerramento do ano letivo de {anoOrigem} (resultado final e recuperação). Depois da virada, importe o CSV do novo 1º ano em{' '}
                <Link href="/importar" className="underline font-medium">
                  Importar
                </Link>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={confirmacao}
                onChange={e => setConfirmacao(e.target.value)}
                placeholder={`Digite ${textoConfirmacaoEsperado}`}
                className="text-sm font-mono px-3 py-2 rounded-lg border bg-white min-w-[220px]"
                style={{ borderColor: 'var(--border)' }}
              />
              <button
                type="button"
                onClick={() => void confirmarVirada()}
                disabled={executando || confirmacao.trim() !== textoConfirmacaoEsperado}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 transition-colors"
              >
                {executando ? 'Executando virada...' : 'Confirmar virada'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
