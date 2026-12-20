import { fitRigid } from '@/shared/lib/geometry/fit'
import { bbox, bboxDistance, circleBBox, type BBox } from '@/shared/lib/geometry/polygon'
import { pointPolygonDistance, polygonDistance } from '@/shared/lib/geometry/distance'
import { setArea } from '@/shared/lib/metrics'
import {
  EPS_MM,
  GAP_MM,
  isCirclePlacement,
  isCircleSpec,
  type Instance,
  type PieceSpec,
  type Placement,
  type Point,
} from '@/shared/types/problem'
import type { ValidationReport, Violation, ViolationKind } from '@/shared/types/validation'

type Shape = { kind: 'poly'; pts: Point[]; box: BBox } | { kind: 'circle'; c: Point; r: number; box: BBox }

const KIND_ORDER: ViolationKind[] = ['gap', 'out_of_bounds', 'deformed', 'shape_mismatch', 'incomplete_set', 'unknown_piece']

/**
 * Mirrors the official checker rules from the statement:
 * rigid copy within ε, inside [−ε, L+ε]×[−ε, W+ε], pairwise distance ≥ g − ε,
 * every set complete. n counts sets left without any violation.
 */
export function validateLayout(inst: Instance, placements: readonly Placement[]): ValidationReport {
  const t0 = performance.now()
  const specs = new Map<string, PieceSpec>(inst.pieces.map((p) => [p.id, p]))
  const violations: Violation[] = []
  const shapes: (Shape | null)[] = []

  placements.forEach((pl, i) => {
    const spec = specs.get(pl.piece_id)
    const set = [pl.set_id]
    if (!spec) {
      violations.push({
        kind: 'unknown_piece',
        placements: [i],
        setIds: set,
        message: `Loại mảnh "${pl.piece_id}" không có trong đầu vào.`,
      })
      shapes.push(null)
      return
    }
    if (isCircleSpec(spec)) {
      if (!isCirclePlacement(pl)) {
        violations.push({
          kind: 'shape_mismatch',
          placements: [i],
          setIds: set,
          message: `"${pl.piece_id}" là hình tròn, cần trường center.`,
        })
        shapes.push(null)
        return
      }
      shapes.push({ kind: 'circle', c: pl.center, r: spec.radius, box: circleBBox(pl.center, spec.radius) })
      return
    }
    if (isCirclePlacement(pl) || pl.vertices.length !== spec.vertices.length) {
      violations.push({
        kind: 'shape_mismatch',
        placements: [i],
        setIds: set,
        message: `"${pl.piece_id}" cần đủ ${spec.vertices.length} đỉnh theo đúng thứ tự đầu vào.`,
      })
      shapes.push(null)
      return
    }
    const fit = fitRigid(spec.vertices, pl.vertices)
    if (fit.maxDeviation > EPS_MM) {
      violations.push({
        kind: 'deformed',
        placements: [i],
        setIds: set,
        measured: fit.maxDeviation,
        message: `"${pl.piece_id}" không phải bản xoay + dời của rập gốc (lệch ${fit.maxDeviation.toExponential(2)} mm). Có thể mảnh bị lật hoặc sai thứ tự đỉnh.`,
        at: pl.vertices[0],
      })
    }
    shapes.push({ kind: 'poly', pts: fit.fitted, box: bbox(fit.fitted) })
  })

  // Inside the fabric.
  shapes.forEach((s, i) => {
    if (!s) return
    const b = s.box
    if (b.minX < -EPS_MM || b.minY < -EPS_MM || b.maxX > inst.L + EPS_MM || b.maxY > inst.W + EPS_MM) {
      const over = Math.max(-b.minX, -b.minY, b.maxX - inst.L, b.maxY - inst.W)
      violations.push({
        kind: 'out_of_bounds',
        placements: [i],
        setIds: [placements[i].set_id],
        measured: over,
        message: `"${placements[i].piece_id}" (bộ ${placements[i].set_id}) vượt mép vải ${fmt(over)} mm.`,
        at: [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2],
      })
    }
  })

  // Cutting gap: uniform grid broad phase, exact distance narrow phase.
  const minGap = GAP_MM - EPS_MM
  const cell = 200
  const grid = new Map<string, number[]>()
  shapes.forEach((s, i) => {
    if (!s) return
    const x0 = Math.floor((s.box.minX - GAP_MM) / cell)
    const x1 = Math.floor((s.box.maxX + GAP_MM) / cell)
    const y0 = Math.floor((s.box.minY - GAP_MM) / cell)
    const y1 = Math.floor((s.box.maxY + GAP_MM) / cell)
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const key = `${x},${y}`
        const bucket = grid.get(key)
        if (bucket) bucket.push(i)
        else grid.set(key, [i])
      }
  })
  const checked = new Set<number>()
  const N = shapes.length
  for (const bucket of grid.values()) {
    for (let a = 0; a < bucket.length; a++)
      for (let b = a + 1; b < bucket.length; b++) {
        const i = Math.min(bucket[a], bucket[b])
        const j = Math.max(bucket[a], bucket[b])
        const key = i * N + j
        if (checked.has(key)) continue
        checked.add(key)
        const A = shapes[i]!
        const B = shapes[j]!
        if (bboxDistance(A.box, B.box) >= minGap) continue
        const d = shapeDistance(A, B, GAP_MM)
        if (d < minGap) {
          violations.push({
            kind: 'gap',
            placements: [i, j],
            setIds: unique([placements[i].set_id, placements[j].set_id]),
            measured: d,
            message:
              d <= 0
                ? `"${placements[i].piece_id}" và "${placements[j].piece_id}" chồng hoặc chạm nhau.`
                : `"${placements[i].piece_id}" và "${placements[j].piece_id}" chỉ cách ${fmt(d)} mm, cần ≥ 1 mm.`,
            at: midpoint(A.box, B.box),
          })
        }
      }
  }

  // Complete sets.
  const bySet = new Map<number, number[]>()
  placements.forEach((p, i) => {
    const list = bySet.get(p.set_id)
    if (list) list.push(i)
    else bySet.set(p.set_id, [i])
  })
  for (const [setId, idx] of bySet) {
    const counts = new Map<string, number>()
    for (const i of idx) counts.set(placements[i].piece_id, (counts.get(placements[i].piece_id) ?? 0) + 1)
    const problems: string[] = []
    for (const spec of inst.pieces) {
      const got = counts.get(spec.id) ?? 0
      if (got !== spec.quantity) problems.push(`${spec.id} ${got}/${spec.quantity}`)
    }
    if (problems.length) {
      violations.push({
        kind: 'incomplete_set',
        placements: idx,
        setIds: [setId],
        message: `Bộ ${setId} chưa đúng định mức: ${problems.slice(0, 4).join(', ')}${problems.length > 4 ? '…' : ''}.`,
      })
    }
  }

  violations.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
  const badSets = new Set(violations.flatMap((v) => v.setIds))
  const n = [...bySet.keys()].filter((s) => !badSets.has(s)).length
  const A = setArea(inst)
  const flagged = unique(violations.filter((v) => v.kind !== 'incomplete_set').flatMap((v) => v.placements))

  return {
    valid: violations.length === 0,
    setsSubmitted: bySet.size,
    n,
    wa: inst.L * inst.W - n * A,
    utilization: (n * A) / (inst.L * inst.W),
    setArea: A,
    pieceCount: placements.length,
    violations,
    flagged,
    durationMs: performance.now() - t0,
  }
}

function shapeDistance(a: Shape, b: Shape, cutoff: number): number {
  if (a.kind === 'circle' && b.kind === 'circle') {
    return Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) - a.r - b.r
  }
  if (a.kind === 'circle' && b.kind === 'poly') return pointPolygonDistance(a.c[0], a.c[1], b.pts) - a.r
  if (a.kind === 'poly' && b.kind === 'circle') return pointPolygonDistance(b.c[0], b.c[1], a.pts) - b.r
  return polygonDistance((a as { pts: Point[] }).pts, (b as { pts: Point[] }).pts, cutoff)
}

const unique = <T>(xs: T[]) => [...new Set(xs)]
const fmt = (x: number) => (Math.abs(x) < 0.01 ? x.toFixed(6) : x.toFixed(3))
const midpoint = (a: BBox, b: BBox): Point => [
  (Math.max(a.minX, b.minX) + Math.min(a.maxX, b.maxX)) / 2,
  (Math.max(a.minY, b.minY) + Math.min(a.maxY, b.maxY)) / 2,
]
