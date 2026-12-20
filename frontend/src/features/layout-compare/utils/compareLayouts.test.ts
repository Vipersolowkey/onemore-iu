import { describe, expect, it } from 'vitest'
import { compareLayouts } from './compareLayouts'

describe('compareLayouts', () => {
  it('prefers the smaller WA', () => {
    const r = compareLayouts({ n: 14, wa: 5e6, utilization: 0.44 }, { n: 18, wa: 4e6, utilization: 0.56 })
    expect(r).toMatchObject({ winner: 'b', reason: 'wa', dn: 4 })
  })

  it('treats WA closer than 0,01 mm² as equal and falls back to runtime', () => {
    const r = compareLayouts(
      { n: 10, wa: 100, utilization: 0.5, runtimeS: 3 },
      { n: 10, wa: 100.005, utilization: 0.5, runtimeS: 2 },
    )
    expect(r).toMatchObject({ winner: 'b', reason: 'runtime' })
  })

  it('reports a tie when nothing separates them', () => {
    expect(compareLayouts({ n: 1, wa: 1, utilization: 0 }, { n: 1, wa: 1, utilization: 0 }).winner).toBeNull()
  })
})
