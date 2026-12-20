import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Button, ErrorNote, Hint } from '@/shared/components'
import { fmtSeconds } from '@/shared/lib/format'
import { useSession } from '@/shared/store/session'
import { jobsApi } from '../api'
import { jobKeys, useJob } from '../hooks/useJobs'
import s from './SolverPanel.module.css'

const STATUS_TEXT = {
  queued: 'Đang chờ trong hàng đợi',
  running: 'Solver đang xếp',
  succeeded: 'Xong, đang tải sơ đồ',
  failed: 'Job thất bại',
} as const

/** Follows one job; when it succeeds, its placements become a new layout in the session. */
export function JobProgress({ jobId, limit, onDone }: { jobId: string; limit: number; onDone: () => void }) {
  const { data: job, error } = useJob(jobId)
  const addLayout = useSession((st) => st.addLayout)
  const qc = useQueryClient()
  const fetched = useRef(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const t0 = Date.now()
    const id = setInterval(() => setElapsed((Date.now() - t0) / 1000), 250)
    return () => clearInterval(id)
  }, [jobId])

  useEffect(() => {
    if (!job || fetched.current || job.status !== 'succeeded') return
    fetched.current = true
    jobsApi
      .getPlacements(jobId)
      .then(({ placements }) => {
        addLayout({
          label: `${job.mode === 'baseline' ? 'Cơ sở' : 'Tối ưu'} (job ${jobId.slice(-6)})`,
          source: 'job',
          jobId,
          mode: job.mode,
          runtimeS: job.metrics?.runtime_s,
          placements,
        })
        qc.invalidateQueries({ queryKey: jobKeys.all })
      })
      .finally(onDone)
  }, [job, jobId, addLayout, onDone, qc])

  const status = error ? 'failed' : (job?.status ?? 'queued')
  const progress = job?.progress ?? Math.min(0.95, elapsed / limit)

  return (
    <div className={s.job} data-status={status} role="status" aria-live="polite">
      <div className={s.jobHead}>
        <span>{STATUS_TEXT[status]}</span>
        <span className="num">{fmtSeconds(elapsed)}</span>
      </div>
      <div className={s.thread} aria-hidden>
        <span style={{ transform: `scaleX(${status === 'failed' ? 1 : progress})` }} />
      </div>
      {job?.best_n != null && status === 'running' && (
        <Hint>
          Tốt nhất hiện tại: <strong className="num">{job.best_n} bộ</strong>
        </Hint>
      )}
      {status === 'failed' && (
        <>
          <ErrorNote>{job?.error ?? (error as Error)?.message ?? 'Không rõ nguyên nhân.'}</ErrorNote>
          <Button size="sm" onClick={onDone}>
            Đóng
          </Button>
        </>
      )}
    </div>
  )
}
