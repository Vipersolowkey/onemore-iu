/// <reference lib="webworker" />
import { serveWorker } from '@/shared/lib/worker/createWorkerClient'
import type { Instance, Placement } from '@/shared/types/problem'
import { fillOffcuts, type AccessoryTemplate } from '../utils/offcut'

serveWorker<{ instance: Instance; placements: Placement[]; template: AccessoryTemplate }>(({ instance, placements, template }) =>
  fillOffcuts(instance, placements, template),
)
