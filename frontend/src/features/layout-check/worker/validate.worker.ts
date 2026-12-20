/// <reference lib="webworker" />
import { serveWorker } from '@/shared/lib/worker/createWorkerClient'
import type { Instance, Placement } from '@/shared/types/problem'
import { validateLayout } from '../utils/validate'

serveWorker<{ instance: Instance; placements: Placement[] }>(({ instance, placements }) => validateLayout(instance, placements))
