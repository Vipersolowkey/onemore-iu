import { useState } from 'react'
import { ParseError, parseInstance } from '@/shared/lib/problemJson'
import { useSession } from '@/shared/store/session'

export interface SampleEntry {
  file: string
  label: string
  note: string
}

/** Loads an input file (upload or bundled sample) into the session with readable errors. */
export function useLoadInstance() {
  const load = useSession((s) => s.loadInstance)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const fromText = (name: string, text: string) => {
    try {
      load(name, parseInstance(text))
      setError(null)
      return true
    } catch (e) {
      setError(e instanceof ParseError ? e.message : `Không đọc được file: ${(e as Error).message}`)
      return false
    }
  }

  const fromFile = async (file: File) => {
    setBusy(true)
    try {
      return fromText(file.name, await file.text())
    } finally {
      setBusy(false)
    }
  }

  const fromSample = async (entry: SampleEntry) => {
    setBusy(true)
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}samples/${entry.file}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return fromText(entry.file, await res.text())
    } catch (e) {
      setError(`Không tải được mẫu ${entry.label}: ${(e as Error).message}`)
      return false
    } finally {
      setBusy(false)
    }
  }

  return { fromFile, fromSample, error, busy, clearError: () => setError(null) }
}
