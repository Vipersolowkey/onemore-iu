import '@fontsource-variable/archivo/wdth.css'
import '@/shared/styles/tokens.css'
import '@/shared/styles/base.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
