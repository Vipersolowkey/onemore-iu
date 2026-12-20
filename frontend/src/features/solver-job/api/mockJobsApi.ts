import { ApiError } from '@/shared/api/client'
import { gapBound, utilization, wasteArea } from '@/shared/lib/metrics'
import type { Placement } from '@/shared/types/problem'
import type { JobsApi } from './jobsApi'
import { mockSolve } from './mockSolver'
import type { CreateJobRequest, Job } from './types'

/**
 * In-browser stand-in for the backend, used when VITE_API_MODE=mock.
 * Simulates queue → running → succeeded with the bounding-box mock solver.
 */
const jobs = new Map<string, { job: Job; placements?: Placement[]; req: CreateJobRequest; startAt: number; runMs: number }>()
const now = () => new Date().toISOString()
const VERSION = 'mock-bbox-0.1'

function advance(id: string) {
  const entry = jobs.get(id)
  if (!entry) return
  const { job, req } = entry
  const t = Date.now()
  if (job.status === 'queued' && t >= entry.startAt) {
    job.status = 'running'
    job.started_at = now()
  }
  if (job.status !== 'running') return
  const p = Math.min(1, (t - entry.startAt) / entry.runMs)
  job.progress = p
  entry.placements ??= mockSolve(req.instance, req.mode === 'baseline' ? 6 : Infinity)
  const n = new Set(entry.placements.map((x) => x.set_id)).size
  job.best_n = Math.max(1, Math.round(n * Math.min(1, 0.4 + p)))
  if (p < 1) return
  job.status = 'succeeded'
  job.finished_at = now()
  job.best_n = n
  job.metrics = {
    n,
    wa: wasteArea(req.instance, n),
    utilization: utilization(req.instance, n),
    runtime_s: entry.runMs / 1000,
    valid: true,
    upper_bound: gapBound(req.instance),
  }
}

export const mockJobsApi: JobsApi = {
  async createJob(req) {
    const id = `mock-${Math.random().toString(36).slice(2, 8)}`
    const job: Job = {
      job_id: id,
      status: 'queued',
      mode: req.mode,
      label: req.label,
      created_at: now(),
      solver_version: VERSION,
    }
    jobs.set(id, { job, req, startAt: Date.now() + 600, runMs: req.mode === 'baseline' ? 1200 : 3200 })
    return { ...job }
  },
  async getJob(id) {
    advance(id)
    const e = jobs.get(id)
    if (!e) throw new ApiError(`Không có job ${id}.`, 404)
    return { ...e.job }
  },
  async listJobs() {
    for (const id of jobs.keys()) advance(id)
    return [...jobs.values()].map((e) => ({ ...e.job })).reverse()
  },
  async getPlacements(id) {
    const e = jobs.get(id)
    if (!e || e.job.status !== 'succeeded' || !e.placements) throw new ApiError('Job chưa có kết quả.', 409)
    return { placements: e.placements }
  },
}
