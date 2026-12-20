import type { Placement } from './problem'
import type { ValidationReport } from './validation'

export type SolveMode = 'baseline' | 'optimized'

export type LayoutCheck = { state: 'running' } | { state: 'done'; report: ValidationReport } | { state: 'error'; message: string }

/** One placement result for the open pattern set, produced by the solver or imported from a file. */
export interface Layout {
  id: string
  label: string
  source: 'job' | 'file'
  jobId?: string
  mode?: SolveMode
  runtimeS?: number
  placements: Placement[]
  createdAt: number
  check: LayoutCheck
}
