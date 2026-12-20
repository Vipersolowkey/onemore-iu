import type { Layout } from '@/shared/types/layout'
import s from './CheckBadge.module.css'

/** Short check status of a layout: sets counted, or why it is not ready. */
export function CheckBadge({ layout }: { layout: Layout }) {
  const c = layout.check
  if (c.state === 'running')
    return (
      <span className={s.badge} data-tone="wait">
        Đang kiểm
      </span>
    )
  if (c.state === 'error')
    return (
      <span className={s.badge} data-tone="bad">
        Lỗi kiểm
      </span>
    )
  return (
    <span className={s.badge} data-tone={c.report.valid ? 'ok' : 'bad'}>
      <span className="num">{c.report.n}</span> bộ
    </span>
  )
}
