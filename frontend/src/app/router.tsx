import { createBrowserRouter } from 'react-router-dom'
import { ComparePage } from '@/pages/compare'
import { OffcutPage } from '@/pages/offcut'
import { WorkspacePage } from '@/pages/workspace'
import { AppShell } from './layout/AppShell'
import { NotFound } from './layout/NotFound'

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <WorkspacePage /> },
      { path: 'so-sanh', element: <ComparePage /> },
      { path: 'vai-du', element: <OffcutPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])
