import type { Carimbo, Selo } from './selos'
import { partesDataLocal } from './utils'

export type LivroRetro = {
  titulo: string
  autor: string | null
  data: string
  imagem_url: string | null
  genero: string | null
}

export type MesRitmo = {
  mesIndex: number // 0..11
  sigla: string
  nome: string
  total: number
}

export type PerfilId =
  | 'proximo-capitulo'
  | 'alma-de-biblioteca'
  | 'chama-constante'
  | 'viajante-sem-fronteiras'
  | 'maratonista-paginas'
  | 'leitor-fiel'
  | 'colecionador-historias'
  | 'desbravador-paginas'

export type PerfilLeitor = {
  id: PerfilId
  emoji: string
  titulo: string
  frase: string
}

export type DadosRetrospectiva = {
  ano: number
  aluno: {
    matricula: number
    nome: string
    primeiroNome: string
    nomeCurto: string
    turma: string
  }
  totalLidosAno: number
  emLeituraAgora: number
  primeiroLivro: LivroRetro | null
  ultimoLivro: LivroRetro | null
  destaquesLivros: LivroRetro[]
  porMes: MesRitmo[]
  melhorMes: MesRitmo | null
  mesesAtivos: number
  mesesConsecutivos: number
  mediaDiasPorLivro: number | null
  leituraMaisRapida: { titulo: string; dias: number } | null
  topGeneros: { nome: string; total: number; pct: number }[]
  generoFavorito: { nome: string; total: number; pct: number } | null
  generosDistintos: number
  autorFavorito: { nome: string; total: number } | null
  autoresDistintos: number
  ranking: {
    turma: number | null
    turmaTotal: number
    geral: number | null
    geralTotal: number
    totalAluno: number
    topPercentual: number | null
  } | null
  selosConquistados: Selo[]
  perfilLeitor: PerfilLeitor
}

const MESES_SIGLA = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MESES_NOME = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const PREPOSICOES = new Set([
  'a', 'o', 'as', 'os', 'e', 'da', 'de', 'do', 'das', 'dos',
  'em', 'na', 'no', 'nas', 'nos', 'para', 'por', 'com', 'um', 'uma',
])

/**
 * Formata títulos/autores/gêneros salvos integralmente em minúsculas no banco,
 * preservando preposições e sem alterar registros já capitalizados ou siglas.
 */
export function formatarTitulo(raw: string): string {
  const limpo = raw.trim()
  if (!limpo) return ''
  if (limpo !== limpo.toLowerCase()) return limpo

  return limpo
    .split(/\s+/)
    .map((palavra, idx) => {
      if (idx > 0 && PREPOSICOES.has(palavra)) return palavra
      return palavra.charAt(0).toUpperCase() + palavra.slice(1)
    })
    .join(' ')
}

function diasEntre(inicioISO: string, fimISO: string): number | null {
  const [ya, ma, da] = inicioISO.split('T')[0].split('-').map(Number)
  const [yb, mb, db] = fimISO.split('T')[0].split('-').map(Number)
  if (!ya || !ma || !da || !yb || !mb || !db) return null
  const t1 = Date.UTC(ya, ma - 1, da)
  const t2 = Date.UTC(yb, mb - 1, db)
  const diff = Math.round((t2 - t1) / 86400000)
  return diff >= 0 ? Math.max(1, diff) : null
}

function contarConsecutivosNoAno(porMes: MesRitmo[]): number {
  let melhor = 0
  let atual = 0
  for (const m of porMes) {
    if (m.total > 0) {
      atual++
      if (atual > melhor) melhor = atual
    } else {
      atual = 0
    }
  }
  return melhor
}

function definirPerfilLeitor(params: {
  totalLidosAno: number
  mesesConsecutivos: number
  generosDistintos: number
  melhorMes: MesRitmo | null
  autorFavorito: { nome: string; total: number } | null
  emLeituraAgora: number
}): PerfilLeitor {
  const {
    totalLidosAno,
    mesesConsecutivos,
    generosDistintos,
    melhorMes,
    autorFavorito,
    emLeituraAgora,
  } = params

  if (totalLidosAno === 0) {
    return {
      id: 'proximo-capitulo',
      emoji: '✨',
      titulo: 'Próximo Capítulo',
      frase:
        emLeituraAgora > 0
          ? 'Sua próxima história já está com você — basta carimbar na devolução para começar a coleção.'
          : 'A estante inteira da biblioteca espera por você para inaugurar seus carimbos deste ano.',
    }
  }
  if (totalLidosAno >= 20) {
    return {
      id: 'alma-de-biblioteca',
      emoji: '🏛️',
      titulo: 'Alma de Biblioteca',
      frase: 'Você transformou a leitura em casa própria — ritmo, fôlego e presença marcante durante o ano inteiro.',
    }
  }
  if (mesesConsecutivos >= 5) {
    return {
      id: 'chama-constante',
      emoji: '🔥',
      titulo: 'Chama Constante',
      frase: `Foram ${mesesConsecutivos} meses seguidos sem deixar o hábito esfriar. Consistência que inspira.`,
    }
  }
  if (generosDistintos >= 6) {
    return {
      id: 'viajante-sem-fronteiras',
      emoji: '🌍',
      titulo: 'Viajante Sem Fronteiras',
      frase: `Você transitou por ${generosDistintos} gêneros diferentes sem medo de descobrir novos mundos.`,
    }
  }
  if (melhorMes && melhorMes.total >= 3) {
    return {
      id: 'maratonista-paginas',
      emoji: '⚡',
      titulo: 'Maratonista de Páginas',
      frase: `Em ${melhorMes.nome}, você engatou uma maratona de ${melhorMes.total} livros e não olhou para trás.`,
    }
  }
  if (autorFavorito && autorFavorito.total >= 2) {
    return {
      id: 'leitor-fiel',
      emoji: '🖋️',
      titulo: 'Leitor Fiel',
      frase: `Quando uma voz conquista você, vale repetir a dose — ${autorFavorito.nome} que o diga.`,
    }
  }
  if (totalLidosAno >= 5) {
    return {
      id: 'colecionador-historias',
      emoji: '📚',
      titulo: 'Colecionador de Histórias',
      frase: 'Cada devolução virou memória — uma estante pessoal construída capítulo por capítulo.',
    }
  }
  return {
    id: 'desbravador-paginas',
    emoji: '🌱',
    titulo: 'Desbravador de Páginas',
    frase: 'Cada livro aberto neste ano plantou uma ideia nova e abriu caminho para o próximo.',
  }
}

export function calcularRetrospectiva(params: {
  aluno: { matricula: number; nome: string; turma: string; foto_url: string | null }
  carimbos: Carimbo[]
  selos: Selo[]
  ranking: {
    turma: number | null
    turmaTotal: number
    geral: number | null
    geralTotal: number
    totalAluno: number
  } | null
  ano?: number
}): DadosRetrospectiva {
  const ano = params.ano ?? partesDataLocal().ano
  const prefixoAno = `${ano}-`

  const emLeituraAgora = params.carimbos.filter(
    c => c.status === 'EMPRESTADO' || c.status === 'RENOVADO',
  ).length

  const devolvidosAno = params.carimbos
    .filter(c => {
      if (c.status !== 'DEVOLVIDO') return false
      const data = c.data_devolucao_real ?? c.data_saida
      return data.startsWith(prefixoAno)
    })
    .map(c => ({
      ...c,
      dataEfetiva: c.data_devolucao_real ?? c.data_saida,
    }))
    .sort((a, b) => (a.dataEfetiva < b.dataEfetiva ? -1 : a.dataEfetiva > b.dataEfetiva ? 1 : 0))

  const totalLidosAno = devolvidosAno.length

  const toLivroRetro = (c: (typeof devolvidosAno)[number]): LivroRetro => ({
    titulo: formatarTitulo(c.titulo) || '(Sem título)',
    autor: c.autor ? formatarTitulo(c.autor) : null,
    data: c.dataEfetiva,
    imagem_url: c.imagem_url,
    genero: c.genero ? formatarTitulo(c.genero) : null,
  })

  const primeiroLivro = devolvidosAno.length > 0 ? toLivroRetro(devolvidosAno[0]) : null
  const ultimoLivro =
    devolvidosAno.length >= 2 ? toLivroRetro(devolvidosAno[devolvidosAno.length - 1]) : null

  // Destaques únicos priorizando livros com capa
  const vistosTitulo = new Set<string>()
  const unicos = devolvidosAno
    .map(toLivroRetro)
    .filter(l => {
      const k = l.titulo.toLowerCase()
      if (vistosTitulo.has(k)) return false
      vistosTitulo.add(k)
      return true
    })
  const comCapa = unicos.filter(l => !!l.imagem_url)
  const semCapa = unicos.filter(l => !l.imagem_url)
  const destaquesLivros = [...comCapa, ...semCapa].slice(0, 6)

  // Ritmo mensal (Jan..Dez)
  const porMes: MesRitmo[] = MESES_SIGLA.map((sigla, i) => ({
    mesIndex: i,
    sigla,
    nome: MESES_NOME[i],
    total: 0,
  }))

  for (const c of devolvidosAno) {
    const mesNum = Number(c.dataEfetiva.slice(5, 7))
    if (mesNum >= 1 && mesNum <= 12) {
      porMes[mesNum - 1].total += 1
    }
  }

  const mesesAtivos = porMes.filter(m => m.total > 0).length
  const melhorMesCandidato = [...porMes].sort((a, b) => b.total - a.total)[0]
  const melhorMes = melhorMesCandidato && melhorMesCandidato.total > 0 ? melhorMesCandidato : null
  const mesesConsecutivos = contarConsecutivosNoAno(porMes)

  // Velocidade de leitura
  const duracoesValidas: number[] = []
  let leituraMaisRapida: { titulo: string; dias: number } | null = null

  for (const c of devolvidosAno) {
    if (!c.data_devolucao_real) continue
    const dias = diasEntre(c.data_saida, c.data_devolucao_real)
    if (dias === null) continue
    if (dias <= 120) duracoesValidas.push(dias)
    if (dias >= 1 && dias <= 60) {
      if (!leituraMaisRapida || dias < leituraMaisRapida.dias) {
        leituraMaisRapida = { titulo: formatarTitulo(c.titulo) || '(Sem título)', dias }
      }
    }
  }

  const mediaDiasPorLivro =
    duracoesValidas.length > 0
      ? Math.max(1, Math.round(duracoesValidas.reduce((acc, n) => acc + n, 0) / duracoesValidas.length))
      : null

  // Gêneros e autores
  const generosCont = new Map<string, { nome: string; total: number }>()
  const autoresCont = new Map<string, { nome: string; total: number }>()

  for (const c of devolvidosAno) {
    if (c.genero && c.genero.trim()) {
      const chave = c.genero.trim().toLowerCase()
      const entry = generosCont.get(chave) ?? { nome: formatarTitulo(c.genero), total: 0 }
      entry.total += 1
      generosCont.set(chave, entry)
    }
    if (c.autor && c.autor.trim()) {
      const chave = c.autor.trim().toLowerCase()
      const entry = autoresCont.get(chave) ?? { nome: formatarTitulo(c.autor), total: 0 }
      entry.total += 1
      autoresCont.set(chave, entry)
    }
  }

  const topGeneros = Array.from(generosCont.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 4)
    .map(g => ({
      nome: g.nome,
      total: g.total,
      pct: totalLidosAno > 0 ? Math.round((g.total / totalLidosAno) * 100) : 0,
    }))

  const generoFavorito = topGeneros[0] ?? null
  const autorFavorito = Array.from(autoresCont.values()).sort((a, b) => b.total - a.total)[0] ?? null

  const rankingComPct = params.ranking
    ? {
        ...params.ranking,
        topPercentual:
          params.ranking.geral && params.ranking.geralTotal > 0
            ? Math.max(1, Math.ceil((params.ranking.geral / params.ranking.geralTotal) * 100))
            : null,
      }
    : null

  const selosConquistados = params.selos.filter(s => s.conquistado)

  const perfilLeitor = definirPerfilLeitor({
    totalLidosAno,
    mesesConsecutivos,
    generosDistintos: generosCont.size,
    melhorMes,
    autorFavorito,
    emLeituraAgora,
  })

  const nomeFormatado = formatarTitulo(params.aluno.nome)
  const partesNome = nomeFormatado.split(/\s+/).filter(Boolean)
  const capPalavra = (p: string) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()
  const primeiroNome = capPalavra(partesNome[0] || nomeFormatado)
  const partesSignificativas = partesNome.filter(p => !PREPOSICOES.has(p.toLowerCase()))
  const baseCurta = partesSignificativas.length > 0 ? partesSignificativas : partesNome
  const nomeCurto =
    baseCurta.length >= 2
      ? `${capPalavra(baseCurta[0])} ${capPalavra(baseCurta[baseCurta.length - 1])}`
      : primeiroNome

  return {
    ano,
    aluno: {
      matricula: params.aluno.matricula,
      nome: nomeFormatado,
      primeiroNome,
      nomeCurto,
      turma: params.aluno.turma,
    },
    totalLidosAno,
    emLeituraAgora,
    primeiroLivro,
    ultimoLivro,
    destaquesLivros,
    porMes,
    melhorMes,
    mesesAtivos,
    mesesConsecutivos,
    mediaDiasPorLivro,
    leituraMaisRapida,
    topGeneros,
    generoFavorito,
    generosDistintos: generosCont.size,
    autorFavorito,
    autoresDistintos: autoresCont.size,
    ranking: rankingComPct,
    selosConquistados,
    perfilLeitor,
  }
}
