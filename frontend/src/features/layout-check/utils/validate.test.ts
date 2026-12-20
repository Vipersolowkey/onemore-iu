import { describe, expect, it } from 'vitest'
import type { Instance, Placement } from '@/shared/types/problem'
import { validateLayout } from './validate'

const example: Instance = {
  L: 6000,
  W: 1500,
  pieces: [
    {
      id: 'R1',
      quantity: 2,
      vertices: [
        [0, 0],
        [60, 0],
        [60, 80],
        [0, 80],
      ],
    },
    { id: 'C1', quantity: 1, radius: 50 },
  ],
}

// The two valid outputs given in the problem statement.
const set1: Placement[] = [
  {
    set_id: 1,
    piece_id: 'R1',
    vertices: [
      [0, 0],
      [60, 0],
      [60, 80],
      [0, 80],
    ],
  },
  {
    set_id: 1,
    piece_id: 'R1',
    vertices: [
      [180, 0],
      [180, 60],
      [100, 60],
      [100, 0],
    ],
  },
  { set_id: 1, piece_id: 'C1', center: [260, 50] },
]
const shift = (ps: Placement[], dx: number, set: number): Placement[] =>
  ps.map((p) =>
    'center' in p
      ? { ...p, set_id: set, center: [p.center[0] + dx, p.center[1]] }
      : { ...p, set_id: set, vertices: p.vertices.map(([x, y]) => [x + dx, y] as [number, number]) },
  )

describe('validateLayout', () => {
  it('accepts the statement example with n = 1 and n = 2', () => {
    expect(validateLayout(example, set1)).toMatchObject({ valid: true, n: 1 })
    expect(validateLayout(example, [...set1, ...shift(set1, 400, 2)])).toMatchObject({ valid: true, n: 2 })
  })

  it('accepts an empty layout with WA = L × W', () => {
    const r = validateLayout(example, [])
    expect(r).toMatchObject({ valid: true, n: 0, wa: 9_000_000 })
  })

  it('rejects a gap below 1 mm and keeps exactly 1 mm', () => {
    const tooClose = shift(set1, 260 + 50 + 0.999, 2) // set 2's first rect starts 0.999 mm right of the circle
    const r = validateLayout(example, [...set1, ...tooClose])
    expect(r.violations.some((v) => v.kind === 'gap')).toBe(true)
    expect(r.n).toBe(0)

    const exact = shift(set1, 260 + 50 + 1, 2)
    expect(validateLayout(example, [...set1, ...exact]).valid).toBe(true)
  })

  it('detects a mirrored piece', () => {
    const L: Instance = {
      L: 6000,
      W: 1500,
      pieces: [
        {
          id: 'L',
          quantity: 1,
          vertices: [
            [0, 0],
            [40, 0],
            [40, 10],
            [10, 10],
            [10, 30],
            [0, 30],
          ],
        },
      ],
    }
    const mirrored: Placement = {
      set_id: 1,
      piece_id: 'L',
      vertices: [
        [100, 0],
        [60, 0],
        [60, 10],
        [90, 10],
        [90, 30],
        [100, 30],
      ],
    }
    const r = validateLayout(L, [mirrored])
    expect(r.violations.some((v) => v.kind === 'deformed')).toBe(true)
    expect(r.n).toBe(0)
  })

  it('flags pieces outside the fabric and incomplete sets', () => {
    const out = shift(set1, 5900, 1)
    expect(validateLayout(example, out).violations.some((v) => v.kind === 'out_of_bounds')).toBe(true)
    const partial = validateLayout(example, set1.slice(0, 2))
    expect(partial.violations.some((v) => v.kind === 'incomplete_set')).toBe(true)
    expect(partial.n).toBe(0)
  })

  it('catches a piece fully inside another', () => {
    const inst: Instance = {
      L: 6000,
      W: 1500,
      pieces: [
        {
          id: 'A',
          quantity: 1,
          vertices: [
            [0, 0],
            [100, 0],
            [100, 100],
            [0, 100],
          ],
        },
        {
          id: 'B',
          quantity: 1,
          vertices: [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
          ],
        },
      ],
    }
    const r = validateLayout(inst, [
      {
        set_id: 1,
        piece_id: 'A',
        vertices: [
          [0, 0],
          [100, 0],
          [100, 100],
          [0, 100],
        ],
      },
      {
        set_id: 1,
        piece_id: 'B',
        vertices: [
          [40, 40],
          [50, 40],
          [50, 50],
          [40, 50],
        ],
      },
    ])
    expect(r.violations[0]?.kind).toBe('gap')
  })
})
