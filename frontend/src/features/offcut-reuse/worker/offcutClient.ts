import { createWorkerClient } from '@/shared/lib/worker/createWorkerClient'
import type { Instance, Placement } from '@/shared/types/problem'
import type { AccessoryTemplate, OffcutResult } from '../utils/offcut'

const call = createWorkerClient<{ instance: Instance; placements: Placement[]; template: AccessoryTemplate }>(
  () => new Worker(new URL('./offcut.worker.ts', import.meta.url), { type: 'module' }),
)

/** Raster search for accessory pieces runs off the main thread (a few hundred ms on a full layout). */
export const fillOffcutsInWorker = (instance: Instance, placements: Placement[], template: AccessoryTemplate) =>
  call<OffcutResult>({ instance, placements, template })
