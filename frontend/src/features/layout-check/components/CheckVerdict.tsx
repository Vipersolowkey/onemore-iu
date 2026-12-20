import { fmtSeconds } from '@/shared/lib/format'
import type { LayoutCheck } from '@/shared/types/layout'
import s from './LayoutCheck.module.css'

/** One sentence that says whether the layout passes, and what it costs if not. */
export function CheckVerdict({ check }: { check: LayoutCheck }) {
  if (check.state === 'running')
    return (
      <p className={s.verdict} data-tone="wait">
        Đang kiểm tra hình học trên trình duyệt…
      </p>
    )
  if (check.state === 'error')
    return (
      <p className={s.verdict} data-tone="bad">
        Không kiểm tra được: {check.message}
      </p>
    )
  const r = check.report
  if (r.valid)
    return (
      <p className={s.verdict} data-tone="ok">
        Hợp lệ theo quy tắc của đề: {r.n} bộ đủ định mức, mọi khe ≥ 1 mm, không mảnh nào ra ngoài vải. Kiểm tra mất{' '}
        {fmtSeconds(r.durationMs / 1000)}. Kết quả chính thức vẫn do checker BTC quyết định.
      </p>
    )
  return (
    <p className={s.verdict} data-tone="bad">
      {r.violations.length} vi phạm ảnh hưởng {r.setsSubmitted - r.n}/{r.setsSubmitted} bộ. Chỉ {r.n} bộ không có lỗi được tính.
      Bấm vào từng dòng để xem vị trí trên tấm vải.
    </p>
  )
}
