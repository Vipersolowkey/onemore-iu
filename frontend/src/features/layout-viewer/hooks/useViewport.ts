import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

/** Visible world window: screen = (world − origin) × k. World y grows downward here. */
export interface View {
  x: number
  y: number
  k: number
}

interface Size {
  w: number
  h: number
}

const MIN_K = 0.02
const MAX_K = 40

/**
 * Zoom and pan for an SVG showing a world rectangle [0, worldW] × [0, worldH].
 * Wheel zooms around the cursor, drag pans, `fit()` frames the whole fabric.
 */
export function useViewport(
  ref: RefObject<HTMLElement | null>,
  worldW: number,
  worldH: number,
  pad = { x: 40, top: 44, bottom: 28 },
) {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.1 })
  const fitted = useRef(false)
  const drag = useRef<{ px: number; py: number; vx: number; vy: number } | null>(null)

  const computeFit = useCallback(
    (s: Size): View => {
      const k = Math.min((s.w - pad.x * 2) / worldW, (s.h - pad.top - pad.bottom) / worldH)
      const kk = Math.max(MIN_K, k)
      return {
        k: kk,
        x: -(s.w / kk - worldW) / 2,
        y: -(pad.top + (s.h - pad.top - pad.bottom - worldH * kk) / 2) / kk,
      }
    },
    [worldW, worldH, pad.x, pad.top, pad.bottom],
  )

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const s = { w: entry.contentRect.width, h: entry.contentRect.height }
      setSize(s)
      if (!fitted.current && s.w > 0) {
        fitted.current = true
        setView(computeFit(s))
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, computeFit])

  // Refit when the fabric size changes (state derived from the previous render, no effect needed).
  const [world, setWorld] = useState(`${worldW}x${worldH}`)
  if (world !== `${worldW}x${worldH}`) {
    setWorld(`${worldW}x${worldH}`)
    if (size.w > 0) setView(computeFit(size))
  }

  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor))
      const wx = v.x + sx / v.k
      const wy = v.y + sy / v.k
      return { k, x: wx - sx / k, y: wy - sy / k }
    })
  }, [])

  // Native wheel listener so preventDefault works (React's is passive).
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ref, zoomAt])

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, vx: view.x, vy: view.y }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    setView((v) => ({ ...v, x: d.vx - (e.clientX - d.px) / v.k, y: d.vy - (e.clientY - d.py) / v.k }))
  }
  const onPointerUp = () => {
    drag.current = null
  }

  const fit = useCallback(() => setView(computeFit(size)), [computeFit, size])
  const zoom = useCallback((factor: number) => zoomAt(factor, size.w / 2, size.h / 2), [zoomAt, size])

  /** Center on a world point (y-down) at a given scale. */
  const focus = useCallback(
    (wx: number, wy: number, k = 1.6) => setView({ k, x: wx - size.w / 2 / k, y: wy - size.h / 2 / k }),
    [size],
  )

  return {
    size,
    view,
    fit,
    zoom,
    focus,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onDoubleClick: fit },
  }
}
