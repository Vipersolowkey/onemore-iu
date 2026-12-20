import { ACCESSORY_TEMPLATES } from '../utils/offcut'
import s from './TemplatePicker.module.css'

export function TemplatePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <fieldset className={s.templates}>
      <legend>Mẫu phụ kiện</legend>
      {ACCESSORY_TEMPLATES.map((t) => (
        <label key={t.id} data-checked={t.id === value || undefined}>
          <input type="radio" name="tpl" checked={t.id === value} onChange={() => onChange(t.id)} />
          <span className={s.tplName}>{t.name}</span>
          <span className={s.tplDesc}>{t.description}</span>
        </label>
      ))}
    </fieldset>
  )
}
