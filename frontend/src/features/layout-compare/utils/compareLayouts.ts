import { WA_TIE_MM2 } from '@/shared/types/problem'

export interface Side {
  n: number
  wa: number
  utilization: number
  runtimeS?: number
}

export interface Comparison {
  /** Which side ranks higher under the official rules, or null when it cannot be decided. */
  winner: 'a' | 'b' | null
  /** Why the winner wins. */
  reason: 'wa' | 'runtime' | 'tie'
  dn: number
  dwa: number
  dUtilization: number
}

/** Ranks B against A the way the statement does: smaller WA wins; equal WA (< 0,01 mm²) goes to the faster run. */
export function compareLayouts(a: Side, b: Side): Comparison {
  const dn = b.n - a.n
  const dwa = b.wa - a.wa
  const dUtilization = b.utilization - a.utilization
  if (Math.abs(dwa) >= WA_TIE_MM2) return { winner: dwa < 0 ? 'b' : 'a', reason: 'wa', dn, dwa, dUtilization }
  if (a.runtimeS != null && b.runtimeS != null && a.runtimeS !== b.runtimeS)
    return { winner: b.runtimeS < a.runtimeS ? 'b' : 'a', reason: 'runtime', dn, dwa, dUtilization }
  return { winner: null, reason: 'tie', dn, dwa, dUtilization }
}
