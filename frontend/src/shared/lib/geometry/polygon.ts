import type { Point } from '@/shared/types/problem'

export interface BBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Signed area by the shoelace formula (positive for counter-clockwise). */
export function signedArea(pts: readonly Point[]): number {
  let s = 0
  for (let i = 0, n = pts.length; i < n; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % n]
    s += x1 * y2 - x2 * y1
  }
  return s / 2
}

export const polygonArea = (pts: readonly Point[]) => Math.abs(signedArea(pts))

export function bbox(pts: readonly Point[]): BBox {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of pts) {
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  return { minX, minY, maxX, maxY }
}

export const circleBBox = ([cx, cy]: Point, r: number): BBox => ({
  minX: cx - r,
  minY: cy - r,
  maxX: cx + r,
  maxY: cy + r,
})

/** Gap between two boxes (0 when they overlap). */
export function bboxDistance(a: BBox, b: BBox): number {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX)
  const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY)
  return Math.hypot(dx, dy)
}

export function rotate(pts: readonly Point[], theta: number, origin: Point = [0, 0]): Point[] {
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  const [ox, oy] = origin
  return pts.map(([x, y]) => {
    const dx = x - ox
    const dy = y - oy
    return [ox + c * dx - s * dy, oy + s * dx + c * dy]
  })
}

export const translate = (pts: readonly Point[], tx: number, ty: number): Point[] => pts.map(([x, y]) => [x + tx, y + ty])

export function mean(pts: readonly Point[]): Point {
  let sx = 0
  let sy = 0
  for (const [x, y] of pts) {
    sx += x
    sy += y
  }
  return [sx / pts.length, sy / pts.length]
}

export function isConvex(pts: readonly Point[]): boolean {
  const n = pts.length
  let sign = 0
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i]
    const [bx, by] = pts[(i + 1) % n]
    const [cx, cy] = pts[(i + 2) % n]
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx)
    if (Math.abs(cross) < 1e-12) continue
    const s = Math.sign(cross)
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return true
}

/** Smallest axis-aligned box over a set of rotations; used for thumbnails and the mock solver. */
export function bestAxisRotation(pts: readonly Point[]): number {
  let best = 0
  let bestArea = Infinity
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i]
    const [bx, by] = pts[(i + 1) % n]
    const theta = -Math.atan2(by - ay, bx - ax)
    const b = bbox(rotate(pts, theta))
    const area = (b.maxX - b.minX) * (b.maxY - b.minY)
    if (area < bestArea - 1e-9) {
      bestArea = area
      best = theta
    }
  }
  return best
}
