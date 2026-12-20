import { API_MODE } from '@/shared/config/env'
import { useHealth } from '../hooks/useHealth'
import s from './ServerStatus.module.css'

/** Header indicator: is the FastAPI backend reachable, or are we running the in-browser mock? */
export function ServerStatus() {
  const health = useHealth()
  if (API_MODE === 'mock') {
    return (
      <span className={s.status} data-tone="mock" title="VITE_API_MODE=mock: chạy giả lập trong trình duyệt">
        <span className={s.dot} />
        Chế độ giả lập
      </span>
    )
  }
  const tone = health.isSuccess ? 'ok' : health.isLoading ? 'wait' : 'down'
  const text = health.isSuccess
    ? `Máy chủ sẵn sàng${health.data.solver_version ? `, solver ${health.data.solver_version}` : ''}`
    : health.isLoading
      ? 'Đang kết nối máy chủ'
      : 'Mất kết nối máy chủ'
  return (
    <span className={s.status} data-tone={tone} role="status">
      <span className={s.dot} />
      {text}
    </span>
  )
}
