import type { Point } from './problem'

/** Result of checking a layout against the rules of the problem statement. */
export type ViolationKind = 'unknown_piece' | 'shape_mismatch' | 'deformed' | 'out_of_bounds' | 'gap' | 'incomplete_set'

export interface Violation {
  kind: ViolationKind
  /** Indexes into the placements array. */
  placements: number[]
  setIds: number[]
  message: string
  /** Measured value, when relevant (distance in mm, deviation in mm…). */
  measured?: number
  /** Where to point at on the fabric. */
  at?: Point
}

export interface ValidationReport {
  valid: boolean
  /** Distinct set_id values submitted. */
  setsSubmitted: number
  /** Sets with no violation of any kind: the n the checker records. */
  n: number
  wa: number
  utilization: number
  setArea: number
  pieceCount: number
  violations: Violation[]
  /** Placement indexes involved in at least one violation. */
  flagged: number[]
  durationMs: number
}
