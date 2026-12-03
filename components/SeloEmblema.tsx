'use client'

type Variante = 'claro' | 'escuro'

type PaletaEmblema = {
  fundo: string
  anel: string
  traco: string
}

const PALETA_POR_GRUPO: Record<string, PaletaEmblema> = {
  volume: {
    fundo: 'rgba(16, 185, 129, 0.12)',
    anel: 'rgba(16, 185, 129, 0.45)',
    traco: '#059669',
  },
  tipos: {
    fundo: 'rgba(139, 92, 246, 0.12)',
    anel: 'rgba(139, 92, 246, 0.45)',
    traco: '#7c3aed',
  },
  generos: {
    fundo: 'rgba(14, 165, 233, 0.12)',
    anel: 'rgba(14, 165, 233, 0.45)',
    traco: '#0284c7',
  },
  constancia: {
    fundo: 'rgba(217, 119, 6, 0.13)',
    anel: 'rgba(217, 119, 6, 0.48)',
    traco: '#b45309',
  },
  especial: {
    fundo: 'rgba(180, 138, 42, 0.15)',
    anel: 'rgba(180, 138, 42, 0.55)',
    traco: '#9a7116',
  },
}

const PALETA_BLOQUEADO: PaletaEmblema = {
  fundo: 'rgba(148, 163, 184, 0.10)',
  anel: 'rgba(148, 163, 184, 0.35)',
  traco: '#94a3b8',
}

const PALETA_ESCURO: PaletaEmblema = {
  fundo: 'rgba(231, 200, 115, 0.14)',
  anel: 'rgba(231, 200, 115, 0.52)',
  traco: '#e7c873',
}

function resolverPaleta(id: string, conquistado: boolean, variante: Variante): PaletaEmblema {
  if (variante === 'escuro') return PALETA_ESCURO
  if (!conquistado) return PALETA_BLOQUEADO
  const grupo = id.split('-')[0]
  return PALETA_POR_GRUPO[grupo] ?? PALETA_POR_GRUPO.especial
}

function DesenhoIcone({ id }: { id: string }) {
  const idBase = id.startsWith('especial-leitor-do-ano') ? 'especial-leitor-do-ano' : id
  switch (idBase) {
    // ── Volume / Desbravador (broto / folha nascendo) ─────────────────────
    case 'volume-1':
    case 'desbravador-paginas':
      return (
        <>
          <path d="M32 45V29" />
          <path d="M32 33c0-8 6-13 13-13 0 7-5 13-13 13Z" />
          <path d="M32 37c0-6-5-11-11-11 0 6 4 11 11 11Z" />
          <path d="M24 45h16" />
        </>
      )

    // ── Livro aberto ───────────────────────────────────────────────────────
    case 'volume-5':
      return (
        <>
          <path d="M18 24c4.5 0 9.5 1.4 14 4.2 4.5-2.8 9.5-4.2 14-4.2v18c-4.5 0-9.5 1.2-14 3.8-4.5-2.6-9.5-3.8-14-3.8V24Z" />
          <path d="M32 28.2V45.8" />
          <path d="M22 31h5" />
          <path d="M22 36h5" />
          <path d="M37 31h5" />
          <path d="M37 36h5" />
        </>
      )

    // ── Pilha de 3 livros ──────────────────────────────────────────────────
    case 'volume-10':
    case 'colecionador-historias':
      return (
        <>
          <rect x="20" y="20" width="24" height="6.5" rx="2" />
          <rect x="18" y="28.5" width="26" height="6.5" rx="2" />
          <rect x="21" y="37" width="23" height="6.5" rx="2" />
          <path d="M25 20v6.5" />
          <path d="M39 28.5V35" />
          <path d="M26 37v6.5" />
        </>
      )

    // ── Capelo acadêmico ───────────────────────────────────────────────────
    case 'volume-25':
      return (
        <>
          <path d="M16 28.5 32 21l16 7.5-16 7.5-16-7.5Z" />
          <path d="M22 32v8c0 2.8 4.5 5 10 5s10-2.2 10-5v-8" />
          <path d="M46 29.5v10" />
          <circle cx="46" cy="41.5" r="1.5" fill="currentColor" stroke="none" />
        </>
      )

    // ── Taça / Troféu ──────────────────────────────────────────────────────
    case 'volume-50':
      return (
        <>
          <path d="M24 21h16v9c0 4.8-3.6 8.5-8 8.5s-8-3.7-8-8.5v-9Z" />
          <path d="M24 23h-4.5c0 4.5 1.8 7 4.5 7.5" />
          <path d="M40 23h4.5c0 4.5-1.8 7-4.5 7.5" />
          <path d="M32 38.5V44" />
          <path d="M25 44h14" />
        </>
      )

    // ── Estrela radiante ───────────────────────────────────────────────────
    case 'volume-100':
      return (
        <>
          <path d="M32 18l3.6 9.2L45 27.6l-7.2 6.2 2.2 9.4-8-5.1-8 5.1 2.2-9.4-7.2-6.2 9.4-.4L32 18Z" />
          <circle cx="32" cy="32" r="2.2" fill="currentColor" stroke="none" />
        </>
      )

    // ── Facetas / Dois losangos sobrepostos ────────────────────────────────
    case 'tipos-3':
      return (
        <>
          <path d="M27 20l9 9-9 9-9-9 9-9Z" />
          <path d="M37 26l9 9-9 9-9-9 9-9Z" />
        </>
      )

    // ── Roseta criativa / Paleta ───────────────────────────────────────────
    case 'tipos-5':
      return (
        <>
          <path d="M32 19a13 13 0 1 0 0 26c2.4 0 3.8-1.3 3.8-3.2 0-1.1-.5-2-1.2-2.7-.7-.7-1.1-1.4-1.1-2.2 0-1.6 1.3-2.9 2.9-2.9h3.4c3.1 0 5.2-2.3 5.2-5.4C45 22.8 39.1 19 32 19Z" />
          <circle cx="25.5" cy="27.5" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="32" cy="24.5" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="38" cy="27.5" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="25.5" cy="34.5" r="1.6" fill="currentColor" stroke="none" />
        </>
      )

    // ── Bússola ────────────────────────────────────────────────────────────
    case 'generos-3':
      return (
        <>
          <circle cx="32" cy="32" r="12.5" />
          <path d="M36.8 27.2 34 34l-6.8 2.8L30 30l6.8-2.8Z" />
          <circle cx="32" cy="32" r="1.3" fill="currentColor" stroke="none" />
        </>
      )

    // ── Mapa dobrado ───────────────────────────────────────────────────────
    case 'generos-5':
      return (
        <>
          <path d="M18 24l9-3.5 10 3.5 9-3.5v19l-9 3.5-10-3.5-9 3.5V24Z" />
          <path d="M27 20.5v19" />
          <path d="M37 24v19" />
        </>
      )

    // ── Globo com meridianos ───────────────────────────────────────────────
    case 'generos-10':
    case 'viajante-sem-fronteiras':
      return (
        <>
          <circle cx="32" cy="32" r="12.5" />
          <ellipse cx="32" cy="32" rx="5.5" ry="12.5" />
          <path d="M20.5 27.5h23" />
          <path d="M20.5 36.5h23" />
        </>
      )

    // ── Chama simples ──────────────────────────────────────────────────────
    case 'constancia-3':
      return (
        <path d="M33 19c1.5 5-3 7.5-3 11.5 0 2 1.2 3.3 2.7 3.8-.5-2.3.8-4.4 2.8-5.8 3.2 2.2 5.5 5.6 5.5 9.3a9 9 0 0 1-18 0c0-5.4 3.7-9.6 10-18.8Z" />
      )

    // ── Chama dupla intensa ────────────────────────────────────────────────
    case 'constancia-6':
    case 'chama-constante':
      return (
        <>
          <path d="M32 18c2.2 5-3.2 8.2-3.2 12.2 0 2 1.1 3.3 2.7 3.8-.4-2.2.8-4 2.7-5.3 3.5 2.3 5.8 5.8 5.8 9.8a8 8 0 0 1-16 0c0-5.8 3.6-10.2 8-20.5Z" />
          <path d="M32 45.5a4 4 0 0 0 4-4c0-2-1.4-3.7-3.4-5-1.6 1.2-2.6 2.7-2.6 4.5a4.5 4.5 0 0 0 2 4.5Z" />
        </>
      )

    // ── Coroa real ─────────────────────────────────────────────────────────
    case 'constancia-12':
      return (
        <>
          <path d="M18 41l2.5-15 7 6.5L32 22l4.5 10.5 7-6.5L46 41H18Z" />
          <path d="M20 45h24" />
        </>
      )

    // ── Raio estilizado ────────────────────────────────────────────────────
    case 'especial-maratonista':
    case 'maratonista-paginas':
      return (
        <path d="M34.5 18 22 33.5h9l-2 12.5 13-16h-9l1.5-12Z" />
      )

    // ── Medalha com fita ───────────────────────────────────────────────────
    case 'especial-leitor-do-ano':
      return (
        <>
          <path d="M24 19l4.5 9" />
          <path d="M40 19l-4.5 9" />
          <circle cx="32" cy="36" r="8.5" />
          <path d="M32 31.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4L32 31.5Z" />
        </>
      )

    // ── Fachada de biblioteca clássica (Alma de Biblioteca) ────────────────
    case 'alma-de-biblioteca':
      return (
        <>
          <path d="M18 27 32 19l14 8H18Z" />
          <path d="M23 27v13" />
          <path d="M32 27v13" />
          <path d="M41 27v13" />
          <path d="M17 44h30" />
          <path d="M19 40h26" />
        </>
      )

    // ── Pena de escrita (Leitor Fiel) ──────────────────────────────────────
    case 'leitor-fiel':
      return (
        <>
          <path d="M43 20c-8 1-16 7-19 16l-3 8 8-3c9-3 15-11 16-19l-2-2Z" />
          <path d="M24 36l9-9" />
        </>
      )

    // ── Estrela de 4 pontas + marcador (Próximo Capítulo) ──────────────────
    case 'proximo-capitulo':
    default:
      return (
        <>
          <path d="M32 18l2.8 8.2L43 29l-8.2 2.8L32 40l-2.8-8.2L21 29l8.2-2.8L32 18Z" />
          <path d="M42 38l1.2 3.2L46.5 42l-3.3 1.2L42 46.5l-1.2-3.3L37.5 42l3.3-.8L42 38Z" />
        </>
      )
  }
}

export function SeloEmblema({
  id,
  conquistado = true,
  size = 56,
  variante = 'claro',
  className = '',
}: {
  id: string
  conquistado?: boolean
  size?: number
  variante?: Variante
  className?: string
}) {
  const paleta = resolverPaleta(id, conquistado, variante)

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ color: paleta.traco }}
    >
      {/* Medalhão base */}
      <circle cx="32" cy="32" r="29" fill={paleta.fundo} />
      {/* Anel externo */}
      <circle
        cx="32"
        cy="32"
        r="29"
        stroke={paleta.anel}
        strokeWidth="1.5"
        strokeDasharray={conquistado || variante === 'escuro' ? undefined : '3 3'}
      />
      {/* Anel pontilhado interno estilo carimbo oficial */}
      <circle
        cx="32"
        cy="32"
        r="24.5"
        stroke={paleta.anel}
        strokeWidth="1"
        strokeDasharray="1.5 3"
        opacity={conquistado || variante === 'escuro' ? 0.75 : 0.45}
      />

      {/* Ilustração vetorial central */}
      <g
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={conquistado || variante === 'escuro' ? 1 : 0.72}
      >
        <DesenhoIcone id={id} />
      </g>

      {/* Cadeado vetorial discreto quando bloqueado */}
      {!conquistado && variante === 'claro' && (
        <g transform="translate(41, 41)">
          <circle cx="9" cy="9" r="9" fill="var(--bg-card, #ffffff)" stroke={paleta.anel} strokeWidth="1.2" />
          <rect x="5.3" y="8.4" width="7.4" height="5.4" rx="1.2" stroke={paleta.traco} strokeWidth="1.3" />
          <path d="M7 8.4V6.9a2 2 0 1 1 4 0v1.5" stroke={paleta.traco} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

export function SeloMiniIcone({
  id,
  size = 14,
  className = '',
}: {
  id: string
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <DesenhoIcone id={id} />
      </g>
    </svg>
  )
}
