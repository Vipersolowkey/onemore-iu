import type { SolveMode } from '@/shared/types/layout'
import type { Instance, Placement } from '@/shared/types/problem'

export type { SolveMode }

/** Contract agreed with the backend. Keep in sync with docs/API_CONTRACT.md. */

export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed'

export interface CreateJobRequest {
  instance: Instance
  mode: SolveMode
  /** Seconds the solver may use; the official limit is 120. */
  time_limit_s: number
  seed?: number
  /** Free-form label shown in history, e.g. the input file name. */
  label?: string
}

export interface JobMetrics {
  n: number
  wa: number
  utilization: number
  runtime_s: number
  /** Result of the backend's internal validator. */
  valid: boolean
  upper_bound?: number
}

export interface Job {
  job_id: string
  status: JobStatus
  mode: SolveMode
  label?: string
  created_at: string
  started_at?: string | null
  finished_at?: string | null
  /** 0..1 when the solver reports progress. */
  progress?: number | null
  /** Best n found so far, while running. */
  best_n?: number | null
  metrics?: JobMetrics | null
  error?: string | null
  solver_version?: string
}

export interface PlacementsResponse {
  placements: Placement[]
}
