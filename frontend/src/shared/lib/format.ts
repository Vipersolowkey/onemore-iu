const nf = (max: number, min = 0) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: max, minimumFractionDigits: min })

const int = nf(0)
const area = nf(3, 3)
const pct = nf(2, 2)

export const fmtInt = (n: number) => int.format(n)
/** mm² with three decimals, the precision the BTC checker displays. */
export const fmtArea = (n: number) => area.format(n)
export const fmtAreaShort = (n: number) => (n >= 1e6 ? `${nf(2, 2).format(n / 1e6)} m²` : `${int.format(n)} mm²`)
export const fmtPct = (ratio: number) => `${pct.format(ratio * 100)}%`
export const fmtSeconds = (s: number) => (s < 1 ? `${int.format(s * 1000)} ms` : `${nf(1, 1).format(s)} s`)
export const fmtMm = (n: number) => `${nf(1).format(n)} mm`

export function fmtSigned(n: number, f: (n: number) => string) {
  if (n === 0) return f(0)
  return `${n > 0 ? '+' : '−'}${f(Math.abs(n))}`
}

export const fmtTime = (ts: number | string) =>
  new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
