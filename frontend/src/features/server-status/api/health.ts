import { request } from '@/shared/api/client'

export interface Health {
  status: 'ok'
  solver_version?: string
}

export const fetchHealth = () => request<Health>('/health')
