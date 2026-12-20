import { useState } from 'react'
import type { Layout } from '@/shared/types/layout'
import type { Instance } from '@/shared/types/problem'
import type { AccessoryTemplate, OffcutResult } from '../utils/offcut'
import { fillOffcutsInWorker } from '../worker/offcutClient'

/**
 * Runs the offcut search for one layout and template.
 * A result only belongs to the pair it was computed for: switching either hides it.
 */
export function useOffcutFill(instance: Instance | null, layout: Layout | null, template: AccessoryTemplate) {
  const [computed, setComputed] = useState<{ key: string; result: OffcutResult } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const key = `${layout?.id}:${template.id}`
  const result = computed?.key === key ? computed.result : null

  const run = async () => {
    if (!instance || !layout) return
    setBusy(true)
    setError(null)
    try {
      setComputed({ key, result: await fillOffcutsInWorker(instance, layout.placements, template) })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return { result, busy, error, run }
}
