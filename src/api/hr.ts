import { http } from './http'
import type { ISODate, ISODateTime, UUID } from './types'

/**
 * Módulo de recursos humanos: estagiários e a vigência dos contratos.
 * A situação do contrato é calculada pelo backend a partir das datas.
 */

export type ContractStatus = 'UPCOMING' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'TERMINATED'

export interface Intern {
  id: UUID
  name: string
  /** Só dígitos */
  cpf: string
  birthDate: ISODate | null
  email: string | null
  phone: string | null
  institution: string
  course: string
  coursePeriod: string | null
  integrationAgency: string | null
  department: string | null
  supervisorName: string | null
  weeklyHours: number | null
  /** Bolsa mensal */
  stipend: number | null
  contractStart: ISODate
  contractEnd: ISODate
  /** Desligamento antes do fim da vigência */
  terminatedOn: ISODate | null
  terminationReason: string | null
  contractStatus: ContractStatus
  contractStatusLabel: string
  /** Dias até o fim da vigência (negativo = vencido; null quando encerrado) */
  daysRemaining: number | null
  notes: string | null
  createdBy: UUID | null
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface InternRequest {
  name: string
  cpf: string
  birthDate?: ISODate | null
  email?: string
  phone?: string
  institution: string
  course: string
  coursePeriod?: string
  integrationAgency?: string
  department?: string
  supervisorName?: string
  weeklyHours?: number | null
  stipend?: number | null
  contractStart: ISODate
  contractEnd: ISODate
  terminatedOn?: ISODate | null
  terminationReason?: string
  notes?: string
}

export const hrApi = {
  interns: {
    list: () => http.get<Intern[]>('/hr/interns').then((r) => r.data),
    get: (id: UUID) => http.get<Intern>(`/hr/interns/${id}`).then((r) => r.data),
    create: (body: InternRequest) => http.post<Intern>('/hr/interns', body).then((r) => r.data),
    update: (id: UUID, body: InternRequest) => http.put<Intern>(`/hr/interns/${id}`, body).then((r) => r.data),
    remove: (id: UUID) => http.delete<void>(`/hr/interns/${id}`).then(() => undefined),
  },
}
