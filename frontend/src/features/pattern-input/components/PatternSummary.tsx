import { RotateCcw } from 'lucide-react'
import { useMemo } from 'react'
import { Button, Section } from '@/shared/components'
import { fmtArea, fmtInt } from '@/shared/lib/format'
import { pieceArea, summarize } from '@/shared/lib/metrics'
import { dyeAt } from '@/shared/lib/palette'
import { useSession } from '@/shared/store/session'
import { isCircleSpec, type Instance } from '@/shared/types/problem'
import { PieceGlyph } from './PieceGlyph'
import s from './PatternPanel.module.css'

export function PatternSummary({ instance }: { instance: Instance }) {
  const clear = useSession((st) => st.clearInstance)
  const summary = useMemo(() => summarize(instance), [instance])

  return (
    <Section
      id="input-h"
      title="Bộ rập"
      actions={
        <Button size="sm" variant="quiet" icon={<RotateCcw />} onClick={clear}>
          Đổi bộ rập
        </Button>
      }
    >
      <dl className={s.facts}>
        <div>
          <dt>Loại mảnh</dt>
          <dd className="num">{summary.types}</dd>
        </div>
        <div>
          <dt>Mảnh mỗi bộ</dt>
          <dd className="num">{summary.piecesPerSet}</dd>
        </div>
        <div>
          <dt>Diện tích một bộ</dt>
          <dd className="num">{fmtInt(summary.setArea)} mm²</dd>
        </div>
        <div>
          <dt>Cận trên có khe</dt>
          <dd className="num">{summary.gapBound} bộ</dd>
        </div>
      </dl>

      <ul className={s.pieces} aria-label="Các loại mảnh">
        {instance.pieces.map((p, i) => {
          const dye = dyeAt(i)
          return (
            <li key={p.id}>
              <PieceGlyph spec={p} fill={dye.fill} edge={dye.edge} size={34} />
              <span className={s.pieceName}>{p.id}</span>
              <span className={s.pieceMeta}>
                <span className="num">× {p.quantity}</span>
                <span className="num">{isCircleSpec(p) ? `r ${p.radius}` : `${p.vertices.length} đỉnh`}</span>
              </span>
              <span className={`${s.pieceArea} num`} title={`${fmtArea(pieceArea(p))} mm²`}>
                {fmtInt(pieceArea(p))}
              </span>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
