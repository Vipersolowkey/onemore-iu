import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validateLayout } from '@/features/layout-check'
import { parseInstance } from '@/shared/lib/problemJson'
import { mockSolve } from './mockSolver'

const inst = parseInstance(readFileSync(new URL('../../../../public/samples/set_000002.json', import.meta.url), 'utf8'))

describe('mockSolve', () => {
  it('produces a layout the validator accepts', () => {
    const r = validateLayout(inst, mockSolve(inst))
    expect(r.valid).toBe(true)
    expect(r.n).toBeGreaterThan(0)
  })
})
