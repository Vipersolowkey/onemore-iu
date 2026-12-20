import { useEffect, useState } from 'react'
import type { SampleEntry } from './useLoadInstance'

/** Bundled sample inputs listed in public/samples/index.json. */
export function useSamples() {
  const [samples, setSamples] = useState<SampleEntry[]>([])
  useEffect(() => {
    let alive = true
    fetch(`${import.meta.env.BASE_URL}samples/index.json`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: SampleEntry[]) => alive && setSamples(list))
      .catch(() => alive && setSamples([]))
    return () => {
      alive = false
    }
  }, [])
  return samples
}
