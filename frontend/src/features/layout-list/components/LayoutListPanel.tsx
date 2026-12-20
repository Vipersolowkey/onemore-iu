import clsx from 'clsx'
import { Upload, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Dropzone, ErrorNote, Section } from '@/shared/components'
import { fmtTime } from '@/shared/lib/format'
import { ParseError, parsePlacements } from '@/shared/lib/problemJson'
import { useSession } from '@/shared/store/session'
import type { Layout } from '@/shared/types/layout'
import s from './LayoutListPanel.module.css'

interface Props {
  /** Extra status shown on each row, e.g. the check result. Supplied by the page. */
  renderStatus?: (layout: Layout) => ReactNode
}

/** Rail block: every layout made or imported for the open pattern set. */
export function LayoutListPanel({ renderStatus }: Props) {
  const hasInstance = useSession((st) => !!st.instance)
  const layouts = useSession((st) => st.layouts)
  const activeId = useSession((st) => st.activeId)
  const setActive = useSession((st) => st.setActive)
  const remove = useSession((st) => st.removeLayout)
  const addLayout = useSession((st) => st.addLayout)
  const [importError, setImportError] = useState<string | null>(null)

  if (!hasInstance) return null

  const importFile = async (file: File) => {
    try {
      const { placements } = parsePlacements(await file.text())
      addLayout({ label: file.name, source: 'file', placements })
      setImportError(null)
    } catch (e) {
      setImportError(e instanceof ParseError ? e.message : (e as Error).message)
    }
  }

  return (
    <Section id="layouts-h" title={layouts.length ? `Phương án (${layouts.length})` : 'Phương án'}>
      {layouts.length > 0 && (
        <ul className={s.layouts}>
          {layouts.map((l) => (
            <li key={l.id} className={clsx(l.id === activeId && s.layoutActive)}>
              <button
                type="button"
                className={s.layoutMain}
                onClick={() => setActive(l.id)}
                aria-current={l.id === activeId || undefined}
              >
                <span className={s.layoutLabel}>{l.label}</span>
                <span className={s.layoutMeta}>
                  {l.source === 'job' ? 'Từ solver' : 'Nạp từ file'}, {fmtTime(l.createdAt)}
                </span>
              </button>
              {renderStatus?.(l)}
              <button type="button" className={s.layoutRemove} onClick={() => remove(l.id)} aria-label={`Xoá ${l.label}`}>
                <X />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dropzone onFile={importFile} compact>
        <span className={s.importRow}>
          <Upload aria-hidden />
          Nạp placements.json có sẵn
        </span>
      </Dropzone>
      {importError && <ErrorNote>{importError}</ErrorNote>}
    </Section>
  )
}
