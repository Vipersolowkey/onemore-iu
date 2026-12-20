import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { areaBound, gapBound } from './metrics'
import { parseInstance } from './problemJson'

const inst = parseInstance(readFileSync(new URL('../../../public/samples/set_000002.json', import.meta.url), 'utf8'))

describe('upper bounds on set_000002', () => {
  it('reproduces the S1 report: 32 by area, 31 with the 1 mm gap', () => {
    expect(areaBound(inst)).toBe(32)
    expect(gapBound(inst)).toBe(31)
  })
})
