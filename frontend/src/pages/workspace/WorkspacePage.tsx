import { useMemo, useRef, useState } from 'react'
import { CheckBadge } from '@/features/layout-check'
import { LayoutListPanel } from '@/features/layout-list'
import { MarkerCanvas, type MarkerCanvasHandle } from '@/features/layout-viewer'
import { PatternPanel } from '@/features/pattern-input'
import { SolverPanel } from '@/features/solver-job'
import { Segmented } from '@/shared/components'
import { useActiveLayout, useSession } from '@/shared/store/session'
import type { Instance } from '@/shared/types/problem'
import type { Violation } from '@/shared/types/validation'
import { ResultPanel } from './components/ResultPanel'
import s from './WorkspacePage.module.css'

const EMPTY_FABRIC: Instance = { L: 6000, W: 1500, pieces: [] }

const COLOR_BY = [
  { value: 'type', label: 'Màu theo loại mảnh' },
  { value: 'set', label: 'Màu theo bộ' },
] as const

export function WorkspacePage() {
  const instance = useSession((st) => st.instance)
  const instanceName = useSession((st) => st.instanceName)
  const layout = useActiveLayout()
  const canvas = useRef<MarkerCanvasHandle>(null)
  const [colorBy, setColorBy] = useState<'type' | 'set'>('type')
  const [focused, setFocused] = useState<Violation | null>(null)

  const report = layout?.check.state === 'done' ? layout.check.report : null
  const markers = useMemo(
    () =>
      (report?.violations ?? [])
        .filter((v) => v.at && v.kind !== 'incomplete_set')
        .slice(0, 300)
        .map((v) => ({ at: v.at!, label: v.message })),
    [report],
  )

  const focus = (v: Violation) => {
    setFocused(v)
    if (v.at) canvas.current?.focusOn(v.at, 1.2)
  }

  return (
    <div className={s.page}>
      <aside className={s.rail} aria-label="Bảng điều khiển">
        <PatternPanel />
        <SolverPanel />
        <LayoutListPanel renderStatus={(l) => <CheckBadge layout={l} />} />
      </aside>

      <section className={s.stage} aria-label="Sơ đồ">
        {!instance ? (
          <div className={s.emptyStage}>
            <div className={s.emptyCopy}>
              <h1>
                Mỗi tấm vải,
                <br />
                thêm một bộ nữa.
              </h1>
              <p>
                Mở một bộ rập để xem nó trên khổ vải 6000 × 1500 mm, chạy solver, kiểm tra từng khe cắt 1 mm và tải JSON đúng định
                dạng nộp bài.
              </p>
            </div>
            <MarkerCanvas
              instance={EMPTY_FABRIC}
              placements={[]}
              height="min(420px, 46vh, calc(34vw + 80px))"
              ariaLabel="Tấm vải trống 6000 × 1500 mm"
            />
          </div>
        ) : (
          <>
            <div className={s.stageHead}>
              <div>
                <h1 className={s.stageTitle}>{layout ? layout.label : 'Chưa có sơ đồ'}</h1>
                <p className={s.stageSub}>
                  {instanceName}, khổ {instance.L} × {instance.W} mm
                </p>
              </div>
              {layout && (
                <Segmented
                  name="colorBy"
                  legend="Tô màu theo"
                  size="sm"
                  value={colorBy}
                  options={COLOR_BY}
                  onChange={setColorBy}
                />
              )}
            </div>

            <MarkerCanvas
              ref={canvas}
              instance={instance}
              placements={layout?.placements ?? []}
              colorBy={colorBy}
              flagged={report?.flagged}
              markers={focused?.at ? [{ at: focused.at, label: focused.message }] : markers}
              height="min(520px, 44vh, calc(34vw + 80px))"
            />

            {layout ? (
              <ResultPanel instance={instance} instanceName={instanceName} layout={layout} onFocusViolation={focus} />
            ) : (
              <p className={s.stageEmpty}>
                Tấm vải đang trống. Bấm <strong>Chạy solver</strong> ở cột trái, hoặc nạp một file placements.json mà nhóm đã có
                để xem và kiểm tra.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
