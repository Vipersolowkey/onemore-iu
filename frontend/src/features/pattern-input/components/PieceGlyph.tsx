import { useMemo } from 'react'
import { bbox, bestAxisRotation, rotate } from '@/shared/lib/geometry/polygon'
import { isCircleSpec, type PieceSpec } from '@/shared/types/problem'

interface Props {
  spec: PieceSpec
  fill: string
  edge: string
  size?: number
}

/** Small drawing of a pattern piece, turned to its tightest axis so thumbnails read well. */
export function PieceGlyph({ spec, fill, edge, size = 40 }: Props) {
  const d = useMemo(() => {
    if (isCircleSpec(spec)) return null
    let pts = rotate(spec.vertices, bestAxisRotation(spec.vertices))
    let b = bbox(pts)
    if (b.maxX - b.minX < b.maxY - b.minY) {
      pts = rotate(pts, Math.PI / 2)
      b = bbox(pts)
    }
    const w = b.maxX - b.minX
    const h = b.maxY - b.minY
    const k = (size - 4) / Math.max(w, h)
    const ox = (size - w * k) / 2
    const oy = (size - h * k) / 2
    // Flip y: the problem uses y-up.
    return (
      pts
        .map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + (x - b.minX) * k).toFixed(2)} ${(size - oy - (y - b.minY) * k).toFixed(2)}`)
        .join('') + 'Z'
    )
  }, [spec, size])

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {d ? (
        <path d={d} fill={fill} stroke={edge} strokeWidth={1} strokeLinejoin="round" />
      ) : (
        <circle cx={size / 2} cy={size / 2} r={size / 2 - 2} fill={fill} stroke={edge} strokeWidth={1} />
      )}
    </svg>
  )
}
