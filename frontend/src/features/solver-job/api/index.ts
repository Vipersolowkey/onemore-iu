import { API_MODE } from '@/shared/config/env'
import { httpJobsApi, type JobsApi } from './jobsApi'
import { mockJobsApi } from './mockJobsApi'

export const jobsApi: JobsApi = API_MODE === 'mock' ? mockJobsApi : httpJobsApi
export type { JobsApi }
export * from './types'
