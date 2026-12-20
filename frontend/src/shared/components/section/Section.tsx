import type { ReactNode } from 'react'
import s from './Section.module.css'

interface Props {
  id: string
  title: string
  actions?: ReactNode
  children: ReactNode
}

/** A titled block in the side rail. */
export function Section({ id, title, actions, children }: Props) {
  return (
    <section className={s.section} aria-labelledby={id}>
      {actions ? (
        <div className={s.head}>
          <h2 id={id}>{title}</h2>
          {actions}
        </div>
      ) : (
        <h2 id={id}>{title}</h2>
      )}
      {children}
    </section>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className={s.hint}>{children}</p>
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className={s.error} role="alert">
      {children}
    </p>
  )
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className={s.empty}>{children}</p>
}
