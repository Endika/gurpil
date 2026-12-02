/**
 * Pure ground-profile rules shared by the terrain and scenery builders: where
 * the ground is at a given x, where a ramp peaks, how evenly to space bridge
 * slats, and how far the backdrop plane reaches. No Three.js, so all of it is
 * covered by mutation testing.
 */

import type { Point } from '../core/classifyStroke'

/** The road's own back edge (world z); the backdrop starts here and every
 *  scenery prop sits at or beyond it. */
export const ROAD_BACK_EDGE_Z = -3.5

/** Back edge (world z) of the ground backdrop: past the distant forest band and
 *  hills, so it always underlies them. */
const GROUND_BACKDROP_BACK_Z = -170

/** How far the backdrop extends past startX / finishX (m), enough that the
 *  course ends never reveal a bare edge at any aspect. */
const GROUND_BACKDROP_X_MARGIN = 260

/**
 * Linearly interpolated ground y at world x, clamped to the polyline's first
 * and last y beyond its ends. Assumes x is non-decreasing along `ground`; at a
 * vertical step the lower-index side wins.
 */
export function sampleGroundY(ground: readonly Point[], x: number): number {
  if (ground.length === 0) return 0
  // Stryker disable next-line EqualityOperator: at x === first.x the loop below interpolates to the same y
  if (x <= ground[0].x) return ground[0].y
  for (let i = 0; i < ground.length - 1; i++) {
    const a = ground[i]
    const b = ground[i + 1]
    if (x <= b.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y)
  }
  return ground[ground.length - 1].y
}

/** The highest ground point within [xStart, xEnd] (inclusive); the first one on
 *  a tie. Undefined when no point falls in range. */
export function findRampPeak(
  ground: readonly Point[],
  xStart: number,
  xEnd: number,
): Point | undefined {
  let peak: Point | undefined
  for (const p of ground) {
    if (p.x < xStart || p.x > xEnd) continue
    if (!peak || p.y > peak.y) peak = p
  }
  return peak
}

/**
 * Evenly spaced element centres across [xStart, xEnd) at roughly `spacing`
 * apart, with no leftover gap at either end; always at least one for a
 * positive span.
 */
export function bridgePlankPositions(xStart: number, xEnd: number, spacing: number): number[] {
  const span = xEnd - xStart
  if (span <= 0 || spacing <= 0) return []
  const count = Math.max(1, Math.round(span / spacing))
  const actualSpacing = span / count
  return Array.from({ length: count }, (_, i) => xStart + actualSpacing * (i + 0.5))
}

/** Extent of the ground backdrop plane for a course spanning [startX, finishX]. */
export function groundBackdropExtent(
  startX: number,
  finishX: number,
): { width: number; centerX: number; depth: number; centerZ: number } {
  return {
    width: finishX - startX + 2 * GROUND_BACKDROP_X_MARGIN,
    centerX: (startX + finishX) / 2,
    depth: ROAD_BACK_EDGE_Z - GROUND_BACKDROP_BACK_Z,
    centerZ: (ROAD_BACK_EDGE_Z + GROUND_BACKDROP_BACK_Z) / 2,
  }
}
