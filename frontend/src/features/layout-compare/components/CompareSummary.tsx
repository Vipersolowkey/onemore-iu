import { fmtArea, fmtPct, fmtSigned } from '@/shared/lib/format'
import { compareLayouts, type Side } from '../utils/compareLayouts'
import s from './CompareSummary.module.css'

/** Verdict and deltas of B against A; null sides mean the check is still running. */
export function CompareSummary({ a, b }: { a: Side | null; b: Side | null }) {
  if (!a || !b) return <p className={s.delta}>Đang kiểm tra hai phương án…</p>
  const c = compareLayouts(a, b)
  const verdict =
    c.reason === 'wa'
      ? c.winner === 'b'
        ? `B tốt hơn A ${c.dn} bộ.`
        : `A tốt hơn B ${-c.dn} bộ.`
      : c.reason === 'runtime'
        ? `Hai phương án cùng WA. ${c.winner === 'b' ? 'B' : 'A'} chạy nhanh hơn nên xếp trên.`
        : 'Hai phương án cùng WA.'

  return (
    <div className={s.delta} data-tone={c.winner ?? 'even'}>
      <strong>{verdict}</strong>
      <span>B so với A:</span>
      <span className="num">số bộ {fmtSigned(c.dn, String)}</span>
      <span className="num">WA {fmtSigned(c.dwa, (x) => `${fmtArea(x)} mm²`)}</span>
      <span className="num">tỉ lệ sử dụng {fmtSigned(c.dUtilization, (x) => fmtPct(x).replace('%', ' điểm %'))}</span>
    </div>
  )
}
