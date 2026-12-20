import { FileUp } from 'lucide-react'
import { Dropzone, ErrorNote, Section } from '@/shared/components'
import { useLoadInstance } from '../hooks/useLoadInstance'
import { useSamples } from '../hooks/useSamples'
import s from './PatternPanel.module.css'

export function OpenPattern() {
  const loader = useLoadInstance()
  const samples = useSamples()
  return (
    <Section id="open-h" title="Mở bộ rập">
      <Dropzone onFile={loader.fromFile}>
        <FileUp className={s.dropIcon} aria-hidden />
        <span className={s.dropTitle}>Kéo file JSON vào đây</span>
        <span>hoặc bấm để chọn từ máy. Định dạng theo đề: L, W và danh sách pieces.</span>
      </Dropzone>
      {loader.error && <ErrorNote>{loader.error}</ErrorNote>}
      {samples.length > 0 && (
        <div className={s.samples}>
          <h3>Dữ liệu mẫu</h3>
          <ul>
            {samples.map((x) => (
              <li key={x.file}>
                <button type="button" onClick={() => loader.fromSample(x)} disabled={loader.busy}>
                  <span>{x.label}</span>
                  <span className={s.sampleNote}>{x.note}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  )
}
