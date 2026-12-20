import { request } from '@/shared/api/client'
import type { CreateJobRequest, Job, PlacementsResponse } from './types'

/** The operations the UI needs from a solver backend. */
export interface JobsApi {
  createJob(req: CreateJobRequest): Promise<Job>
  getJob(id: string): Promise<Job>
  listJobs(): Promise<Job[]>
  getPlacements(id: string): Promise<PlacementsResponse>
}

/** FastAPI implementation, see docs/API_CONTRACT.md. */
export const httpJobsApi: JobsApi = {
  createJob: (body) => request<Job>('/jobs', { method: 'POST', body: JSON.stringify(body) }),
  getJob: (id) => request<Job>(`/jobs/${encodeURIComponent(id)}`),
  listJobs: () => request<Job[]>('/jobs'),
  getPlacements: (id) => request<PlacementsResponse>(`/jobs/${encodeURIComponent(id)}/placements`),
}
