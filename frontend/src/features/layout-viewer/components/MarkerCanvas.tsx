import clsx from 'clsx'
import { Maximize2, Minus, Plus } from 'lucide-react'
import { memo, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { isCirclePlacement, isCircleSpec, type Instance, type Placement, type Point } from '@/shared/types/problem'
import { dyeAt } from '@/shared/lib/palette'
import { Rulers } from './Rulers'
import s from './MarkerCanvas.module.css'
import { useViewport } from '../hooks/useViewport'

export interface Marker {
  at: Point
  label: string
}

export interface OverlayPiece {
  vertices: Point[]
  label: string
}

export interface MarkerCanvasHandle {
  /** Zoom to a point given in fabric coordinates (y up). */
  focusOn(p: Point, k?: number): void
  fit(): void
}

interface Props {
  instance: Instance
  placements: readonly Placement[]
  colorBy?: 'type' | 'set'
  flagged?: readonly number[]
  markers?: readonly Marker[]
  overlay?: readonly OverlayPiece[]
  /** Fade the main layout so the overlay reads first. */
  muted?: boolean
  height?: number | string
  ref?: Ref<MarkerCanvasHandle>
  ariaLabel?: string
}

export function MarkerCanvas({
  instance,
  placements,
  colorBy = 'type',
  flagged = [],
  markers = [],
  overlay = [],
  muted,
  height = '100%',
  ref,
  ariaLabel = 'Sơ đồ giác trên tấm vải',
}: Props) {
  const { L, W } = instance
  const box = useRef<HTMLDivElement>(null)
  const vp = useViewport(box, L, W)
  const { view, size } = vp
  const [hover, setHover] = useState<{ idx: number; x: number; y: number } | null>(null)

  useImperativeHandle(ref, () => ({ focusOn: ([x, y], k) => vp.focus(x, W - y, k), fit: vp.fit }), [vp, W])

  const viewBox = size.w > 0 ? `${view.x} ${view.y} ${size.w / view.k} ${size.h / view.k}` : `0 0 ${L} ${W}`
  const px = 1 / view.k // one screen pixel in world units

  // Grid step that stays readable at any zoom.
  const gridStep = view.k * 100 >= 14 ? 100 : 500

  const hovered = hover ? placements[hover.idx] : null

  return (
    <div
      ref={box}
      className={clsx(s.wrap, muted && s.muted)}
      style={{ height }}
      {...vp.handlers}
      onPointerLeave={() => setHover(null)}
    >
      <svg className={s.svg} viewBox={viewBox} role="img" aria-label={ariaLabel} preserveAspectRatio="xMinYMin meet">
        <defs>
          <pattern id="mc-grid" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
            <path d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`} fill="none" stroke="var(--grid)" strokeWidth={px} />
          </pattern>
          <pattern id="mc-hatch" width={8 * px} height={8 * px} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width={8 * px} height={8 * px} fill="var(--chalk-tint)" />
            <line x1="0" y1="0" x2="0" y2={8 * px} stroke="var(--chalk)" strokeWidth={3 * px} />
          </pattern>
        </defs>

        {/* Selvedge: the finished long edges of the fabric. */}
        <rect x={0} y={-10 * px} width={L} height={6 * px} className={s.selvedge} />
        <rect x={0} y={W + 4 * px} width={L} height={6 * px} className={s.selvedge} />

        <rect x={0} y={0} width={L} height={W} className={s.fabric} />
        <rect x={0} y={0} width={L} height={W} fill="url(#mc-grid)" />

        <PiecesLayer
          instance={instance}
          placements={placements}
          colorBy={colorBy}
          flagged={flagged}
          onHover={(idx, e) => setHover(idx === null ? null : { idx, x: e.clientX, y: e.clientY })}
        />

        {overlay.length > 0 && (
          <g className={s.overlay}>
            {overlay.map((o, i) => (
              <path key={i} d={toPath(o.vertices, W)} fill="url(#mc-hatch)" vectorEffect="non-scaling-stroke">
                <title>{o.label}</title>
              </path>
            ))}
          </g>
        )}

        {markers.map((m, i) => (
          <g key={i} className={s.marker} transform={`translate(${m.at[0]} ${W - m.at[1]})`}>
            <circle r={14 * px} />
            <circle r={3 * px} className={s.markerDot} />
            <title>{m.label}</title>
          </g>
        ))}

        <rect x={0} y={0} width={L} height={W} className={s.edge} vectorEffect="non-scaling-stroke" />
      </svg>

      <Rulers view={view} width={size.w} height={size.h} L={L} W={W} />

      <div className={s.tools} onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => vp.zoom(1.4)} aria-label="Phóng to">
          <Plus />
        </button>
        <button type="button" onClick={() => vp.zoom(1 / 1.4)} aria-label="Thu nhỏ">
          <Minus />
        </button>
        <button type="button" onClick={vp.fit} aria-label="Xem toàn tấm vải">
          <Maximize2 />
        </button>
      </div>

      {hovered && hover && (
        <PieceTip placement={hovered} instance={instance} x={hover.x} y={hover.y} flagged={flagged.includes(hover.idx)} />
      )}
    </div>
  )
}

interface LayerProps {
  instance: Instance
  placements: readonly Placement[]
  colorBy: 'type' | 'set'
  flagged: readonly number[]
  onHover: (idx: number | null, e: React.PointerEvent) => void
}

/** Pieces are memoised so zooming and panning never re-render a thousand paths. */
const PiecesLayer = memo(function PiecesLayer({ instance, placements, colorBy, flagged, onHover }: LayerProps) {
  const { W } = instance
  const typeIndex = useMemo(() => new Map(instance.pieces.map((p, i) => [p.id, i])), [instance])
  const radius = useMemo(() => new Map(instance.pieces.filter(isCircleSpec).map((p) => [p.id, p.radius])), [instance])
  const flaggedSet = useMemo(() => new Set(flagged), [flagged])
  // Hover is tied to the placements it was measured on, so a new layout starts with no highlight.
  const [hover, setHoverState] = useState<{ set: number; src: readonly Placement[] } | null>(null)
  const hoverSet = hover?.src === placements ? hover.set : null
  const setHoverSet = (set: number | null) => setHoverState(set === null ? null : { set, src: placements })

  const shapes = useMemo(
    () =>
      placements.map((p, i) => {
        const dye = dyeAt(colorBy === 'type' ? (typeIndex.get(p.piece_id) ?? 0) : p.set_id - 1)
        const common = {
          'data-i': i,
          'data-set': p.set_id,
          fill: dye.fill,
          stroke: dye.edge,
          className: flaggedSet.has(i) ? s.flagged : undefined,
          vectorEffect: 'non-scaling-stroke' as const,
        }
        if (isCirclePlacement(p)) {
          return <circle key={i} {...common} cx={p.center[0]} cy={W - p.center[1]} r={radius.get(p.piece_id) ?? 1} />
        }
        return <path key={i} {...common} d={toPath(p.vertices, W)} />
      }),
    [placements, colorBy, typeIndex, radius, flaggedSet, W],
  )

  return (
    <g
      className={s.pieces}
      data-dim={hoverSet !== null || undefined}
      onPointerMove={(e) => {
        const t = e.target as SVGElement
        const i = t.dataset.i
        if (i === undefined) return
        const idx = Number(i)
        setHoverSet(placements[idx]?.set_id ?? null)
        onHover(idx, e)
      }}
      onPointerLeave={(e) => {
        setHoverSet(null)
        onHover(null, e)
      }}
    >
      {hoverSet !== null && <style>{`.${s.pieces} [data-set="${hoverSet}"]{opacity:1}`}</style>}
      {shapes}
    </g>
  )
})

function PieceTip({
  placement,
  instance,
  x,
  y,
  flagged,
}: {
  placement: Placement
  instance: Instance
  x: number
  y: number
  flagged: boolean
}) {
  const qty = instance.pieces.find((p) => p.id === placement.piece_id)?.quantity
  return (
    <div className={s.tip} style={{ left: x + 14, top: y + 14 }} role="status">
      <strong>{placement.piece_id}</strong>
      <span>Bộ {placement.set_id}</span>
      {qty !== undefined && <span className={s.tipMuted}>{qty} mảnh mỗi bộ</span>}
      {flagged && <span className={s.tipBad}>Có vi phạm</span>}
    </div>
  )
}

/** SVG path in screen orientation (y down) from fabric coordinates (y up). */
function toPath(pts: readonly Point[], W: number) {
  let d = ''
  for (let i = 0; i < pts.length; i++) d += `${i ? 'L' : 'M'}${pts[i][0]} ${W - pts[i][1]}`
  return d + 'Z'
}
