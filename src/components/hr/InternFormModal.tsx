import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, type Intern } from '@/api'
import { useSaveIntern } from '@/queries/hr'
import { exceedsLegalLimit, formatCpf, formatDuration, isValidCpf } from '@/lib/hr'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Textarea } from '@/components/ui/Form'
import { Alert } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'

type Errors = Record<string, string>

const empty = {
  name: '',
  cpf: '',
  birthDate: '',
  email: '',
  phone: '',
  institution: '',
  course: '',
  coursePeriod: '',
  integrationAgency: '',
  department: '',
  supervisorName: '',
  weeklyHours: '',
  stipend: '',
  contractStart: '',
  contractEnd: '',
  terminated: false,
  terminatedOn: '',
  terminationReason: '',
  notes: '',
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-ink-200 p-4">
      <legend className="px-1.5 text-xs font-semibold tracking-wider text-ink-500 uppercase">{title}</legend>
      <div className="space-y-4">{children}</div>
    </fieldset>
  )
}

/** Cadastro e edição do estagiário, incluindo prorrogação da vigência e desligamento. */
export function InternFormModal({ open, onClose, intern }: { open: boolean; onClose: () => void; intern?: Intern | null }) {
  const toast = useToast()
  const save = useSaveIntern()
  const isEdit = !!intern
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<Errors>({})

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(
      intern
        ? {
            name: intern.name,
            cpf: intern.cpf,
            birthDate: intern.birthDate ?? '',
            email: intern.email ?? '',
            phone: intern.phone ?? '',
            institution: intern.institution,
            course: intern.course,
            coursePeriod: intern.coursePeriod ?? '',
            integrationAgency: intern.integrationAgency ?? '',
            department: intern.department ?? '',
            supervisorName: intern.supervisorName ?? '',
            weeklyHours: intern.weeklyHours?.toString() ?? '',
            stipend: intern.stipend != null ? intern.stipend.toFixed(2).replace('.', ',') : '',
            contractStart: intern.contractStart,
            contractEnd: intern.contractEnd,
            terminated: !!intern.terminatedOn,
            terminatedOn: intern.terminatedOn ?? '',
            terminationReason: intern.terminationReason ?? '',
            notes: intern.notes ?? '',
          }
        : empty,
    )
  }, [open, intern])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const parseMoney = (v: string) => {
    if (!v.trim()) return null
    const n = Number(v.replace(/\./g, '').replace(',', '.'))
    return Number.isFinite(n) ? n : NaN
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Errors = {}
    if (!form.name.trim()) errs.name = 'Informe o nome.'
    if (!isValidCpf(form.cpf)) errs.cpf = 'CPF inválido.'
    if (!form.institution.trim()) errs.institution = 'Informe a instituição de ensino.'
    if (!form.course.trim()) errs.course = 'Informe o curso.'
    if (!form.contractStart) errs.contractStart = 'Informe o início da vigência.'
    if (!form.contractEnd) errs.contractEnd = 'Informe o fim da vigência.'
    else if (form.contractStart && form.contractEnd < form.contractStart) errs.contractEnd = 'O fim não pode ser antes do início.'
    const hours = form.weeklyHours ? Number(form.weeklyHours) : null
    if (hours != null && (!Number.isInteger(hours) || hours < 1 || hours > 40)) errs.weeklyHours = 'Entre 1 e 40 horas.'
    const stipend = parseMoney(form.stipend)
    if (stipend != null && (Number.isNaN(stipend) || stipend < 0)) errs.stipend = 'Valor inválido.'
    if (form.terminated) {
      if (!form.terminatedOn) errs.terminatedOn = 'Informe a data do desligamento.'
      else if (form.contractStart && form.terminatedOn < form.contractStart) errs.terminatedOn = 'Não pode ser antes do início da vigência.'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    try {
      const saved = await save.mutateAsync({
        id: intern?.id,
        body: {
          name: form.name.trim(),
          cpf: form.cpf,
          birthDate: form.birthDate || null,
          email: form.email.trim() || undefined,
          phone: form.phone.trim() || undefined,
          institution: form.institution.trim(),
          course: form.course.trim(),
          coursePeriod: form.coursePeriod.trim() || undefined,
          integrationAgency: form.integrationAgency.trim() || undefined,
          department: form.department.trim() || undefined,
          supervisorName: form.supervisorName.trim() || undefined,
          weeklyHours: hours,
          stipend,
          contractStart: form.contractStart,
          contractEnd: form.contractEnd,
          terminatedOn: form.terminated ? form.terminatedOn : null,
          terminationReason: form.terminated ? form.terminationReason.trim() || undefined : undefined,
          notes: form.notes.trim() || undefined,
        },
      })
      toast.success(isEdit ? 'Estagiário atualizado.' : `${saved.name} cadastrado(a).`)
      onClose()
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors)
      else toast.error(err)
    }
  }

  const validPeriod = form.contractStart && form.contractEnd && form.contractEnd >= form.contractStart
  const overLimit = validPeriod && exceedsLegalLimit(form.contractStart, form.contractEnd)

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Editar estagiário' : 'Novo estagiário'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="intern-form" loading={save.isPending}>
            {isEdit ? 'Salvar' : 'Cadastrar'}
          </Button>
        </>
      }
    >
      <form id="intern-form" onSubmit={submit} className="space-y-5" noValidate>
        <Section title="Dados pessoais">
          <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
            <Field label="Nome" htmlFor="in-name" required error={errors.name}>
              <Input id="in-name" value={form.name} maxLength={255} invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="CPF" htmlFor="in-cpf" required error={errors.cpf}>
              <Input
                id="in-cpf"
                inputMode="numeric"
                className="font-mono tracking-wide"
                placeholder="000.000.000-00"
                value={form.cpf.length === 11 ? formatCpf(form.cpf) : form.cpf}
                invalid={!!errors.cpf}
                onChange={(e) => set('cpf', e.target.value.replace(/\D/g, '').slice(0, 11))}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nascimento" htmlFor="in-birth" error={errors.birthDate}>
              <Input id="in-birth" type="date" value={form.birthDate} invalid={!!errors.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
            </Field>
            <Field label="Telefone" htmlFor="in-phone" error={errors.phone}>
              <Input id="in-phone" type="tel" value={form.phone} maxLength={50} onChange={(e) => set('phone', e.target.value)} />
            </Field>
            <Field label="E-mail" htmlFor="in-email" error={errors.email}>
              <Input id="in-email" type="email" value={form.email} maxLength={255} invalid={!!errors.email} onChange={(e) => set('email', e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Formação">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Instituição de ensino" htmlFor="in-inst" required error={errors.institution}>
              <Input id="in-inst" value={form.institution} maxLength={255} invalid={!!errors.institution} onChange={(e) => set('institution', e.target.value)} />
            </Field>
            <Field label="Curso" htmlFor="in-course" required error={errors.course}>
              <Input id="in-course" value={form.course} maxLength={255} invalid={!!errors.course} onChange={(e) => set('course', e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Período / semestre" htmlFor="in-period" error={errors.coursePeriod}>
              <Input id="in-period" placeholder="Ex.: 5º período" value={form.coursePeriod} maxLength={50} onChange={(e) => set('coursePeriod', e.target.value)} />
            </Field>
            <Field label="Agente de integração" htmlFor="in-agency" hint="Ex.: CIEE, IEL. Deixe vazio se não houver." error={errors.integrationAgency}>
              <Input id="in-agency" value={form.integrationAgency} maxLength={255} onChange={(e) => set('integrationAgency', e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Estágio">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Setor de lotação" htmlFor="in-dept" error={errors.department}>
              <Input id="in-dept" value={form.department} maxLength={255} onChange={(e) => set('department', e.target.value)} />
            </Field>
            <Field label="Supervisor(a)" htmlFor="in-sup" error={errors.supervisorName}>
              <Input id="in-sup" value={form.supervisorName} maxLength={255} onChange={(e) => set('supervisorName', e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Carga horária semanal" htmlFor="in-hours" hint="Em horas (até 40)." error={errors.weeklyHours}>
              <Input
                id="in-hours"
                type="number"
                min={1}
                max={40}
                value={form.weeklyHours}
                invalid={!!errors.weeklyHours}
                onChange={(e) => set('weeklyHours', e.target.value)}
              />
            </Field>
            <Field label="Bolsa mensal (R$)" htmlFor="in-stipend" error={errors.stipend}>
              <Input
                id="in-stipend"
                inputMode="decimal"
                placeholder="0,00"
                value={form.stipend}
                invalid={!!errors.stipend}
                onChange={(e) => set('stipend', e.target.value.replace(/[^\d.,]/g, ''))}
              />
            </Field>
          </div>
        </Section>

        <Section title="Vigência do contrato">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Início" htmlFor="in-start" required error={errors.contractStart}>
              <Input id="in-start" type="date" value={form.contractStart} invalid={!!errors.contractStart} onChange={(e) => set('contractStart', e.target.value)} />
            </Field>
            <Field
              label="Fim"
              htmlFor="in-end"
              required
              error={errors.contractEnd}
              hint={validPeriod ? `Duração: ${formatDuration(form.contractStart, form.contractEnd)}` : 'Para prorrogar, altere esta data.'}
            >
              <Input
                id="in-end"
                type="date"
                min={form.contractStart || undefined}
                value={form.contractEnd}
                invalid={!!errors.contractEnd}
                onChange={(e) => set('contractEnd', e.target.value)}
              />
            </Field>
          </div>
          {overLimit && (
            <Alert tone="warning" title="Vigência acima de 2 anos">
              A Lei 11.788/2008 limita o estágio na mesma instituição a 2 anos, exceto para pessoa com deficiência.
            </Alert>
          )}

          <label className="flex items-center gap-2 text-sm text-ink-800">
            <input
              type="checkbox"
              className="size-4 rounded border-ink-300 accent-brand-600"
              checked={form.terminated}
              onChange={(e) => set('terminated', e.target.checked)}
            />
            Desligado antes do fim da vigência
          </label>
          {form.terminated && (
            <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
              <Field label="Data do desligamento" htmlFor="in-term" required error={errors.terminatedOn}>
                <Input
                  id="in-term"
                  type="date"
                  min={form.contractStart || undefined}
                  value={form.terminatedOn}
                  invalid={!!errors.terminatedOn}
                  onChange={(e) => set('terminatedOn', e.target.value)}
                />
              </Field>
              <Field label="Motivo" htmlFor="in-reason" error={errors.terminationReason}>
                <Input id="in-reason" value={form.terminationReason} maxLength={2000} onChange={(e) => set('terminationReason', e.target.value)} />
              </Field>
            </div>
          )}
        </Section>

        <Field label="Observações" htmlFor="in-notes" error={errors.notes}>
          <Textarea id="in-notes" value={form.notes} maxLength={2000} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
