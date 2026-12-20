import { Download } from 'lucide-react'
import { Button } from '@/shared/components'
import { downloadText } from '@/shared/lib/file'
import { fmtInt, fmtPct, fmtSeconds } from '@/shared/lib/format'
import type { AccessoryTemplate, OffcutResult } from '../utils/offcut'
import s from './OffcutSummary.module.css'

interface Props {
  result: OffcutResult
  template: AccessoryTemplate
  fabricArea: number
}

export function OffcutSummary({ result, template, fabricArea }: Props) {
  const name = template.name.toLowerCase()
  return (
    <div className={s.result} aria-live="polite">
      {result.products > 0 ? (
        <p className={s.headline}>
          <span className="num">{result.products}</span> {name} từ phần vải dư
        </p>
      ) : (
        <p className={s.headline}>Phần vải dư không đủ chỗ cho {name}.</p>
      )}
      <dl className={s.stats}>
        <div>
          <dt>Chi tiết đã đặt</dt>
          <dd className="num">{fmtInt(result.pieces.length)}</dd>
        </div>
        <div>
          <dt>Diện tích dùng thêm</dt>
          <dd className="num">{fmtInt(result.addedArea)} mm²</dd>
        </div>
        <div>
          <dt>So với tấm vải</dt>
          <dd className="num">{fmtPct(result.addedArea / fabricArea)}</dd>
        </div>
        <div>
          <dt>Thời gian tính</dt>
          <dd className="num">{fmtSeconds(result.durationMs / 1000)}</dd>
        </div>
      </dl>
      {result.products > 0 && (
        <Button
          icon={<Download />}
          onClick={() =>
            downloadText(
              `one-more-life.${template.id}.json`,
              JSON.stringify({ template: template.id, products: result.products, pieces: result.pieces }, null, 1),
            )
          }
        >
          Tải vị trí phụ kiện
        </Button>
      )}
      <p className={s.note}>Đây là kiểm tra hình học. Chất liệu, canh sợi và đường may cần thợ xác nhận trước khi cắt thật.</p>
    </div>
  )
}
