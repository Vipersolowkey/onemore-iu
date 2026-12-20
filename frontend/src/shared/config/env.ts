/** Runtime configuration read once from Vite env variables (see .env.example). */
export const API_MODE: 'mock' | 'http' = import.meta.env.VITE_API_MODE === 'mock' ? 'mock' : 'http'

/** FastAPI origin. Empty means same origin, which the dev proxy forwards to the backend. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
