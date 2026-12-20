import type { Point } from '@/shared/types/problem'

/** Squared distance from point p to segment ab. */
function pointSegDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const qx = ax + t * dx - px
  const qy = ay + t * dy - py
  return qx * qx + qy * qy
}

function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const d1 = orient(cx, cy, dx, dy, ax, ay)
  const d2 = orient(cx, cy, dx, dy, bx, by)
  const d3 = orient(ax, ay, bx, by, cx, cy)
  const d4 = orient(ax, ay, bx, by, dx, dy)
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true
  }
  // Collinear / touching cases are caught by the zero point-segment distance below.
  return false
}

/** Even-odd point in polygon test (boundary counts as outside; distance handles it). */
export function pointInPolygon(x: number, y: number, poly: readonly Point[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Euclidean distance from a point to a polygon region (0 if inside). */
export function pointPolygonDistance(x: number, y: number, poly: readonly Point[]): number {
  if (pointInPolygon(x, y, poly)) return 0
  let best = Infinity
  for (let i = 0, n = poly.length; i < n; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % n]
    const d = pointSegDist2(x, y, ax, ay, bx, by)
    if (d < best) best = d
  }
  return Math.sqrt(best)
}

/**
 * Minimum distance between two simple polygons (as filled regions).
 * Returns 0 when they overlap, touch, or one contains the other.
 * `cutoff`: edges farther than this from the other polygon's box are skipped.
 */
export function polygonDistance(a: readonly Point[], b: readonly Point[], cutoff = Infinity): number {
  if (pointInPolygon(a[0][0], a[0][1], b) || pointInPolygon(b[0][0], b[0][1], a)) return 0

  const edgesNear = (poly: readonly Point[], other: readonly Point[]) => {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity
    for (const [x, y] of other) {
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
    minX -= cutoff
    minY -= cutoff
    maxX += cutoff
    maxY += cutoff
    const out: number[] = []
    for (let i = 0, n = poly.length; i < n; i++) {
      const [ax, ay] = poly[i]
      const [bx, by] = poly[(i + 1) % n]
      if (Math.max(ax, bx) < minX || Math.min(ax, bx) > maxX) continue
      if (Math.max(ay, by) < minY || Math.min(ay, by) > maxY) continue
      out.push(i)
    }
    return out
  }

  const ea = edgesNear(a, b)
  const eb = edgesNear(b, a)
  if (ea.length === 0 || eb.length === 0) return cutoff === Infinity ? Infinity : cutoff

  let best = Infinity
  for (const i of ea) {
    const [ax, ay] = a[i]
    const [bx, by] = a[(i + 1) % a.length]
    for (const j of eb) {
      const [cx, cy] = b[j]
      const [dx, dy] = b[(j + 1) % b.length]
      if (segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) return 0
      const d = Math.min(
        pointSegDist2(ax, ay, cx, cy, dx, dy),
        pointSegDist2(bx, by, cx, cy, dx, dy),
        pointSegDist2(cx, cy, ax, ay, bx, by),
        pointSegDist2(dx, dy, ax, ay, bx, by),
      )
      if (d < best) best = d
    }
  }
  return Math.sqrt(best)
}
