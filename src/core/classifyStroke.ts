/**
 * Stroke classification — pure, deterministic, no ML.
 *
 * Takes a raw finger/mouse stroke (array of normalized 0..1 box coordinates)
 * and classifies it to the nearest ShapeId using a heuristic pipeline:
 *   1. Degenerate-input guard
 *   2. Resample to a fixed point count for stability
 *   3. Bounding-box aspect ratio + line-fit residual → 'line'
 *   4. Ramer–Douglas–Peucker simplification → corner count
 *      3 corners        → 'triangle'
 *      4+ corners       → 'square'
 *      otherwise        → 'circle' if closed, else 'line'
 */

import type { ShapeId } from './shapes'
import {
  EPSILON,
  boundingBox,
  countSharpCorners,
  isClosedStroke,
  looksLikeLine,
  maxPerpendicularResidual,
  rdpSimplify,
  resamplePolyline,
} from './strokeGeometry'
import type { Point } from './strokeGeometry'

export type { Point }

/** Classify a raw stroke to the nearest ShapeId. Never throws. */
export function classifyStroke(points: Point[]): ShapeId {
  // An empty or single-point stroke is trivially "all the same point".
  const allSame = points.every(
    (p) => Math.abs(p.x - points[0].x) < EPSILON && Math.abs(p.y - points[0].y) < EPSILON,
  )
  if (allSame) return 'circle'

  const resampled = resamplePolyline(points, RESAMPLE_COUNT)
  const { aspectRatio, diagonal } = boundingBox(resampled)

  if (looksLikeLine(aspectRatio, maxPerpendicularResidual(resampled))) return 'line'

  // RDP epsilon is relative to the stroke's spatial extent for scale-independence
  const simplified = rdpSimplify(resampled, RDP_EPSILON * diagonal)
  const closed = isClosedStroke(resampled, CLOSED_DISTANCE_THRESHOLD)
  const corners = countSharpCorners(simplified, CORNER_ANGLE_THRESHOLD, closed)

  if (corners === TRIANGLE_CORNERS) return 'triangle'
  if (corners >= SQUARE_MIN_CORNERS) return 'square'
  return closed ? 'circle' : 'line'
}

// ─── Tunable constants (no magic numbers) ──────────────────────────────────────

/** Number of evenly-spaced points to resample the stroke to. */
const RESAMPLE_COUNT = 32

/**
 * Epsilon for Ramer–Douglas–Peucker simplification, expressed as a fraction
 * of the bounding-box diagonal. Larger values → fewer vertices → fewer corners.
 */
const RDP_EPSILON = 0.06

/**
 * Interior-angle (in radians) below which a vertex is considered a sharp corner.
 * π = straight; smaller = sharper.
 *
 * Empirically derived from synthetic strokes:
 *   – Circle corners after RDP: ≥ 118° (2.06 rad)
 *   – Square corners: 87–94° (1.52–1.64 rad)
 *   – Triangle corners: ~64° (1.12 rad)
 * 110° (1.92 rad) sits cleanly between circle and square.
 */
const CORNER_ANGLE_THRESHOLD = 1.92 // ≈ 110°

/** Exact corner count that triggers 'triangle' classification. */
const TRIANGLE_CORNERS = 3

/** Minimum corner count that triggers 'square' classification. */
const SQUARE_MIN_CORNERS = 4

/**
 * Maximum distance between first and last resampled point (as a fraction of
 * the bounding-box diagonal) for the stroke to be considered "closed".
 */
const CLOSED_DISTANCE_THRESHOLD = 0.25
