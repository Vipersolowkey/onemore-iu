import s from './NotchMeter.module.css'

interface Props {
  /** Sets that count. */
  value: number
  /** Proven upper bound. */
  bound: number
  /** Area-only bound, when it differs from `bound`. */
  areaBound?: number
  /** Optional reference value (e.g. the other layout in a comparison). */
  reference?: number
  label?: string
}

/**
 * The number of sets drawn as notches on a pattern edge: one notch per set up to the bound.
 * Filled notches are sets placed; the gap to the bound is visible at a glance.
 */
export function NotchMeter({ value, bound, areaBound, reference, label = 'Số bộ hoàn chỉnh' }: Props) {
  const total = Math.max(bound, value, 1)
  const notches = Array.from({ length: total }, (_, i) => i)
  return (
    <figure className={s.meter} aria-label={`${label}: ${value} trên cận trên ${bound}`}>
      <div className={s.head}>
        <span className={s.value}>
          <span className="num">{value}</span>
          <span className={s.unit}>bộ</span>
        </span>
        <figcaption className={s.caption}>
          {label}
          <span className={s.bound}>
            cận trên <strong className="num">{bound}</strong>
            {areaBound !== undefined && areaBound !== bound && <span className={s.areaBound}> (theo diện tích {areaBound})</span>}
          </span>
        </figcaption>
      </div>
      <div className={s.track} style={{ ['--count' as string]: total }} aria-hidden>
        {notches.map((i) => (
          <span
            key={i}
            className={s.notch}
            data-filled={i < value || undefined}
            data-ref={reference !== undefined && i === reference - 1 ? true : undefined}
          />
        ))}
      </div>
    </figure>
  )
}
