import { isCirclePlacement, type Instance, type Placement, type Point } from '@/shared/types/problem'

/** A product that can be cut from leftover fabric (ONE MORE LIFE). */
export interface AccessoryTemplate {
  id: string
  name: string
  description: string
  pieces: { id: string; label: string; w: number; h: number; quantity: number }[]
}

export const ACCESSORY_TEMPLATES: AccessoryTemplate[] = [
  {
    id: 'card-sleeve',
    name: 'Bao thẻ vải',
    description: 'Hai tấm 80 × 105 mm, may ba cạnh. Mẫu thử trong hồ sơ S1.',
    pieces: [{ id: 'panel', label: 'Tấm thân', w: 80, h: 105, quantity: 2 }],
  },
  {
    id: 'coin-pouch',
    name: 'Ví xu dây rút',
    description: 'Hai tấm 120 × 150 mm và một dây 20 × 320 mm.',
    pieces: [
      { id: 'body', label: 'Tấm thân', w: 120, h: 150, quantity: 2 },
      { id: 'strap', label: 'Dây rút', w: 20, h: 320, quantity: 1 },
    ],
  },
  {
    id: 'tote',
    name: 'Túi tote nhỏ',
    description: 'Hai tấm 300 × 340 mm. Dùng để thử trường hợp phần dư không đủ chỗ.',
    pieces: [{ id: 'body', label: 'Tấm thân', w: 300, h: 340, quantity: 2 }],
  },
]

export interface OffcutPiece {
  product: number
  pieceId: string
  vertices: Point[]
}

export interface OffcutResult {
  templateId: string
  products: number
  pieces: OffcutPiece[]
  addedArea: number
  durationMs: number
}

const GAP = 1.001
const CELL = 3

/**
 * Places complete accessory products into the space left by a fixed layout.
 * Obstacles are rasterised conservatively (a cell is blocked if any point in it may be closer
 * than the gap to a piece), so every accepted rectangle keeps ≥ 1.001 mm from the main layout.
 * Main placements are never moved and never appear in the competition JSON.
 */
export function fillOffcuts(inst: Instance, placements: readonly Placement[], template: AccessoryTemplate): OffcutResult {
  const t0 = performance.now()
  const specs = new Map(inst.pieces.map((p) => [p.id, p]))
  const cols = Math.floor(inst.L / CELL)
  const rows = Math.floor(inst.W / CELL)
  const blocked = new Uint8Array(cols * rows)
  const reach = GAP + (CELL * Math.SQRT2) / 2

  const markDisc = (cx: number, cy: number, r: number) => {
    const R = r + reach
    const i0 = Math.max(0, Math.floor((cx - R) / CELL))
    const i1 = Math.min(cols - 1, Math.floor((cx + R) / CELL))
    const j0 = Math.max(0, Math.floor((cy - R) / CELL))
    const j1 = Math.min(rows - 1, Math.floor((cy + R) / CELL))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * CELL
        const y = (j + 0.5) * CELL
        if (Math.hypot(x - cx, y - cy) <= R) blocked[j * cols + i] = 1
      }
  }

  const markPolygon = (pts: readonly Point[]) => {
    // Interior by scanline on cell centres.
    let minY = Infinity
    let maxY = -Infinity
    for (const [, y] of pts) {
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    const j0 = Math.max(0, Math.floor(minY / CELL))
    const j1 = Math.min(rows - 1, Math.floor(maxY / CELL))
    for (let j = j0; j <= j1; j++) {
      const y = (j + 0.5) * CELL
      const xs: number[] = []
      for (let k = 0, n = pts.length; k < n; k++) {
        const [ax, ay] = pts[k]
        const [bx, by] = pts[(k + 1) % n]
        if (ay > y !== by > y) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay))
      }
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.floor(xs[k] / CELL))
        const i1 = Math.min(cols - 1, Math.floor(xs[k + 1] / CELL))
        for (let i = i0; i <= i1; i++) blocked[j * cols + i] = 1
      }
    }
    // Band around every edge.
    for (let k = 0, n = pts.length; k < n; k++) {
      const [ax, ay] = pts[k]
      const [bx, by] = pts[(k + 1) % n]
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach) / CELL))
      const i1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx) + reach) / CELL))
      const jj0 = Math.max(0, Math.floor((Math.min(ay, by) - reach) / CELL))
      const jj1 = Math.min(rows - 1, Math.floor((Math.max(ay, by) + reach) / CELL))
      const dx = bx - ax
      const dy = by - ay
      const len2 = dx * dx + dy * dy || 1
      for (let j = jj0; j <= jj1; j++)
        for (let i = i0; i <= i1; i++) {
          const idx = j * cols + i
          if (blocked[idx]) continue
          const px = (i + 0.5) * CELL
          const py = (j + 0.5) * CELL
          let t = ((px - ax) * dx + (py - ay) * dy) / len2
          t = t < 0 ? 0 : t > 1 ? 1 : t
          if (Math.hypot(ax + t * dx - px, ay + t * dy - py) <= reach) blocked[idx] = 1
        }
    }
  }

  for (const pl of placements) {
    const spec = specs.get(pl.piece_id)
    if (!spec) continue
    if (isCirclePlacement(pl)) markDisc(pl.center[0], pl.center[1], 'radius' in spec ? spec.radius : 0)
    else markPolygon(pl.vertices)
  }

  // Obstacles from the main layout never change: one prefix-sum table answers "is this block free" in O(1).
  const pre = new Int32Array((cols + 1) * (rows + 1))
  for (let j = 0; j < rows; j++) {
    let run = 0
    for (let i = 0; i < cols; i++) {
      run += blocked[j * cols + i]
      pre[(j + 1) * (cols + 1) + i + 1] = pre[j * (cols + 1) + i + 1] + run
    }
  }
  const staticFree = (i: number, j: number, w: number, h: number) =>
    i + w <= cols &&
    j + h <= rows &&
    pre[(j + h) * (cols + 1) + i + w] - pre[j * (cols + 1) + i + w] - pre[(j + h) * (cols + 1) + i] + pre[j * (cols + 1) + i] ===
      0

  // Accessory pieces already placed, in mm, bucketed for neighbour lookups. Axis-aligned, so distance is exact.
  type Rect = { x0: number; y0: number; x1: number; y1: number }
  const BUCKET = 240
  const buckets = new Map<number, Rect[]>()
  const bucketKeys = (r: Rect, pad: number) => {
    const keys: number[] = []
    for (let bx = Math.floor((r.x0 - pad) / BUCKET); bx <= Math.floor((r.x1 + pad) / BUCKET); bx++)
      for (let by = Math.floor((r.y0 - pad) / BUCKET); by <= Math.floor((r.y1 + pad) / BUCKET); by++) keys.push(bx * 1024 + by)
    return keys
  }
  const clearOfPlaced = (r: Rect) => {
    for (const key of bucketKeys(r, 0)) {
      for (const o of buckets.get(key) ?? []) {
        const dx = Math.max(0, o.x0 - r.x1, r.x0 - o.x1)
        const dy = Math.max(0, o.y0 - r.y1, r.y0 - o.y1)
        if (Math.hypot(dx, dy) < GAP) return false
      }
    }
    return true
  }
  const addPlaced = (r: Rect) => {
    for (const key of bucketKeys(r, GAP)) {
      const list = buckets.get(key)
      if (list) list.push(r)
      else buckets.set(key, [r])
    }
  }

  // Free space only shrinks, so each piece size keeps a scan cursor and never rescans earlier cells.
  const cursors = new Map<string, number>()
  const firstFit = (w: number, h: number) => {
    const options =
      w === h
        ? [[w, h]]
        : [
            [w, h],
            [h, w],
          ]
    const key = `${w}x${h}`
    for (let c = cursors.get(key) ?? 0; c < cols * rows; c++) {
      const i = Math.floor(c / rows)
      const j = c % rows
      for (const [ow, oh] of options) {
        if (!staticFree(i, j, Math.ceil(ow / CELL), Math.ceil(oh / CELL))) continue
        const r = { x0: i * CELL, y0: j * CELL, x1: i * CELL + ow, y1: j * CELL + oh }
        if (clearOfPlaced(r)) {
          cursors.set(key, c)
          return r
        }
      }
    }
    cursors.set(key, cols * rows)
    return null
  }

  const pieces: OffcutPiece[] = []
  let products = 0
  for (let done = false; !done;) {
    const added: { pieceId: string; r: Rect }[] = []
    for (const p of template.pieces) {
      for (let q = 0; q < p.quantity; q++) {
        const r = firstFit(p.w, p.h)
        if (!r) {
          done = true
          break
        }
        added.push({ pieceId: p.id, r })
        addPlaced(r)
      }
      if (done) break
    }
    if (done) break // an incomplete product is dropped
    products++
    for (const { pieceId, r } of added)
      pieces.push({
        product: products,
        pieceId,
        vertices: [
          [r.x0, r.y0],
          [r.x1, r.y0],
          [r.x1, r.y1],
          [r.x0, r.y1],
        ],
      })
  }

  const addedArea = pieces.reduce((s, p) => {
    const [[x0, y0], , [x1, y1]] = p.vertices
    return s + (x1 - x0) * (y1 - y0)
  }, 0)
  return { templateId: template.id, products, pieces, addedArea, durationMs: performance.now() - t0 }
}
