import { partesDataLocal } from './utils'

/**
 * Mês (0-based) em que começa a nova temporada de leitura/ranking:
 * 2 = março. Entre janeiro e fevereiro, o passaporte continua mostrando
 * a Retrospectiva e o ranking do ano letivo anterior.
 */
export const MES_INICIO_TEMPORADA = 2

export function anoLetivoAtual(d: Date = new Date()): number {
  return partesDataLocal(d).ano
}

export function anoRetrospectiva(d: Date = new Date()): number {
  const { ano, mes } = partesDataLocal(d)
  return mes < MES_INICIO_TEMPORADA ? ano - 1 : ano
}
