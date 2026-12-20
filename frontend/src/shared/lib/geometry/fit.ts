import type { Point } from '@/shared/types/problem'
import { mean } from './polygon'

export interface RigidFit {
  /** Rotation angle in radians, counter-clockwise. */
  theta: number
  /** Input polygon after the best rotation + translation. */
  fitted: Point[]
  /** Largest distance between a submitted vertex and its fitted counterpart. */
  maxDeviation: number
}

/**
 * Best rigid transform (rotation + translation, no reflection) from `source` to `target`,
 * computed the same way the checker describes: vertex means + complex-number rotation.
 */
export function fitRigid(source: readonly Point[], target: readonly Point[]): RigidFit {
  const [sx, sy] = mean(source)
  const [tx, ty] = mean(target)
  // sum (q - cq) * conj(p - cp)
  let re = 0
  let im = 0
  for (let i = 0; i < source.length; i++) {
    const px = source[i][0] - sx
    const py = source[i][1] - sy
    const qx = target[i][0] - tx
    const qy = target[i][1] - ty
    re += qx * px + qy * py
    im += qy * px - qx * py
  }
  const theta = Math.atan2(im, re)
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  let maxDeviation = 0
  const fitted: Point[] = source.map(([x, y], i) => {
    const dx = x - sx
    const dy = y - sy
    const fx = tx + c * dx - s * dy
    const fy = ty + s * dx + c * dy
    const dev = Math.hypot(fx - target[i][0], fy - target[i][1])
    if (dev > maxDeviation) maxDeviation = dev
    return [fx, fy]
  })
  return { theta, fitted, maxDeviation }
}
