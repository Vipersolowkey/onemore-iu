import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { jobsApi, type CreateJobRequest, type Job } from '../api'

const isActive = (j?: Job) => j?.status === 'queued' || j?.status === 'running'

export const jobKeys = {
  all: ['jobs'] as const,
  one: (id: string | null) => ['jobs', id] as const,
}

/** Polls a job until it finishes. */
export const useJob = (id: string | null) =>
  useQuery({
    queryKey: jobKeys.one(id),
    queryFn: () => jobsApi.getJob(id!),
    enabled: !!id,
    refetchInterval: (q) => (isActive(q.state.data) ? 700 : false),
  })

export const useJobList = () =>
  useQuery({
    queryKey: jobKeys.all,
    queryFn: jobsApi.listJobs,
    refetchInterval: (q) => (q.state.data?.some(isActive) ? 1500 : 10_000),
    retry: false,
  })

export function useCreateJob() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: CreateJobRequest) => jobsApi.createJob(req),
    onSuccess: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  })
}
