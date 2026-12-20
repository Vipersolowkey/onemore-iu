import clsx from 'clsx'
import { useId, useRef, useState, type ReactNode } from 'react'
import s from './Dropzone.module.css'

interface Props {
  onFile: (file: File) => void
  accept?: string
  children: ReactNode
  compact?: boolean
}

export function Dropzone({ onFile, accept = '.json,application/json', children, compact }: Props) {
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  return (
    <label
      htmlFor={id}
      className={clsx(s.zone, compact && s.compact, over && s.over)}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const f = e.dataTransfer.files[0]
        if (f) onFile(f)
      }}
    >
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        className="visually-hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
      {children}
    </label>
  )
}
