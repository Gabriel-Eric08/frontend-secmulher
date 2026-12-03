import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { CalendarClock, CalendarX2, GraduationCap, Hourglass, Plus, UserCheck } from 'lucide-react'
import type { ContractStatus, Intern } from '@/api'
import { useAuth } from '@/auth/AuthContext'
import { useInterns } from '@/queries/hr'
import { CONTRACT_STATUS_ORDER } from '@/lib/hr'
import { normalize } from '@/lib/format'
import { Avatar, PageHeader, StatCard, Tabs } from '@/components/ui/Layout'
import { Button } from '@/components/ui/Button'
import { SearchInput } from '@/components/ui/Form'
import { Alert, EmptyState, ErrorState, ForbiddenState } from '@/components/ui/States'
import { LoadingBlock } from '@/components/ui/Spinner'
import { ContractBadge, ContractTimeline } from '@/components/hr/HrUi'
import { InternFormModal } from '@/components/hr/InternFormModal'

type Filter = 'current' | 'EXPIRING' | 'EXPIRED' | 'UPCOMING' | 'TERMINATED' | 'all'

/** "Em andamento" = tudo que ainda não foi encerrado */
const matches = (i: Intern, f: Filter) =>
  f === 'all' ? true : f === 'current' ? i.contractStatus !== 'TERMINATED' : i.contractStatus === f

const rank = (s: ContractStatus) => CONTRACT_STATUS_ORDER.indexOf(s)

export function EstagiariosPage() {
  const { hrAccess: access } = useAuth()
  const navigate = useNavigate()
  const interns = useInterns(access.canRead)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('current')
  const [creating, setCreating] = useState(false)

  const all = useMemo(() => interns.data ?? [], [interns.data])
  const count = (s: ContractStatus) => all.filter((i) => i.contractStatus === s).length

  const list = useMemo(() => {
    let l = all.filter((i) => matches(i, filter))
    if (q.trim()) {
      const n = normalize(q.trim())
      l = l.filter((i) =>
        normalize(`${i.name} ${i.cpf} ${i.course} ${i.institution} ${i.department ?? ''} ${i.supervisorName ?? ''}`).includes(n),
      )
    }
    // o que pede ação primeiro; dentro da mesma situação, quem vence antes
    return [...l].sort(
      (a, b) => rank(a.contractStatus) - rank(b.contractStatus) || a.contractEnd.localeCompare(b.contractEnd) || a.name.localeCompare(b.name, 'pt-BR'),
    )
  }, [all, filter, q])

  if (!access.canRead) return <ForbiddenState message="Seu perfil não tem acesso ao módulo de recursos humanos." />

  const expired = count('EXPIRED')
  const expiring = count('EXPIRING')

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Recursos humanos' }, { label: 'Estagiários' }]}
        title="Estagiários"
        description="Dados dos estagiários e vigência dos contratos."
        actions={
          access.canCreate && (
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Novo estagiário
            </Button>
          )
        }
      />

      {interns.isSuccess && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Vigentes" value={count('ACTIVE') + expiring} hint="Contratos em andamento" icon={<UserCheck className="size-5" />} />
          <StatCard label="Vencendo" value={expiring} hint="Terminam em até 30 dias" icon={<Hourglass className="size-5" />} />
          <StatCard label="Vencidos" value={expired} hint="Sem prorrogação nem desligamento" icon={<CalendarX2 className="size-5" />} />
          <StatCard label="A iniciar" value={count('UPCOMING')} hint="Começam mais adiante" icon={<CalendarClock className="size-5" />} />
        </div>
      )}

      {(expired > 0 || expiring > 0) && (
        <div className="mb-6">
          <Alert tone={expired ? 'danger' : 'warning'} title="Atenção aos contratos">
            {expired > 0 && `${expired} contrato(s) vencido(s): prorrogue a vigência ou registre o desligamento. `}
            {expiring > 0 && `${expiring} contrato(s) vence(m) nos próximos 30 dias.`}
          </Alert>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <Tabs<Filter>
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: 'current', label: 'Em andamento', count: all.filter((i) => i.contractStatus !== 'TERMINATED').length },
            { value: 'EXPIRING', label: 'Vencendo', count: expiring },
            { value: 'EXPIRED', label: 'Vencidos', count: expired },
            { value: 'UPCOMING', label: 'A iniciar', count: count('UPCOMING') },
            { value: 'TERMINATED', label: 'Encerrados', count: count('TERMINATED') },
            { value: 'all', label: 'Todos', count: all.length },
          ]}
        />
        <SearchInput
          className="lg:w-80"
          placeholder="Buscar por nome, CPF, curso, setor…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="card">
        {interns.isPending ? (
          <LoadingBlock />
        ) : interns.isError ? (
          <ErrorState error={interns.error} onRetry={() => interns.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="size-5" />}
            title={all.length === 0 ? 'Nenhum estagiário cadastrado' : 'Nenhum estagiário encontrado'}
            description={all.length > 0 ? 'Mude o filtro ou a busca.' : undefined}
            action={
              all.length === 0 &&
              access.canCreate && (
                <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                  Novo estagiário
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Estagiário</th>
                  <th>Setor / supervisor</th>
                  <th className="w-64">Vigência</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                {list.map((i) => (
                  <tr
                    key={i.id}
                    className={clsx('cursor-pointer', i.contractStatus === 'TERMINATED' && 'opacity-70')}
                    onClick={() => navigate(`/rh/estagiarios/${i.id}`)}
                  >
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={i.name} size="sm" />
                        <div className="min-w-0">
                          <Link to={`/rh/estagiarios/${i.id}`} className="font-medium text-ink-900 hover:text-brand-700">
                            {i.name}
                          </Link>
                          <p className="truncate text-xs text-ink-500">
                            {i.course} · {i.institution}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="text-sm text-ink-800">{i.department ?? '—'}</p>
                      {i.supervisorName && <p className="text-xs text-ink-500">{i.supervisorName}</p>}
                    </td>
                    <td>
                      <ContractTimeline intern={i} compact />
                    </td>
                    <td>
                      <ContractBadge status={i.contractStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <InternFormModal open={creating} onClose={() => setCreating(false)} />
    </>
  )
}
