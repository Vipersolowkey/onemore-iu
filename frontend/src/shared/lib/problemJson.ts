import type { Instance, PieceSpec, Placement, PlacementsFile, Point } from '@/shared/types/problem'

export class ParseError extends Error {}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isPoint = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1])

function readJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch (e) {
    throw new ParseError(`File không phải JSON hợp lệ: ${(e as Error).message}`)
  }
}

/** Parse and check an input file against the format in the problem statement. */
export function parseInstance(text: string): Instance {
  const raw = readJson(text) as Record<string, unknown>
  if (!raw || typeof raw !== 'object') throw new ParseError('Thiếu đối tượng gốc { L, W, pieces }.')
  const { L, W, pieces } = raw
  if (!isNum(L) || !isNum(W) || L <= 0 || W <= 0) throw new ParseError('L và W phải là số dương.')
  if (!Array.isArray(pieces) || pieces.length === 0) throw new ParseError('Danh sách pieces đang trống.')

  const seen = new Set<string>()
  const out: PieceSpec[] = pieces.map((p: Record<string, unknown>, i: number) => {
    const where = `Mảnh thứ ${i + 1}`
    if (typeof p?.id !== 'string' || !p.id) throw new ParseError(`${where} thiếu id.`)
    if (seen.has(p.id)) throw new ParseError(`id "${p.id}" bị trùng.`)
    seen.add(p.id)
    if (!Number.isInteger(p.quantity) || (p.quantity as number) < 1)
      throw new ParseError(`"${p.id}": quantity phải là số nguyên ≥ 1.`)
    if ('radius' in p) {
      if (!isNum(p.radius) || p.radius < 1) throw new ParseError(`"${p.id}": radius phải ≥ 1.`)
      return { id: p.id, quantity: p.quantity as number, radius: p.radius }
    }
    const v = p.vertices
    if (!Array.isArray(v) || v.length < 3 || !v.every(isPoint)) throw new ParseError(`"${p.id}": cần ít nhất 3 đỉnh dạng [x, y].`)
    return { id: p.id, quantity: p.quantity as number, vertices: v as Point[] }
  })
  return { L, W, pieces: out }
}

/** Parse a placements file. Accepts { placements: [...] } or a bare array. */
export function parsePlacements(text: string): PlacementsFile {
  const raw = readJson(text) as unknown
  const list = Array.isArray(raw) ? raw : (raw as { placements?: unknown })?.placements
  if (!Array.isArray(list)) throw new ParseError('Không tìm thấy mảng "placements".')
  const placements: Placement[] = list.map((p: Record<string, unknown>, i: number) => {
    const where = `Placement thứ ${i + 1}`
    if (!Number.isInteger(p?.set_id)) throw new ParseError(`${where}: set_id phải là số nguyên.`)
    if (typeof p.piece_id !== 'string') throw new ParseError(`${where}: thiếu piece_id.`)
    if (isPoint(p.center)) return { set_id: p.set_id as number, piece_id: p.piece_id, center: p.center }
    if (Array.isArray(p.vertices) && p.vertices.every(isPoint))
      return { set_id: p.set_id as number, piece_id: p.piece_id, vertices: p.vertices as Point[] }
    throw new ParseError(`${where}: cần "vertices" hoặc "center".`)
  })
  return { placements }
}

/** Serialize with ≥ 9 decimals, as the statement recommends. */
export function serializePlacements(file: PlacementsFile, decimals = 9): string {
  const f = (n: number) => Number(n.toFixed(decimals))
  const rows = file.placements.map((p) =>
    'center' in p
      ? JSON.stringify({ set_id: p.set_id, piece_id: p.piece_id, center: [f(p.center[0]), f(p.center[1])] })
      : JSON.stringify({ set_id: p.set_id, piece_id: p.piece_id, vertices: p.vertices.map(([x, y]) => [f(x), f(y)]) }),
  )
  return `{"placements": [\n${rows.map((r) => ` ${r}`).join(',\n')}\n]}\n`
}
