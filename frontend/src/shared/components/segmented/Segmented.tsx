import clsx from 'clsx'
import s from './Segmented.module.css'

interface Option<T extends string> {
  value: T
  label: string
  title?: string
}

interface Props<T extends string> {
  name: string
  legend: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
}

/** Radio group drawn as a segmented control; keyboard behaviour comes from the native radios. */
export function Segmented<T extends string>({ name, legend, value, options, onChange, size = 'md' }: Props<T>) {
  return (
    <fieldset className={clsx(s.group, size === 'sm' && s.sm)}>
      <legend className="visually-hidden">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} data-checked={value === o.value || undefined} title={o.title}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}
