/** Run the solver on the open pattern set (backend or in-browser mock) and follow the job. */
export { SolverPanel } from './components/SolverPanel'
export { jobsApi, type CreateJobRequest, type Job, type JobStatus, type SolveMode } from './api'
export { useJob, useJobList, useCreateJob } from './hooks/useJobs'
