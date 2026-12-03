import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { hrApi, type InternRequest, type UUID } from '@/api'
import { qk } from './keys'

export const useInterns = (enabled = true) =>
  useQuery({ queryKey: qk.hr.interns, queryFn: hrApi.interns.list, enabled })

export const useIntern = (id: UUID | undefined) =>
  useQuery({ queryKey: qk.hr.intern(id!), queryFn: () => hrApi.interns.get(id!), enabled: !!id })

function useHrMutation<TVars, TData>(fn: (vars: TVars) => Promise<TData>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.hr.all }),
  })
}

export const useSaveIntern = () =>
  useHrMutation(({ id, body }: { id?: UUID; body: InternRequest }) =>
    id ? hrApi.interns.update(id, body) : hrApi.interns.create(body),
  )

export const useDeleteIntern = () => useHrMutation(hrApi.interns.remove)
