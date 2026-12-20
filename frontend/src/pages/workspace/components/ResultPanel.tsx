import { useMemo, useState } from 'react'
import { CheckVerdict, ViolationList } from '@/features/layout-check'
import { ExportPanel } from '@/features/layout-export'
import { NotchMeter } from '@/shared/components'
import { fmtArea, fmtInt, fmtPct, fmtSeconds } from '@/shared/lib/format'
import { summarize } from '@/shared/lib/metrics'
import type { Layout } from '@/shared/types/layout'
import type { Instance } from '@/shared/types/problem'
import type { Violation } from '@/shared/types/validation'
import s from './ResultPanel.module.css'

interface Props {
  instance: Instance
  instanceName: string | null
  layout: Layout
  onFocusViolation: (v: Violation) => void
}

/** Scores, check verdict, violations and the submission file for the active layout. */
export function ResultPanel({ instance, instanceName, layout, onFocusViolation }: Props) {
  const summary = useMemo(() => summarize(instance), [instance])
  const [tab, setTab] = useState<'violations' | 'json'>('violations')
  const report = layout.check.state === 'done' ? layout.check.report : null

  return (
    <div className={s.result}>
      <div className={s.resultTop}>
        <NotchMeter value={report?.n ?? 0} bound={summary.gapBound} areaBound={summary.areaBound} />
        <dl className={s.stats}>
          <Stat label="Diện tích vải thừa (WA)" value={report ? `${fmtArea(report.wa)} mm²` : '…'} />
          <Stat label="Tỉ lệ sử dụng vải" value={report ? fmtPct(report.utilization) : '…'} />
          <Stat label="Số mảnh đã đặt" value={fmtInt(layout.placements.length)} />
          <Stat label="Thời gian solver" value={layout.runtimeS != null ? fmtSeconds(layout.runtimeS) : 'Không có'} />
        </dl>
      </div>

      <CheckVerdict check={layout.check} />

      <div className={s.tabs} role="tablist" aria-label="Chi tiết kết quả">
        <button role="tab" aria-selected={tab === 'violations'} onClick={() => setTab('violations')}>
          Vi phạm {report ? `(${report.violations.length})` : ''}
        </button>
        <button role="tab" aria-selected={tab === 'json'} onClick={() => setTab('json')}>
          JSON nộp bài
        </button>
      </div>

      <div role="tabpanel" className={s.tabPanel}>
        {tab === 'violations' ? (
          <ViolationList report={report} onFocus={onFocusViolation} />
        ) : (
          <ExportPanel placements={layout.placements} baseName={instanceName} />
        )}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={s.stat}>
      <dt>{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  )
}
