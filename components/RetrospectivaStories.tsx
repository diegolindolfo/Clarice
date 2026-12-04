'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DadosRetrospectiva, LivroRetro } from '@/lib/retrospectiva'
import {
  baixarRetrospectivaPNG,
  compartilharRetrospectivaPNG,
  type VarianteCardRetro,
} from '@/lib/exportarRetrospectivaPNG'
import { SeloEmblema, SeloMiniIcone } from '@/components/SeloEmblema'
import { createClient } from '@/lib/supabase'
import { fmt } from '@/lib/utils'

type EventoRetrospectiva = 'abertura' | 'download' | 'compartilhamento'

function registrarEventoRetro(matricula: number, ano: number, evento: EventoRetrospectiva) {
  try {
    const supabase = createClient()
    void Promise.resolve(
      supabase.rpc('registrar_evento_retrospectiva', {
        p_matricula: matricula,
        p_ano: ano,
        p_evento: evento,
      })
    ).catch(() => {})
  } catch {
    // Registro silencioso para não impactar a experiência do aluno
  }
}

type SlideId = 'abertura' | 'total' | 'jornada' | 'ritmo' | 'universo' | 'perfil' | 'resumo'

type Props = {
  dados: DadosRetrospectiva
  onFechar: () => void
}

const DURACAO_SLIDE_MS = 6500

const PALETAS: Record<SlideId, { bg: string; acento: string; badge: string }> = {
  abertura: {
    bg: 'radial-gradient(circle at 82% 14%, rgba(231, 200, 115, 0.24), transparent 52%), radial-gradient(circle at 14% 88%, rgba(16, 185, 129, 0.16), transparent 50%), #141210',
    acento: '#e7c873',
    badge: 'rgba(231, 200, 115, 0.16)',
  },
  total: {
    bg: 'radial-gradient(circle at 18% 18%, rgba(16, 185, 129, 0.25), transparent 52%), radial-gradient(circle at 86% 84%, rgba(231, 200, 115, 0.14), transparent 48%), #0f1714',
    acento: '#6ee7b7',
    badge: 'rgba(16, 185, 129, 0.16)',
  },
  jornada: {
    bg: 'radial-gradient(circle at 84% 16%, rgba(217, 119, 87, 0.24), transparent 52%), radial-gradient(circle at 15% 86%, rgba(231, 200, 115, 0.14), transparent 50%), #191311',
    acento: '#f4a27e',
    badge: 'rgba(217, 119, 87, 0.18)',
  },
  ritmo: {
    bg: 'radial-gradient(circle at 75% 15%, rgba(231, 200, 115, 0.22), transparent 52%), radial-gradient(circle at 20% 85%, rgba(99, 102, 241, 0.18), transparent 50%), #13131b',
    acento: '#e7c873',
    badge: 'rgba(231, 200, 115, 0.16)',
  },
  universo: {
    bg: 'radial-gradient(circle at 20% 15%, rgba(168, 85, 247, 0.22), transparent 52%), radial-gradient(circle at 85% 85%, rgba(231, 200, 115, 0.14), transparent 48%), #17121c',
    acento: '#d8b4fe',
    badge: 'rgba(168, 85, 247, 0.18)',
  },
  perfil: {
    bg: 'radial-gradient(circle at 82% 16%, rgba(231, 200, 115, 0.26), transparent 54%), radial-gradient(circle at 14% 85%, rgba(20, 184, 166, 0.16), transparent 48%), #151412',
    acento: '#e7c873',
    badge: 'rgba(231, 200, 115, 0.18)',
  },
  resumo: {
    bg: 'radial-gradient(circle at 82% 12%, rgba(231, 200, 115, 0.22), transparent 50%), radial-gradient(circle at 15% 88%, rgba(16, 185, 129, 0.16), transparent 50%), #141210',
    acento: '#e7c873',
    badge: 'rgba(231, 200, 115, 0.16)',
  },
}

function CapaLivroRetro({ livro, tamanho = 'pequeno' }: { livro: LivroRetro; tamanho?: 'pequeno' | 'medio' | 'grande' }) {
  const [falhou, setFalhou] = useState(false)
  const dims = tamanho === 'grande' ? 'w-16 h-24' : tamanho === 'medio' ? 'w-14 h-20' : 'w-12 h-16'

  if (!livro.imagem_url || falhou) {
    return (
      <div
        className={`${dims} shrink-0 rounded-lg border border-white/15 bg-white/10 flex items-center justify-center`}
        style={{ fontFamily: 'var(--font-dm-serif), serif' }}
      >
        <span className={tamanho === 'pequeno' ? 'text-lg text-amber-200' : 'text-2xl text-amber-200'}>
          {livro.titulo.charAt(0).toUpperCase()}
        </span>
      </div>
    )
  }

  return (
    <div className={`${dims} shrink-0 rounded-lg overflow-hidden border border-white/15 bg-white/10`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={livro.imagem_url}
        alt={livro.titulo}
        className="w-full h-full object-cover"
        onError={() => setFalhou(true)}
      />
    </div>
  )
}

export default function RetrospectivaStories({ dados, onFechar }: Props) {
  const slides = useMemo<SlideId[]>(() => {
    const lista: SlideId[] = ['abertura', 'total']
    if (dados.primeiroLivro) lista.push('jornada')
    if (dados.totalLidosAno >= 2) lista.push('ritmo')
    if (dados.generoFavorito || dados.autorFavorito) lista.push('universo')
    if (dados.totalLidosAno >= 1) lista.push('perfil')
    lista.push('resumo')
    return lista
  }, [dados])

  const [indice, setIndice] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [segurando, setSegurando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [baixando, setBaixando] = useState(false)
  const [compartilhando, setCompartilhando] = useState(false)
  const [varianteCard, setVarianteCard] = useState<VarianteCardRetro>('classico')
  const [avisoAcao, setAvisoAcao] = useState('')

  const progressoRef = useRef({ indice: 0, decorrido: 0 })
  const downTimeRef = useRef(0)
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointerAtivoRef = useRef(false)
  const aberturaRegistradaRef = useRef<string | null>(null)

  useEffect(() => {
    const chave = `${dados.aluno.matricula}:${dados.ano}`
    if (aberturaRegistradaRef.current === chave) return
    aberturaRegistradaRef.current = chave
    registrarEventoRetro(dados.aluno.matricula, dados.ano, 'abertura')
  }, [dados.aluno.matricula, dados.ano])

  const slideAtual = slides[indice] ?? 'abertura'
  const ehUltimo = indice === slides.length - 1
  const paleta = PALETAS[slideAtual]

  const avancar = useCallback(() => {
    setProgresso(0)
    setIndice(i => {
      const prox = i < slides.length - 1 ? i + 1 : i
      progressoRef.current = { indice: prox, decorrido: 0 }
      return prox
    })
  }, [slides.length])

  const voltar = useCallback(() => {
    setProgresso(0)
    setIndice(i => {
      const ant = i > 0 ? i - 1 : 0
      progressoRef.current = { indice: ant, decorrido: 0 }
      return ant
    })
  }, [])

  const reiniciar = useCallback(() => {
    progressoRef.current = { indice: 0, decorrido: 0 }
    setProgresso(0)
    setPausado(false)
    setSegurando(false)
    setIndice(0)
  }, [])

  // Scroll lock no body
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  // Limpa timer de hold ao desmontar
  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
    }
  }, [])

  // Atalhos de teclado
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { onFechar(); return }
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        avancar()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        voltar()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [avancar, voltar, onFechar])

  // Auto-avanço contínuo: retoma exatamente de onde parou ao despausar/soltar
  useEffect(() => {
    if (ehUltimo) {
      progressoRef.current = { indice, decorrido: DURACAO_SLIDE_MS }
      setProgresso(100)
      return
    }

    const baseDecorrido =
      progressoRef.current.indice === indice ? progressoRef.current.decorrido : 0

    if (pausado || segurando) {
      progressoRef.current = { indice, decorrido: baseDecorrido }
      setProgresso(Math.min(100, (baseDecorrido / DURACAO_SLIDE_MS) * 100))
      return
    }

    const inicioSessao = performance.now()
    let rafId = 0
    let cancelado = false
    let concluiu = false

    function tick(agora: number) {
      if (cancelado) return
      const decorrido = baseDecorrido + (agora - inicioSessao)
      const pct = Math.min(100, (decorrido / DURACAO_SLIDE_MS) * 100)
      setProgresso(pct)
      if (pct >= 100) {
        concluiu = true
        progressoRef.current = { indice: indice + 1, decorrido: 0 }
        avancar()
        return
      }
      progressoRef.current = { indice, decorrido }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelado = true
      cancelAnimationFrame(rafId)
      if (!concluiu && progressoRef.current.indice === indice) {
        progressoRef.current = {
          indice,
          decorrido: Math.min(DURACAO_SLIDE_MS, baseDecorrido + (performance.now() - inicioSessao)),
        }
      }
    }
  }, [indice, pausado, segurando, ehUltimo, avancar])

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const alvo = e.target as HTMLElement | null
    if (alvo?.closest('button, a')) return

    pointerAtivoRef.current = true
    downTimeRef.current = Date.now()
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
    holdTimerRef.current = setTimeout(() => {
      setSegurando(true)
    }, 180)
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointerAtivoRef.current) return
    pointerAtivoRef.current = false
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current)
      holdTimerRef.current = null
    }

    const segurou = segurando || Date.now() - downTimeRef.current >= 180
    if (segurou) {
      setSegurando(false)
      return
    }

    const alvo = e.target as HTMLElement | null
    if (alvo?.closest('button, a')) return

    const rect = e.currentTarget.getBoundingClientRect()
    const relX = (e.clientX - rect.left) / rect.width
    if (relX < 0.3) voltar()
    else avancar()
  }

  function cancelarHold() {
    pointerAtivoRef.current = false
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current)
      holdTimerRef.current = null
    }
    if (segurando) setSegurando(false)
  }

  async function handleBaixarPNG() {
    setBaixando(true)
    setAvisoAcao('')
    try {
      await baixarRetrospectivaPNG(dados, varianteCard)
      registrarEventoRetro(dados.aluno.matricula, dados.ano, 'download')
      setAvisoAcao('Imagem salva! Pronta para postar nos Stories ou WhatsApp.')
    } catch {
      setAvisoAcao('Não foi possível gerar a imagem agora. Tente novamente.')
    } finally {
      setBaixando(false)
    }
  }

  async function handleCompartilhar() {
    setCompartilhando(true)
    setAvisoAcao('')
    try {
      const status = await compartilharRetrospectivaPNG(dados, varianteCard)
      if (status === 'shared') {
        registrarEventoRetro(dados.aluno.matricula, dados.ano, 'compartilhamento')
        setAvisoAcao('Compartilhado com sucesso!')
      } else if (status === 'downloaded') {
        registrarEventoRetro(dados.aluno.matricula, dados.ano, 'download')
        setAvisoAcao('Imagem salva para você enviar no WhatsApp ou Instagram.')
      }
    } catch {
      setAvisoAcao('Não foi possível compartilhar agora.')
    } finally {
      setCompartilhando(false)
    }
  }

  const maxMesRitmo = Math.max(...dados.porMes.map(m => m.total), 1)

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center sm:p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Retrospectiva ${dados.ano} de ${dados.aluno.nome}`}
    >
      {/* Seta esquerda (desktop) */}
      <button
        type="button"
        onClick={voltar}
        disabled={indice === 0}
        aria-label="Slide anterior"
        className="hidden sm:flex w-11 h-11 rounded-full border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 items-center justify-center mr-4 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
      >
        ‹
      </button>

      {/* Moldura Story */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={cancelarHold}
        onPointerLeave={cancelarHold}
        className="relative w-full h-full sm:w-[420px] sm:h-[min(800px,92vh)] sm:rounded-3xl overflow-hidden border border-white/10 shadow-2xl flex flex-col text-white cursor-pointer touch-pan-y"
        style={{ background: paleta.bg }}
      >
        {/* Barra de progresso segmentada + controles */}
        <div className="relative z-20 px-4 pt-4 pb-2">
          <div className="flex gap-1.5 mb-3">
            {slides.map((s, i) => {
              const width = i < indice ? 100 : i === indice ? (ehUltimo ? 100 : progresso) : 0
              return (
                <div key={s} className="flex-1 h-[3px] rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white"
                    style={{ width: `${width}%` }}
                  />
                </div>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/65 truncate">
                República da Leitura · {dados.ano}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!ehUltimo && (
                <button
                  type="button"
                  onClick={() => setPausado(p => !p)}
                  aria-label={pausado ? 'Retomar apresentação' : 'Pausar apresentação'}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs text-white/90"
                >
                  {pausado ? '▶' : '⏸'}
                </button>
              )}
              <button
                type="button"
                onClick={onFechar}
                aria-label="Fechar retrospectiva"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm text-white/90"
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        {/* Conteúdo do slide ativo */}
        <div key={slideAtual} className="relative z-10 flex-1 px-6 py-4 flex flex-col justify-between overflow-y-auto animate-retro-in">
          {slideAtual === 'abertura' && (
            <div className="my-auto py-4">
              <span
                className="inline-block text-[10px] font-mono uppercase tracking-[0.22em] px-3 py-1 rounded-full mb-6"
                style={{ backgroundColor: paleta.badge, color: paleta.acento }}
              >
                Retrospectiva {dados.ano}
              </span>
              <h2
                className="text-4xl sm:text-[42px] leading-[1.08] mb-4"
                style={{ fontFamily: 'var(--font-dm-serif), serif' }}
              >
                Olá, {dados.aluno.primeiroNome}.
              </h2>
              <p className="text-base text-white/80 leading-relaxed mb-8">
                Sua passagem pela <strong className="text-white font-medium">Biblioteca Clarice Lispector</strong> em {dados.ano} deixou marcas no seu passaporte. Vamos abrir seus destaques do ano?
              </p>

              <div className="rounded-2xl border border-white/15 bg-white/5 p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-white/55">Portador</p>
                  <p className="text-sm font-medium truncate mt-0.5">{dados.aluno.nome}</p>
                </div>
                {dados.aluno.turma && (
                  <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-white/10 text-white/85 shrink-0">
                    {dados.aluno.turma}
                  </span>
                )}
              </div>
            </div>
          )}

          {slideAtual === 'total' && (
            <div className="my-auto py-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/60 mb-3">
                Sua estante em {dados.ano}
              </p>

              {dados.totalLidosAno > 0 ? (
                <>
                  <div
                    className="text-[88px] leading-none mb-2"
                    style={{ fontFamily: 'var(--font-dm-serif), serif', color: paleta.acento }}
                  >
                    {dados.totalLidosAno}
                  </div>
                  <h2
                    className="text-2xl leading-tight mb-4"
                    style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                  >
                    {dados.totalLidosAno === 1
                      ? 'livro carimbado este ano.'
                      : 'livros carimbados este ano.'}
                  </h2>
                  <p className="text-sm text-white/75 leading-relaxed mb-7">
                    Cada devolução virou um carimbo registrado em {dados.mesesAtivos}{' '}
                    {dados.mesesAtivos === 1 ? 'mês ativo' : 'meses ativos'} de leitura.
                  </p>
                </>
              ) : (
                <>
                  <div className="mb-4">
                    <SeloEmblema id="volume-5" variante="escuro" size={62} />
                  </div>
                  <h2
                    className="text-3xl leading-tight mb-3"
                    style={{ fontFamily: 'var(--font-dm-serif), serif', color: paleta.acento }}
                  >
                    Sua história em {dados.ano} está começando.
                  </h2>
                  <p className="text-sm text-white/75 leading-relaxed mb-7">
                    {dados.emLeituraAgora > 0
                      ? `Você está com ${dados.emLeituraAgora} ${dados.emLeituraAgora === 1 ? 'livro em leitura' : 'livros em leitura'} agora. Ao devolver, ele vira seu primeiro carimbo de ${dados.ano}!`
                      : `Ainda não há devoluções registradas em ${dados.ano}. Passe na biblioteca e escolha sua próxima leitura!`}
                  </p>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/55">
                    Ritmo médio
                  </p>
                  <p className="text-lg font-mono mt-1" style={{ color: paleta.acento }}>
                    {dados.mediaDiasPorLivro
                      ? `${dados.mediaDiasPorLivro} ${dados.mediaDiasPorLivro === 1 ? 'dia' : 'dias'}/livro`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/55">
                    Em leitura agora
                  </p>
                  <p className="text-lg font-mono mt-1 text-white">
                    {dados.emLeituraAgora} {dados.emLeituraAgora === 1 ? 'livro' : 'livros'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {slideAtual === 'jornada' && dados.primeiroLivro && (
            <div className="my-auto py-2 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/60 mb-1">
                  De ponta a ponta
                </p>
                <h2
                  className="text-3xl leading-tight"
                  style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                >
                  Como a jornada começou e onde chegou
                </h2>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/5 p-4 flex items-center gap-3.5">
                <CapaLivroRetro livro={dados.primeiroLivro} tamanho="grande" />
                <div className="min-w-0 flex-1">
                  <span
                    className="text-[10px] font-mono uppercase tracking-[0.16em]"
                    style={{ color: paleta.acento }}
                  >
                    1º carimbo de {dados.ano} · {fmt(dados.primeiroLivro.data)}
                  </span>
                  <p className="text-base font-medium leading-snug mt-1 line-clamp-2">
                    {dados.primeiroLivro.titulo}
                  </p>
                  {dados.primeiroLivro.autor && (
                    <p className="text-xs text-white/65 truncate mt-0.5">{dados.primeiroLivro.autor}</p>
                  )}
                </div>
              </div>

              {dados.ultimoLivro && (
                <div className="rounded-2xl border border-white/15 bg-white/5 p-4 flex items-center gap-3.5">
                  <CapaLivroRetro livro={dados.ultimoLivro} tamanho="grande" />
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/60">
                      Carimbo mais recente · {fmt(dados.ultimoLivro.data)}
                    </span>
                    <p className="text-base font-medium leading-snug mt-1 line-clamp-2">
                      {dados.ultimoLivro.titulo}
                    </p>
                    {dados.ultimoLivro.autor && (
                      <p className="text-xs text-white/65 truncate mt-0.5">{dados.ultimoLivro.autor}</p>
                    )}
                  </div>
                </div>
              )}

              {dados.leituraMaisRapida && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/55">
                      Leitura mais rápida
                    </p>
                    <p className="text-xs text-white/90 truncate mt-0.5">{dados.leituraMaisRapida.titulo}</p>
                  </div>
                  <span
                    className="text-xs font-mono px-2.5 py-1 rounded-full shrink-0"
                    style={{ backgroundColor: paleta.badge, color: paleta.acento }}
                  >
                    {dados.leituraMaisRapida.dias} {dados.leituraMaisRapida.dias === 1 ? 'dia' : 'dias'}
                  </span>
                </div>
              )}
            </div>
          )}

          {slideAtual === 'ritmo' && (
            <div className="my-auto py-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/60 mb-2">
                Seu ritmo ao longo do ano
              </p>

              {dados.melhorMes ? (
                <>
                  <h2
                    className="text-3xl sm:text-4xl leading-tight mb-2"
                    style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                  >
                    <span style={{ color: paleta.acento }}>{dados.melhorMes.nome}</span> foi o seu auge.
                  </h2>
                  <p className="text-sm text-white/75 mb-6">
                    Você completou <strong className="text-white">{dados.melhorMes.total}</strong>{' '}
                    {dados.melhorMes.total === 1 ? 'livro' : 'livros'} só nesse mês
                    {dados.mesesConsecutivos >= 2
                      ? ` e manteve uma sequência de ${dados.mesesConsecutivos} meses seguidos lendo.`
                      : '.'}
                  </p>
                </>
              ) : (
                <h2
                  className="text-3xl leading-tight mb-6"
                  style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                >
                  Calendário de leituras
                </h2>
              )}

              {/* Gráfico de 12 meses */}
              <div className="rounded-2xl border border-white/12 bg-white/5 p-4">
                <div className="h-36 flex items-end gap-1.5">
                  {dados.porMes.map(m => {
                    const isPico = dados.melhorMes?.mesIndex === m.mesIndex && m.total > 0
                    const alturaPct = m.total > 0 ? Math.max(14, Math.round((m.total / maxMesRitmo) * 100)) : 5
                    return (
                      <div key={m.mesIndex} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5">
                        {m.total > 0 && (
                          <span
                            className="text-[10px] font-mono"
                            style={{ color: isPico ? paleta.acento : 'rgba(255,255,255,0.65)' }}
                          >
                            {m.total}
                          </span>
                        )}
                        <div
                          className="w-full rounded-t-md transition-[height,opacity] duration-500"
                          style={{
                            height: `${alturaPct}%`,
                            backgroundColor: isPico
                              ? paleta.acento
                              : m.total > 0
                                ? 'rgba(255,255,255,0.48)'
                                : 'rgba(255,255,255,0.12)',
                          }}
                        />
                        <span
                          className="text-[9px] font-mono uppercase"
                          style={{ color: isPico ? paleta.acento : 'rgba(255,255,255,0.5)' }}
                        >
                          {m.sigla[0]}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {slideAtual === 'universo' && (
            <div className="my-auto py-2 space-y-5">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-white/60 mb-2">
                  Seu universo literário
                </p>
                {dados.generoFavorito ? (
                  <h2
                    className="text-3xl leading-tight"
                    style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                  >
                    <span style={{ color: paleta.acento }}>{dados.generoFavorito.nome}</span> dominou a sua mochila.
                  </h2>
                ) : (
                  <h2
                    className="text-3xl leading-tight"
                    style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                  >
                    As vozes que acompanharam você
                  </h2>
                )}
              </div>

              {dados.topGeneros.length > 0 && (
                <div className="rounded-2xl border border-white/12 bg-white/5 p-4 space-y-3">
                  {dados.topGeneros.map((g, idx) => (
                    <div key={g.nome}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-white truncate pr-2">{g.nome}</span>
                        <span className="font-mono text-white/65 shrink-0">
                          {g.total} · {g.pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(8, g.pct)}%`,
                            backgroundColor: idx === 0 ? paleta.acento : 'rgba(255,255,255,0.45)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {dados.autorFavorito && (
                <div className="rounded-2xl border border-white/12 bg-white/5 p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/55">
                      Autor mais lido em {dados.ano}
                    </p>
                    <p className="text-base font-medium text-white truncate mt-1">
                      {dados.autorFavorito.nome}
                    </p>
                  </div>
                  <span
                    className="text-xs font-mono px-2.5 py-1 rounded-full shrink-0"
                    style={{ backgroundColor: paleta.badge, color: paleta.acento }}
                  >
                    {dados.autorFavorito.total} {dados.autorFavorito.total === 1 ? 'obra' : 'obras'}
                  </span>
                </div>
              )}
            </div>
          )}

          {slideAtual === 'perfil' && (
            <div className="my-auto py-2 space-y-4">
              <div className="rounded-2xl border border-white/15 bg-white/5 p-5">
                <p
                  className="text-[10px] font-mono uppercase tracking-[0.2em] mb-3"
                  style={{ color: paleta.acento }}
                >
                  Sua personalidade literária
                </p>
                <div className="flex items-center gap-3.5 mb-3">
                  <SeloEmblema id={dados.perfilLeitor.id} variante="escuro" size={56} className="shrink-0" />
                  <h2
                    className="text-3xl leading-tight"
                    style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                  >
                    {dados.perfilLeitor.titulo}
                  </h2>
                </div>
                <p className="text-sm text-white/80 leading-relaxed">
                  {dados.perfilLeitor.frase}
                </p>
              </div>

              {dados.ranking && (dados.ranking.geral || dados.ranking.turma) && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                    <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/55">
                      Na turma
                    </p>
                    <p className="text-xl font-mono mt-1 text-white">
                      {dados.ranking.turma ? `#${dados.ranking.turma}` : '—'}
                      <span className="text-xs text-white/55 ml-1">/ {dados.ranking.turmaTotal}</span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                    <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/55">
                      Geral da escola
                    </p>
                    <p className="text-xl font-mono mt-1" style={{ color: paleta.acento }}>
                      {dados.ranking.geral ? `#${dados.ranking.geral}` : '—'}
                      <span className="text-xs text-white/55 ml-1">/ {dados.ranking.geralTotal}</span>
                    </p>
                  </div>
                </div>
              )}

              {dados.selosConquistados.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.15em] text-white/55 mb-2">
                    {dados.selosConquistados.length}{' '}
                    {dados.selosConquistados.length === 1 ? 'selo desbloqueado' : 'selos desbloqueados'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {dados.selosConquistados.slice(0, 6).map(s => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-white/10 text-white/90"
                      >
                        <SeloMiniIcone id={s.id} size={13} className="text-amber-200 shrink-0" />
                        {s.nome}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {slideAtual === 'resumo' && (
            <div className="flex-1 flex flex-col justify-between gap-2.5 py-1">
              {/* Seletor das 3 variações visuais do card */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/10 p-1">
                {([
                  ['classico', 'Clássico'],
                  ['pergaminho', 'Pergaminho'],
                  ['estante', 'Estante'],
                ] as const).map(([id, label]) => {
                  const ativo = varianteCard === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVarianteCard(id)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                        ativo
                          ? 'bg-white text-[#141210]'
                          : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              {/* Prévia do card social (sem matrícula, com Turma, Ano, Biblioteca e Escola) */}
              {(() => {
                const isClaro = varianteCard === 'pergaminho'
                const isEstante = varianteCard === 'estante'
                const estiloCard = isClaro
                  ? { backgroundColor: '#F6F1E7', color: '#171513', borderColor: '#D6CCB8' }
                  : isEstante
                    ? { backgroundColor: '#0D241E', color: '#FAF6EE', borderColor: 'rgba(231, 200, 115, 0.36)' }
                    : { backgroundColor: '#141210', color: '#FAF8F4', borderColor: 'rgba(231, 200, 115, 0.30)' }
                const corAcento = isClaro ? '#0F5132' : '#E7C873'
                const corSuave = isClaro ? '#57534E' : 'rgba(255, 255, 255, 0.68)'
                const corDiv = isClaro ? '#DCD3C2' : 'rgba(255, 255, 255, 0.14)'

                return (
                  <div
                    className="flex-1 flex flex-col justify-between rounded-2xl border p-4 sm:p-5 gap-3 transition-colors"
                    style={estiloCard}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-mono uppercase tracking-[0.16em]"
                        style={{ color: corAcento }}
                      >
                        Retrospectiva {dados.ano}
                      </span>
                      {dados.aluno.turma && (
                        <span
                          className="text-xs font-mono font-semibold px-3 py-1 rounded-full"
                          style={{
                            backgroundColor: corAcento,
                            color: isClaro ? '#F6F1E7' : '#141210',
                          }}
                        >
                          {dados.aluno.turma}
                        </span>
                      )}
                    </div>

                    <div>
                      <p
                        className="text-2xl leading-tight truncate"
                        style={{ fontFamily: 'var(--font-dm-serif), serif' }}
                      >
                        {dados.aluno.nomeCurto}
                      </p>

                      {isEstante ? (
                        <div className="flex items-center justify-between gap-3 mt-2">
                          <div className="flex items-baseline gap-2.5">
                            <span
                              className="text-5xl leading-none"
                              style={{ fontFamily: 'var(--font-dm-serif), serif', color: corAcento }}
                            >
                              {dados.totalLidosAno}
                            </span>
                            <span className="text-xs font-medium uppercase tracking-[0.08em]" style={{ color: corSuave }}>
                              {dados.totalLidosAno === 1 ? 'livro em' : 'livros em'} {dados.ano}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 min-w-0">
                            <SeloEmblema id={dados.perfilLeitor.id} variante="escuro" size={32} className="shrink-0" />
                            <span className="text-xs font-medium truncate">{dados.perfilLeitor.titulo}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-baseline gap-3 mt-1.5">
                          <span
                            className="text-6xl leading-none"
                            style={{ fontFamily: 'var(--font-dm-serif), serif', color: corAcento }}
                          >
                            {dados.totalLidosAno}
                          </span>
                          <span className="text-sm font-medium" style={{ color: corSuave }}>
                            {dados.totalLidosAno === 1 ? 'livro lido em' : 'livros lidos em'} {dados.ano}
                          </span>
                        </div>
                      )}
                    </div>

                    {isEstante ? (
                      <div className="space-y-2">
                        <p className="text-[10px] font-mono uppercase tracking-[0.16em]" style={{ color: corAcento }}>
                          Livros que marcaram meu {dados.ano}
                        </p>
                        {dados.destaquesLivros.length > 0 ? (
                          dados.destaquesLivros.slice(0, 3).map((livro, idx) => (
                            <div
                              key={livro.titulo}
                              className="rounded-xl px-3 py-2 flex items-center gap-2.5 border"
                              style={{
                                backgroundColor: 'rgba(250, 246, 238, 0.06)',
                                borderColor: idx === 0 ? 'rgba(231, 200, 115, 0.35)' : 'rgba(250, 246, 238, 0.12)',
                              }}
                            >
                              <span className="text-xs font-mono shrink-0" style={{ color: corAcento }}>
                                0{idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">{livro.titulo}</p>
                                {livro.autor && (
                                  <p className="text-[11px] truncate" style={{ color: corSuave }}>{livro.autor}</p>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-sm py-3" style={{ color: corSuave }}>
                            Sua estante deste ano espera pelos próximos capítulos.
                          </p>
                        )}
                        {(dados.ranking?.geral || dados.melhorMes) && (
                          <div className="pt-1 flex items-center justify-between gap-2 text-[11px]" style={{ color: corSuave }}>
                            <span>
                              {dados.melhorMes ? `Melhor mês: ${dados.melhorMes.nome} (${dados.melhorMes.total})` : ''}
                            </span>
                            {dados.ranking?.geral && dados.ranking.geralTotal && (
                              <span className="font-mono font-medium" style={{ color: corAcento }}>
                                Ranking: #{dados.ranking.geral} de {dados.ranking.geralTotal}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div
                          className="rounded-xl border px-3.5 py-2.5 flex items-center gap-3"
                          style={{
                            backgroundColor: isClaro ? '#FFFFFF' : 'rgba(255, 255, 255, 0.05)',
                            borderColor: isClaro ? '#DDD3C1' : 'rgba(231, 200, 115, 0.25)',
                          }}
                        >
                          <SeloEmblema
                            id={dados.perfilLeitor.id}
                            variante={isClaro ? 'claro' : 'escuro'}
                            size={42}
                            className="shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono uppercase tracking-[0.15em]" style={{ color: corAcento }}>
                              Personalidade
                            </p>
                            <p className="text-base font-medium truncate mt-0.5">
                              {dados.perfilLeitor.titulo}
                            </p>
                          </div>
                        </div>

                        <div className="divide-y text-sm" style={{ borderColor: corDiv }}>
                          <div className="py-2 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: corAcento }}>
                              Melhor mês
                            </span>
                            <span className="font-semibold text-right truncate">
                              {dados.melhorMes ? `${dados.melhorMes.nome} · ${dados.melhorMes.total}` : '—'}
                            </span>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2" style={{ borderColor: corDiv }}>
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: corAcento }}>
                              Gênero favorito
                            </span>
                            <span className="font-semibold text-right">
                              {dados.generoFavorito?.nome ?? 'Diversos'}
                            </span>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2" style={{ borderColor: corDiv }}>
                            <span className="text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: corAcento }}>
                              Ranking {dados.ano}
                            </span>
                            <div className="text-right">
                              <p className="font-semibold">
                                {dados.ranking?.geral && dados.ranking.geralTotal
                                  ? `#${dados.ranking.geral} de ${dados.ranking.geralTotal} na escola`
                                  : dados.ranking?.turma && dados.ranking.turmaTotal
                                    ? `#${dados.ranking.turma} de ${dados.ranking.turmaTotal} na turma`
                                    : `${dados.selosConquistados.length} ${dados.selosConquistados.length === 1 ? 'selo' : 'selos'}`}
                              </p>
                              {dados.ranking?.geral && dados.ranking?.turma && dados.ranking.turmaTotal > 0 && (
                                <p className="text-[11px]" style={{ color: corSuave }}>
                                  #{dados.ranking.turma} de {dados.ranking.turmaTotal} na turma
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="pt-2 border-t flex flex-col gap-0.5" style={{ borderColor: corDiv }}>
                      <p className="text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: corAcento }}>
                        Biblioteca Clarice Lispector
                      </p>
                      <p className="text-[11px]" style={{ color: corSuave }}>
                        EEEP Prof. José Augusto Torres
                      </p>
                    </div>
                  </div>
                )
              })()}

              {/* Ações de download e compartilhamento */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleBaixarPNG}
                  disabled={baixando || compartilhando}
                  className="w-full py-3 rounded-xl text-sm font-medium text-[#141210] transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: paleta.acento }}
                >
                  {baixando ? 'Gerando imagem 9:16…' : '↓ Salvar imagem (Story)'}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCompartilhar}
                    disabled={baixando || compartilhando}
                    className="py-2.5 rounded-xl text-xs font-medium border border-white/20 bg-white/10 hover:bg-white/15 disabled:opacity-50"
                  >
                    {compartilhando ? 'Abrindo…' : '↗ Compartilhar'}
                  </button>
                  <button
                    type="button"
                    onClick={reiniciar}
                    className="py-2.5 rounded-xl text-xs font-medium border border-white/15 bg-white/5 hover:bg-white/10 text-white/85"
                  >
                    ↻ Rever
                  </button>
                </div>

                {avisoAcao && (
                  <p className="text-[11px] text-center text-amber-200/90 pt-1">{avisoAcao}</p>
                )}
              </div>
            </div>
          )}

          {/* Dica discreta de navegação no rodapé dos stories intermediários */}
          {!ehUltimo && (
            <div className="pt-2 flex items-center justify-between text-[10px] font-mono text-white/45">
              <span>← toque à esquerda</span>
              <span>{indice + 1} / {slides.length}</span>
              <span>toque à direita →</span>
            </div>
          )}
        </div>
      </div>

      {/* Seta direita (desktop) */}
      <button
        type="button"
        onClick={avancar}
        disabled={ehUltimo}
        aria-label="Próximo slide"
        className="hidden sm:flex w-11 h-11 rounded-full border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 items-center justify-center ml-4 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
      >
        ›
      </button>
    </div>
  )
}
