import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mockSolve } from '@/features/solver-job/api/mockSolver'
import { polygonDistance } from '@/shared/lib/geometry/distance'
import { parseInstance } from '@/shared/lib/problemJson'
import { ACCESSORY_TEMPLATES, fillOffcuts } from './offcut'

const inst = parseInstance(readFileSync(new URL('../../../../public/samples/set_000002.json', import.meta.url), 'utf8'))

describe('fillOffcuts', () => {
  it('keeps the gap to the main layout and between accessory pieces', { timeout: 20_000 }, () => {
    const placements = mockSolve(inst)
    const res = fillOffcuts(inst, placements, ACCESSORY_TEMPLATES[0])
    expect(res.products).toBeGreaterThan(0)
    const main = placements.flatMap((p) => ('vertices' in p ? [p.vertices] : []))
    res.pieces.forEach((a, i) => {
      for (const [x, y] of a.vertices) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(inst.L)
        expect(y).toBeLessThanOrEqual(inst.W)
      }
      for (const m of main) expect(polygonDistance(a.vertices, m, 2)).toBeGreaterThanOrEqual(1)
      res.pieces.slice(i + 1).forEach((b) => expect(polygonDistance(a.vertices, b.vertices, 2)).toBeGreaterThanOrEqual(1))
    })
  })
})
