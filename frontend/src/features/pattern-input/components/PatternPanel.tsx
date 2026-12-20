import { useSession } from '@/shared/store/session'
import { OpenPattern } from './OpenPattern'
import { PatternSummary } from './PatternSummary'

/** Rail block: open a pattern set, or describe the one that is open. */
export function PatternPanel() {
  const instance = useSession((st) => st.instance)
  return instance ? <PatternSummary instance={instance} /> : <OpenPattern />
}
