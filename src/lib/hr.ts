import type { ContractStatus } from '@/api'

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger'

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = {
  UPCOMING: 'A iniciar',
  ACTIVE: 'Vigente',
  EXPIRING: 'Vencendo',
  EXPIRED: 'Vencido',
  TERMINATED: 'Encerrado',
}

export const CONTRACT_STATUS_TONE: Record<ContractStatus, Tone> = {
  UPCOMING: 'brand',
  ACTIVE: 'success',
  EXPIRING: 'warning',
  EXPIRED: 'danger',
  TERMINATED: 'neutral',
}

/** Ordem da lista: o que pede ação primeiro */
export const CONTRACT_STATUS_ORDER: ContractStatus[] = ['EXPIRED', 'EXPIRING', 'ACTIVE', 'UPCOMING', 'TERMINATED']

/** Lei 11.788/2008, art. 11: o estágio na mesma parte concedente não passa de 2 anos (exceto pessoa com deficiência). */
export const MAX_INTERNSHIP_YEARS = 2

/** "52998224725" -> "529.982.247-25" */
export function formatCpf(cpf: string | null | undefined): string {
  if (!cpf) return '—'
  const d = cpf.replace(/\D/g, '')
  if (d.length !== 11) return cpf
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

/** Dígitos verificadores do CPF (rejeita sequências de um dígito só). */
export function isValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, '')
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  for (const len of [9, 10]) {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i)
    if (((sum * 10) % 11) % 10 !== Number(cpf[len])) return false
  }
  return true
}

/** Texto curto do prazo: "faltam 12 dias", "vence hoje", "venceu há 3 dias". */
export function remainingLabel(days: number | null, status: ContractStatus): string {
  if (status === 'TERMINATED' || days == null) return 'Contrato encerrado'
  if (days === 0) return 'Vence hoje'
  if (days < 0) {
    const n = -days
    return `Venceu há ${n} dia${n > 1 ? 's' : ''}`
  }
  return `Falta${days > 1 ? 'm' : ''} ${days} dia${days > 1 ? 's' : ''}`
}

const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Dias corridos entre duas datas "AAAA-MM-DD" */
export function daysBetween(start: string, end: string): number {
  return Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000)
}

/** A vigência passa do limite legal de 2 anos? */
export function exceedsLegalLimit(start: string, end: string): boolean {
  if (!start || !end) return false
  const limit = toDate(start)
  limit.setFullYear(limit.getFullYear() + MAX_INTERNSHIP_YEARS)
  return toDate(end) >= limit
}

/** Duração legível: "1 ano e 6 meses", "8 meses", "20 dias". */
export function formatDuration(start: string, end: string): string {
  const a = toDate(start)
  const b = toDate(end)
  b.setDate(b.getDate() + 1) // vigência inclui o último dia
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
  if (b.getDate() < a.getDate()) months -= 1
  if (months < 1) {
    const days = daysBetween(start, end) + 1
    return `${days} dia${days > 1 ? 's' : ''}`
  }
  const y = Math.floor(months / 12)
  const m = months % 12
  const parts = [y ? `${y} ano${y > 1 ? 's' : ''}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean)
  return parts.join(' e ')
}

/** Quanto da vigência já passou (0–100), para a barra de progresso. */
export function contractProgress(start: string, end: string, today = new Date()): number {
  const total = daysBetween(start, end)
  if (total <= 0) return 100
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const done = Math.round((t.getTime() - toDate(start).getTime()) / 86_400_000)
  return Math.min(100, Math.max(0, (done / total) * 100))
}
