import type { View } from '../hooks/useViewport'
import s from './MarkerCanvas.module.css'

const STEPS = [10, 20, 50, 100, 200, 250, 500, 1000, 2000]

interface Props {
  view: View
  width: number
  height: number
  L: number
  W: number
}

/** Millimetre rulers drawn in screen space so ticks and labels stay crisp at every zoom. */
export function Rulers({ view, width, height, L, W }: Props) {
  if (width === 0) return null
  const major = STEPS.find((st) => st * view.k >= 64) ?? 5000
  const minor = major / (major % 4 === 0 || major === 100 || major === 1000 ? 4 : 5)

  const sx = (x: number) => (x - view.x) * view.k
  const sy = (y: number) => (y - view.y) * view.k

  const top = Math.max(0, sy(0) - 34)
  const left = Math.max(0, sx(0) - 34)

  const xTicks: { x: number; v: number; major: boolean }[] = []
  const x0 = Math.max(0, Math.floor(view.x / minor) * minor)
  const x1 = Math.min(L, view.x + width / view.k)
  for (let v = x0; v <= x1 + 1e-9; v += minor) xTicks.push({ x: sx(v), v, major: Math.abs(v % major) < 1e-9 })
  const last = xTicks.at(-1)
  if (last && L - last.v > minor * 0.25 && sx(L) <= width) xTicks.push({ x: sx(L), v: L, major: true })

  const yTicks: { y: number; v: number; major: boolean }[] = []
  for (let v = 0; v <= W + 1e-9; v += minor) {
    const yy = sy(W - v)
    if (yy >= -2 && yy <= height + 2) yTicks.push({ y: yy, v, major: Math.abs(v % major) < 1e-9 })
  }

  return (
    <svg className={s.rulers} width={width} height={height} aria-hidden>
      <g transform={`translate(0 ${top})`}>
        {xTicks.map((t) => (
          <g key={`x${t.v}`} transform={`translate(${t.x} 0)`}>
            <line y1={t.major ? 8 : 14} y2={18} />
            {t.major && (
              <text x={3} y={10}>
                {t.v}
              </text>
            )}
          </g>
        ))}
        <text className={s.unit} x={Math.min(width - 6, sx(L))} y={10} textAnchor="end" dx={-4} dy={-8}>
          mm
        </text>
      </g>
      <g transform={`translate(${left} 0)`}>
        {yTicks.map((t) => (
          <g key={`y${t.v}`} transform={`translate(0 ${t.y})`}>
            <line x1={t.major ? 8 : 14} x2={20} />
            {t.major && t.v > 0 && (
              <text x={2} y={-3}>
                {t.v}
              </text>
            )}
          </g>
        ))}
      </g>
    </svg>
  )
}
