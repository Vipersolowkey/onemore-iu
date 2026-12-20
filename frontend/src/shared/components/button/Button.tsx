import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import s from './Button.module.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'quiet'
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  busy?: boolean
}

export function Button({ variant = 'secondary', size = 'md', icon, busy, className, children, disabled, ...rest }: Props) {
  return (
    <button
      type="button"
      className={clsx(s.btn, s[variant], s[size], busy && s.busy, className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {icon && (
        <span className={s.icon} aria-hidden>
          {icon}
        </span>
      )}
      {children}
    </button>
  )
}
