import { useEffect } from 'react'
import { useSession } from '@/shared/store/session'
import { validateInWorker } from '../worker/validateClient'

const inFlight = new Set<string>()

/**
 * Checks every layout that is waiting for a result, wherever it came from (solver job or file).
 * Mounted once at app level; renders nothing.
 */
export function LayoutCheckRunner() {
  const instance = useSession((st) => st.instance)
  const layouts = useSession((st) => st.layouts)
  const setCheck = useSession((st) => st.setCheck)

  useEffect(() => {
    if (!instance) return
    for (const l of layouts) {
      if (l.check.state !== 'running' || inFlight.has(l.id)) continue
      inFlight.add(l.id)
      validateInWorker(instance, l.placements)
        .then((report) => setCheck(l.id, { state: 'done', report }))
        .catch((e: Error) => setCheck(l.id, { state: 'error', message: e.message }))
        .finally(() => inFlight.delete(l.id))
    }
  }, [instance, layouts, setCheck])

  return null
}
