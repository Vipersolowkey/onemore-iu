import { createWorkerClient } from '@/shared/lib/worker/createWorkerClient'
import type { Instance, Placement } from '@/shared/types/problem'
import type { ValidationReport } from '@/shared/types/validation'

const call = createWorkerClient<{ instance: Instance; placements: Placement[] }>(
  () => new Worker(new URL('./validate.worker.ts', import.meta.url), { type: 'module' }),
)

/** Runs the in-browser checker off the main thread. */
export const validateInWorker = (instance: Instance, placements: Placement[]) => call<ValidationReport>({ instance, placements })
