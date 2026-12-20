import { bbox, bestAxisRotation, rotate, translate } from '@/shared/lib/geometry/polygon'
import {
  isCircleSpec,
  type CirclePlacement,
  type Instance,
  type Placement,
  type Point,
  type PolygonPlacement,
} from '@/shared/types/problem'

type Unplaced = Omit<PolygonPlacement, 'set_id'> | Omit<CirclePlacement, 'set_id'>

/**
 * Development-only layout generator: bounding-box column packing with a 1.001 mm gap.
 * It always returns a valid layout, so the UI can be built before the real solver API exists.
 * It is NOT the team's solver and its numbers must never be presented as results.
 */
export function mockSolve(inst: Instance, maxSets = Infinity): Placement[] {
  const GAP = 1.001
  type Item = { id: string; w: number; h: number; place: (x: number, y: number) => Unplaced }

  const items: Item[] = []
  for (const spec of inst.pieces) {
    for (let k = 0; k < spec.quantity; k++) {
      if (isCircleSpec(spec)) {
        const r = spec.radius
        items.push({ id: spec.id, w: 2 * r, h: 2 * r, place: (x, y) => ({ piece_id: spec.id, center: [x + r, y + r] as Point }) })
        continue
      }
      let pts = rotate(spec.vertices, bestAxisRotation(spec.vertices))
      let b = bbox(pts)
      if (b.maxX - b.minX > b.maxY - b.minY) {
        pts = rotate(pts, Math.PI / 2)
        b = bbox(pts)
      }
      const base = translate(pts, -b.minX, -b.minY)
      items.push({
        id: spec.id,
        w: b.maxX - b.minX,
        h: b.maxY - b.minY,
        place: (x, y) => ({ piece_id: spec.id, vertices: translate(base, x, y) }),
      })
    }
  }
  items.sort((a, b) => b.h - a.h)

  const out: Placement[] = []
  let colX = 0
  let colW = 0
  let y = 0
  for (let set = 1; set <= maxSets; set++) {
    const start = out.length
    let ok = true
    for (const it of items) {
      if (it.h > inst.W) {
        ok = false
        break
      }
      if (y + it.h > inst.W) {
        colX += colW + GAP
        colW = 0
        y = 0
      }
      if (colX + it.w > inst.L) {
        ok = false
        break
      }
      out.push({ set_id: set, ...it.place(colX, y) } as Placement)
      colW = Math.max(colW, it.w)
      y += it.h + GAP
    }
    if (!ok) {
      out.length = start
      break
    }
  }
  return out
}
