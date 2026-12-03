import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { useDeleteIntern, useIntern } from '@/queries/hr'
import { exceedsLegalLimit, formatCpf, formatDuration } from '@/lib/hr'
import { formatMoney } from '@/lib/finance'
import { ageFrom, formatDate } from '@/lib/format'
import { Avatar, Card, DescriptionList, PageHeader } from '@/components/ui/Layout'
import { IconButton } from '@/components/ui/Button'
import { Alert, ErrorState, ForbiddenState } from '@/components/ui/States'
import { PageSkeleton } from '@/components/ui/Spinner'
import { useConfirm } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { ContractBadge, ContractTimeline } from '@/components/hr/HrUi'
import { InternFormModal } from '@/components/hr/InternFormModal'

export function EstagiarioDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { hrAccess: access } = useAuth()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const intern = useIntern(id)
  const del = useDeleteIntern()
  const [editing, setEditing] = useState(false)

  if (!access.canRead) return <ForbiddenState message="Seu perfil não tem acesso ao módulo de recursos humanos." />
  if (intern.isPending) return <PageSkeleton />
  if (intern.isError) return <ErrorState error={intern.error} onRetry={() => intern.refetch()} />
  const i = intern.data
  const age = ageFrom(i.birthDate)

  const onDelete = async () => {
    const ok = await confirm({
      title: 'Excluir estagiário',
      message: (
        <>
          O cadastro de <strong>{i.name}</strong> será excluído. Para manter o histórico, prefira registrar o desligamento.
        </>
      ),
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (!ok) return
    try {
      await del.mutateAsync(i.id)
      toast.success('Estagiário excluído.')
      navigate('/rh/estagiarios')
    } catch (err) {
      toast.error(err)
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: 'Recursos humanos' },
          { label: 'Estagiários', to: '/rh/estagiarios' },
          { label: i.name },
        ]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Avatar name={i.name} size="md" />
            {i.name}
            <ContractBadge status={i.contractStatus} />
          </span>
        }
        description={`${i.course} · ${i.institution}`}
        actions={
          <>
            {access.canUpdate && (
              <IconButton label="Editar estagiário" variant="secondary" className="size-10" onClick={() => setEditing(true)}>
                <Pencil className="size-4" />
              </IconButton>
            )}
            {access.canDelete && (
              <IconButton label="Excluir estagiário" variant="secondary" className="size-10 hover:text-red-600" onClick={onDelete}>
                <Trash2 className="size-4" />
              </IconButton>
            )}
          </>
        }
      />

      {i.contractStatus === 'EXPIRED' && (
        <div className="mb-6">
          <Alert tone="danger" title="Contrato vencido">
            A vigência terminou em {formatDate(i.contractEnd)}. Prorrogue a data de fim ou registre o desligamento.
          </Alert>
        </div>
      )}
      {i.contractStatus === 'EXPIRING' && (
        <div className="mb-6">
          <Alert tone="warning" title="Contrato perto do fim">
            A vigência termina em {formatDate(i.contractEnd)}. Decida se o contrato será prorrogado.
          </Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card title="Estágio">
            <DescriptionList
              items={[
                { label: 'Setor de lotação', value: i.department ?? '—' },
                { label: 'Supervisor(a)', value: i.supervisorName ?? '—' },
                { label: 'Carga horária', value: i.weeklyHours != null ? `${i.weeklyHours} h por semana` : '—' },
                { label: 'Bolsa mensal', value: i.stipend != null ? formatMoney(i.stipend) : '—' },
                { label: 'Agente de integração', value: i.integrationAgency ?? '—' },
              ]}
            />
          </Card>

          <Card title="Dados pessoais e formação">
            <DescriptionList
              items={[
                { label: 'CPF', value: <span className="font-mono tracking-wide">{formatCpf(i.cpf)}</span> },
                {
                  label: 'Nascimento',
                  value: i.birthDate ? `${formatDate(i.birthDate)}${age != null ? ` (${age} anos)` : ''}` : '—',
                },
                { label: 'Telefone', value: i.phone ?? '—' },
                {
                  label: 'E-mail',
                  value: i.email ? (
                    <a href={`mailto:${i.email}`} className="text-brand-700 hover:underline">
                      {i.email}
                    </a>
                  ) : (
                    '—'
                  ),
                },
                { label: 'Instituição de ensino', value: i.institution },
                { label: 'Curso', value: i.coursePeriod ? `${i.course} · ${i.coursePeriod}` : i.course },
              ]}
            />
            {i.notes && (
              <div className="mt-4 border-t border-ink-100 pt-4">
                <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">Observações</p>
                <p className="mt-1 text-sm whitespace-pre-line text-ink-800">{i.notes}</p>
              </div>
            )}
          </Card>
        </div>

        <Card title="Vigência do contrato">
          <ContractTimeline intern={i} />
          <dl className="mt-5 space-y-3 border-t border-ink-100 pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Início</dt>
              <dd className="text-ink-900 tabular-nums">{formatDate(i.contractStart)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Fim</dt>
              <dd className="text-ink-900 tabular-nums">{formatDate(i.contractEnd)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-500">Duração</dt>
              <dd className="text-ink-900">{formatDuration(i.contractStart, i.contractEnd)}</dd>
            </div>
            {i.terminatedOn && (
              <>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink-500">Desligamento</dt>
                  <dd className="text-ink-900 tabular-nums">{formatDate(i.terminatedOn)}</dd>
                </div>
                {i.terminationReason && (
                  <div>
                    <dt className="text-ink-500">Motivo</dt>
                    <dd className="mt-0.5 text-ink-900">{i.terminationReason}</dd>
                  </div>
                )}
              </>
            )}
          </dl>
          {exceedsLegalLimit(i.contractStart, i.contractEnd) && (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Vigência acima do limite de 2 anos da Lei 11.788/2008 (permitido só para pessoa com deficiência).
            </p>
          )}
        </Card>
      </div>

      <InternFormModal open={editing} onClose={() => setEditing(false)} intern={i} />
    </>
  )
}
