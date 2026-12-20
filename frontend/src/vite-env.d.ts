/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" runs the solver API in the browser; anything else uses VITE_API_BASE_URL. */
  readonly VITE_API_MODE?: 'mock' | 'http'
  /** FastAPI origin, e.g. http://localhost:8000. Empty = same origin (dev proxy). */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
