import { EmptyNote, Hint } from '@/shared/components'
import type { ValidationReport, Violation, ViolationKind } from '@/shared/types/validation'
import s from './LayoutCheck.module.css'

const KIND_LABEL: Record<ViolationKind, string> = {
  gap: 'Khe cắt',
  out_of_bounds: 'Ngoài tấm vải',
  deformed: 'Sai hình',
  shape_mismatch: 'Sai đỉnh',
  incomplete_set: 'Thiếu định mức',
  unknown_piece: 'Lạ',
}

const LIMIT = 200

interface Props {
  report: ValidationReport | null
  onFocus: (v: Violation) => void
}

export function ViolationList({ report, onFocus }: Props) {
  if (!report) return <EmptyNote>Đang chờ kết quả kiểm tra.</EmptyNote>
  if (report.violations.length === 0) return <EmptyNote>Không có vi phạm nào.</EmptyNote>
  const shown = report.violations.slice(0, LIMIT)
  return (
    <>
      <ol className={s.violations}>
        {shown.map((v, i) => (
          <li key={i}>
            <button type="button" onClick={() => onFocus(v)} disabled={!v.at}>
              <span className={s.kind} data-kind={v.kind}>
                {KIND_LABEL[v.kind]}
              </span>
              <span>{v.message}</span>
            </button>
          </li>
        ))}
      </ol>
      {report.violations.length > shown.length && (
        <Hint>
          Đang hiện {LIMIT} trên {report.violations.length} vi phạm.
        </Hint>
      )}
    </>
  )
}
