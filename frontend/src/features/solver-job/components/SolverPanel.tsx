import { Play } from 'lucide-react'
import { useState } from 'react'
import { Button, ErrorNote, Hint, Section, Segmented } from '@/shared/components'
import { useSession } from '@/shared/store/session'
import type { SolveMode } from '../api'
import { useCreateJob } from '../hooks/useJobs'
import { JobProgress } from './JobProgress'
import s from './SolverPanel.module.css'

const MODES = [
  { value: 'optimized', label: 'Tối ưu', title: 'Dùng toàn bộ thời gian cho phép để tìm thêm bộ.' },
  { value: 'baseline', label: 'Cơ sở', title: 'Chạy nhanh một cấu hình để làm mốc so sánh.' },
] as const satisfies readonly { value: SolveMode; label: string; title: string }[]

/** Rail block: send the open pattern set to the solver and follow the job. */
export function SolverPanel() {
  const instance = useSession((st) => st.instance)
  const instanceName = useSession((st) => st.instanceName)
  const tracking = useSession((st) => st.trackingJobId)
  const setTracking = useSession((st) => st.setTracking)
  const [mode, setMode] = useState<SolveMode>('optimized')
  const [limit, setLimit] = useState(60)
  const create = useCreateJob()

  if (!instance) return null

  const run = () =>
    create.mutate(
      { instance, mode, time_limit_s: limit, label: instanceName ?? undefined },
      { onSuccess: (job) => setTracking(job.job_id) },
    )

  return (
    <Section id="run-h" title="Tạo sơ đồ">
      <Segmented name="mode" legend="Chế độ chạy" value={mode} options={MODES} onChange={setMode} />
      <Hint>{MODES.find((m) => m.value === mode)!.title}</Hint>

      <label className={s.range}>
        <span>
          Thời gian tối đa <strong className="num">{limit} s</strong>
        </span>
        <input type="range" min={5} max={120} step={5} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
        <span className={s.rangeScale} aria-hidden>
          <span>5 s</span>
          <span>giới hạn đề 120 s</span>
        </span>
      </label>

      <Button variant="primary" size="lg" icon={<Play />} onClick={run} busy={create.isPending} disabled={!!tracking}>
        {tracking ? 'Đang chạy…' : 'Chạy solver'}
      </Button>
      {create.isError && <ErrorNote>{(create.error as Error).message}</ErrorNote>}

      {tracking && <JobProgress jobId={tracking} limit={limit} onDone={() => setTracking(null)} />}
    </Section>
  )
}
