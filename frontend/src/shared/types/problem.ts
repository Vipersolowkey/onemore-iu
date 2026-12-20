/**
 * Data contract shared with the solver and the BTC checker.
 * Shapes mirror the official problem statement exactly; do not rename fields.
 */

export type Point = [number, number]

export interface PolygonPieceSpec {
  id: string
  quantity: number
  vertices: Point[]
}

export interface CirclePieceSpec {
  id: string
  quantity: number
  radius: number
}

export type PieceSpec = PolygonPieceSpec | CirclePieceSpec

/** Input file: one pattern set and the fabric it is cut from. */
export interface Instance {
  L: number
  W: number
  pieces: PieceSpec[]
}

export interface PolygonPlacement {
  set_id: number
  piece_id: string
  vertices: Point[]
}

export interface CirclePlacement {
  set_id: number
  piece_id: string
  center: Point
}

export type Placement = PolygonPlacement | CirclePlacement

/** Output file submitted to the checker. */
export interface PlacementsFile {
  placements: Placement[]
}

export const isCircleSpec = (p: PieceSpec): p is CirclePieceSpec => 'radius' in p
export const isCirclePlacement = (p: Placement): p is CirclePlacement => 'center' in p

/** Problem constants from the official statement. */
export const GAP_MM = 1
export const EPS_MM = 1e-6
/** Two WA values closer than this are considered equal. */
export const WA_TIE_MM2 = 0.01
