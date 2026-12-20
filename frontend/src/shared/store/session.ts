import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Layout } from '@/shared/types/layout'
import type { Instance } from '@/shared/types/problem'

export type { Layout }

interface SessionState {
  instance: Instance | null
  instanceName: string | null
  layouts: Layout[]
  activeId: string | null
  /** Pair shown on the comparison screen. */
  compare: [string | null, string | null]
  /** Job currently being followed on the workspace. */
  trackingJobId: string | null

  loadInstance(name: string, instance: Instance): void
  clearInstance(): void
  addLayout(input: Omit<Layout, 'id' | 'createdAt' | 'check'>): string
  setCheck(id: string, check: Layout['check']): void
  removeLayout(id: string): void
  setActive(id: string): void
  setCompare(slot: 0 | 1, id: string | null): void
  setTracking(jobId: string | null): void
}

/**
 * State shared by every screen: the open pattern set and the layouts made for it.
 * Plain state only; checking and solving live in their features.
 */
const uid = () => Math.random().toString(36).slice(2, 10)

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      instance: null,
      instanceName: null,
      layouts: [],
      activeId: null,
      compare: [null, null],
      trackingJobId: null,

      loadInstance(name, instance) {
        set({ instance, instanceName: name, layouts: [], activeId: null, compare: [null, null], trackingJobId: null })
      },
      clearInstance() {
        set({ instance: null, instanceName: null, layouts: [], activeId: null, compare: [null, null], trackingJobId: null })
      },
      addLayout(input) {
        const id = uid()
        const layout: Layout = { ...input, id, createdAt: Date.now(), check: { state: 'running' } }
        set((s) => {
          const layouts = [layout, ...s.layouts]
          const compare: [string | null, string | null] =
            s.compare[0] && !s.compare[1] ? [s.compare[0], id] : [s.layouts[0]?.id ?? null, id]
          return { layouts, activeId: id, compare }
        })
        return id
      },
      removeLayout(id) {
        set((s) => {
          const layouts = s.layouts.filter((l) => l.id !== id)
          return {
            layouts,
            activeId: s.activeId === id ? (layouts[0]?.id ?? null) : s.activeId,
            compare: s.compare.map((c) => (c === id ? null : c)) as [string | null, string | null],
          }
        })
      },
      setCheck: (id, check) => set((s) => ({ layouts: s.layouts.map((l) => (l.id === id ? { ...l, check } : l)) })),
      setActive: (id) => set({ activeId: id }),
      setCompare: (slot, id) =>
        set((s) => {
          const compare = [...s.compare] as [string | null, string | null]
          compare[slot] = id
          return { compare }
        }),
      setTracking: (jobId) => set({ trackingJobId: jobId }),
    }),
    {
      name: 'onemore.session',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Layouts can be several MB; only the input survives a reload.
      partialize: (s) => ({ instance: s.instance, instanceName: s.instanceName }),
    },
  ),
)

export const useActiveLayout = () => useSession((s) => s.layouts.find((l) => l.id === s.activeId) ?? null)
