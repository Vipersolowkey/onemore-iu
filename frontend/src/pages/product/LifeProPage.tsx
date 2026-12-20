import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession, useActiveLayout } from '@/shared/store/session'
import { MarkerCanvas } from '@/features/layout-viewer'
import { createWorkerClient } from '@/shared/lib/worker/createWorkerClient'
import { downloadText } from '@/shared/lib/file'
import type { ProRequest, ProResult } from './pro.worker'
import s from './Product.module.css'
const call = createWorkerClient<ProRequest>(() => new Worker(new URL('./pro.worker.ts', import.meta.url), { type: 'module' }))
export function LifeProPage() {
  const instance = useSession((st) => st.instance),
    layout = useActiveLayout()
  const [objective, setObjective] = useState<'area' | 'products'>('area'),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<{ key: string; data: ProResult } | null>(null),
    [error, setError] = useState('')
  const key = layout?.id + ':' + objective,
    data = result?.key === key ? result.data : null
  if (!instance || !layout)
    return (
      <div className={s.page}>
        <h1>ONE MORE LIFE Pro</h1>
        <p>Cần sơ đồ chính hợp lệ.</p>
        <Link to="/">Về bàn giác</Link>
      </div>
    )
  const valid = layout.check.state === 'done' && layout.check.report.valid
  async function run() {
    if (!instance || !layout || !valid) return
    setBusy(true)
    setError('')
    try {
      setResult({ key, data: await call<ProResult>({ instance, placements: layout.placements, objective }) })
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={s.page}>
      <h1>ONE MORE LIFE Pro</h1>
      <p>Thử sáu thứ tự phối hợp mẫu phụ kiện, giữ nguyên sơ đồ chính.</p>
      <div className={s.actions}>
        <label>
          Mục tiêu
          <select value={objective} onChange={(e) => setObjective(e.target.value as 'area' | 'products')}>
            <option value="area">Diện tích tận dụng</option>
            <option value="products">Số phụ kiện hoàn chỉnh</option>
          </select>
        </label>
        <button disabled={!valid || busy} onClick={run}>
          {busy ? 'Đang thử tổ hợp…' : 'Tìm tổ hợp phụ kiện'}
        </button>
      </div>
      {!valid && <p>Sơ đồ cần qua kiểm tra nội bộ.</p>}
      {error && <p role="alert">{error}</p>}
      <MarkerCanvas instance={instance} placements={layout.placements} overlay={data?.pieces} muted={!!data} height="400px" />
      {data && (
        <section className={s.card}>
          <h2>Phương án tốt nhất đã thử</h2>
          <div className={s.stats}>
            {Object.entries(data.counts).map(([name, count]) => (
              <div className={s.stat} key={name}>
                {name}
                <strong>{count}</strong>
              </div>
            ))}
            <div className={s.stat}>
              Diện tích thêm<strong>{data.area.toLocaleString('vi-VN')} mm²</strong>
            </div>
          </div>
          <button onClick={() => downloadText('life-pro.json', JSON.stringify(data, null, 2))}>Tải rập phụ kiện</button>
          <p className={s.note}>Rập phụ kiện tách khỏi JSON thi. Kết quả heuristic, cần xác nhận vật liệu và khả năng may.</p>
        </section>
      )}
    </div>
  )
}
