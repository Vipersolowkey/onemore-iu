import { polygonArea } from './geometry/polygon'
import { EPS_MM, GAP_MM, isCircleSpec, type Instance, type PieceSpec } from '@/shared/types/problem'

export const pieceArea = (p: PieceSpec) => (isCircleSpec(p) ? Math.PI * p.radius * p.radius : polygonArea(p.vertices))

/** A_bộ: total area of one complete set. */
export const setArea = (inst: Instance) => inst.pieces.reduce((sum, p) => sum + p.quantity * pieceArea(p), 0)

export const piecesPerSet = (inst: Instance) => inst.pieces.reduce((s, p) => s + p.quantity, 0)

/** WA = L × W − n × A_bộ */
export const wasteArea = (inst: Instance, n: number) => inst.L * inst.W - n * setArea(inst)

export const utilization = (inst: Instance, n: number) => (n * setArea(inst)) / (inst.L * inst.W)

/** floor(L·W / A_bộ) */
export function areaBound(inst: Instance): number {
  const a = setArea(inst)
  return a > 0 ? Math.floor((inst.L * inst.W) / a) : 0
}

/**
 * Upper bound that accounts for the 1 mm cutting gap (Brunn–Minkowski), as described in the
 * team's S1 report: every piece grown by r = (1 − ε)/2 must fit in the enlarged fabric box.
 */
export function gapBound(inst: Instance): number {
  const r = (GAP_MM - EPS_MM) / 2
  const D = inst.pieces.reduce((sum, p) => {
    const a = pieceArea(p)
    return sum + p.quantity * (Math.sqrt(a) + r * Math.sqrt(Math.PI)) ** 2
  }, 0)
  if (D <= 0) return 0
  const box = (inst.L + 2 * EPS_MM + 2 * r) * (inst.W + 2 * EPS_MM + 2 * r)
  return Math.min(areaBound(inst), Math.floor(box / D))
}

export interface InstanceSummary {
  types: number
  piecesPerSet: number
  setArea: number
  areaBound: number
  gapBound: number
  hasCircle: boolean
  maxVertices: number
}

export function summarize(inst: Instance): InstanceSummary {
  return {
    types: inst.pieces.length,
    piecesPerSet: piecesPerSet(inst),
    setArea: setArea(inst),
    areaBound: areaBound(inst),
    gapBound: gapBound(inst),
    hasCircle: inst.pieces.some(isCircleSpec),
    maxVertices: Math.max(0, ...inst.pieces.map((p) => (isCircleSpec(p) ? 0 : p.vertices.length))),
  }
}
