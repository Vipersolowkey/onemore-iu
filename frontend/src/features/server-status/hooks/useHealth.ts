import { useQuery } from '@tanstack/react-query'
import { API_MODE } from '@/shared/config/env'
import { fetchHealth } from '../api/health'

/** Polls GET /health every 15 s. Disabled in mock mode, where there is no server to ask. */
export const useHealth = () =>
  useQuery({ queryKey: ['health'], queryFn: fetchHealth, refetchInterval: 15_000, retry: false, enabled: API_MODE === 'http' })
