import clsx from 'clsx'
import type { ContractStatus, Intern } from '@/api'
import { CONTRACT_STATUS_LABEL, CONTRACT_STATUS_TONE, contractProgress, remainingLabel } from '@/lib/hr'
import { formatDate } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'

export function ContractBadge({ status }: { status: ContractStatus }) {
  return <Badge tone={CONTRACT_STATUS_TONE[status]}>{CONTRACT_STATUS_LABEL[status]}</Badge>
}

const BAR: Record<ContractStatus, string> = {
  UPCOMING: 'bg-brand-400',
  ACTIVE: 'bg-emerald-500',
  EXPIRING: 'bg-amber-500',
  EXPIRED: 'bg-red-500',
  TERMINATED: 'bg-ink-300',
}

const REMAINING_TEXT: Record<ContractStatus, string> = {
  UPCOMING: 'text-ink-500',
  ACTIVE: 'text-ink-500',
  EXPIRING: 'text-amber-700 font-medium',
  EXPIRED: 'text-red-600 font-medium',
  TERMINATED: 'text-ink-400',
}

/** Vigência: datas, barra do tempo decorrido e quanto falta. */
export function ContractTimeline({ intern, compact }: { intern: Intern; compact?: boolean }) {
  const pct = intern.contractStatus === 'TERMINATED' ? 100 : contractProgress(intern.contractStart, intern.contractEnd)
  return (
    <div>
      <div className={clsx('flex items-center justify-between gap-2 tabular-nums text-ink-500', compact ? 'text-[11px]' : 'text-xs')}>
        <span>{formatDate(intern.contractStart)}</span>
        <span>{formatDate(intern.contractEnd)}</span>
      </div>
      <div
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Tempo decorrido da vigência"
      >
        <div className={clsx('h-full rounded-full transition-all', BAR[intern.contractStatus])} style={{ width: `${pct}%` }} />
      </div>
      <p className={clsx('mt-1', compact ? 'text-[11px]' : 'text-xs', REMAINING_TEXT[intern.contractStatus])}>
        {intern.contractStatus === 'UPCOMING'
          ? `Começa em ${formatDate(intern.contractStart)}`
          : intern.contractStatus === 'TERMINATED' && intern.terminatedOn
            ? `Desligado em ${formatDate(intern.terminatedOn)}`
            : remainingLabel(intern.daysRemaining, intern.contractStatus)}
      </p>
    </div>
  )
}
