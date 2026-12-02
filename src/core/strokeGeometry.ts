/** Geometry helpers behind stroke classification. All take normalized box coordinates. */

export interface Point {
  x: number
  y: number
}

/** Minimum distance below which two points are considered identical. */
export const EPSILON = 1e-9

/** Aspect ratio (max extent / min extent of the bounding box) from which a stroke is "elongated". */
const LINE_ASPECT_THRESHOLD = 3.5

/**
 * Maximum perpendicular residual (a fraction of the start-to-end chord, or of the
 * bounding-box diagonal when the chord is degenerate) for a stroke to count as "nearly straight".
 */
const LINE_RESIDUAL_THRESHOLD = 0.12

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Distance from `p` to the line through a and b; to `a` itself when a and b coincide. */
function distanceToChord(p: Point, a: Point, b: Point): number {
  const chord = dist(a, b)
  if (chord < EPSILON) return dist(p, a)
  return Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / chord
}

/**
 * Resample a polyline of at least two points to exactly `n` points evenly spaced
 * by arc length, keeping the first and last points.
 */
export function resamplePolyline(pts: Point[], n: number): Point[] {
  const lengths: number[] = [0]
  for (let i = 1; i < pts.length; i++) {
    lengths.push(lengths[i - 1] + dist(pts[i - 1], pts[i]))
  }
  const totalLength = lengths[lengths.length - 1]

  const result: Point[] = []
  let srcIdx = 0
  for (let i = 0; i < n; i++) {
    const targetLen = (i / (n - 1)) * totalLength
    while (lengths[srcIdx + 1] < targetLen) srcIdx++

    const segStart = lengths[srcIdx]
    const segLen = lengths[srcIdx + 1] - segStart
    const t = segLen < EPSILON ? 0 : (targetLen - segStart) / segLen
    const from = pts[srcIdx]
    const to = pts[srcIdx + 1]
    result.push({ x: from.x + t * (to.x - from.x), y: from.y + t * (to.y - from.y) })
  }
  return result
}

/** Diagonal and aspect ratio (Infinity when flat) of the axis-aligned bounding box. */
export function boundingBox(pts: Point[]): { diagonal: number; aspectRatio: number } {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  const width = Math.max(...xs) - Math.min(...xs)
  const height = Math.max(...ys) - Math.min(...ys)
  const minExtent = Math.min(width, height)
  return {
    diagonal: Math.hypot(width, height),
    aspectRatio: minExtent < EPSILON ? Infinity : Math.max(width, height) / minExtent,
  }
}

/** Elongated and nearly straight. */
export function looksLikeLine(aspectRatio: number, residual: number): boolean {
  return aspectRatio >= LINE_ASPECT_THRESHOLD && residual < LINE_RESIDUAL_THRESHOLD
}

/**
 * Largest distance of any point from the first→last line, divided by the chord
 * length (by the bounding-box diagonal when the stroke ends where it started).
 */
export function maxPerpendicularResidual(pts: Point[]): number {
  const a = pts[0]
  const b = pts[pts.length - 1]
  const maxDist = Math.max(...pts.map((p) => distanceToChord(p, a, b)))
  const chord = dist(a, b)
  if (chord >= EPSILON) return maxDist / chord
  const { diagonal } = boundingBox(pts)
  return diagonal < EPSILON ? 0 : maxDist / diagonal
}

/** Ramer–Douglas–Peucker simplification of a polyline of at least two points; `eps` is absolute. */
export function rdpSimplify(pts: Point[], eps: number): Point[] {
  const a = pts[0]
  const b = pts[pts.length - 1]

  let maxDist = 0
  let maxIdx = 0
  // Stryker disable next-line EqualityOperator: the last point lies on the chord, so its distance never beats maxDist
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distanceToChord(pts[i], a, b)
    if (d > maxDist) {
      maxDist = d
      maxIdx = i
    }
  }

  if (maxDist <= eps) return [a, b]

  const left = rdpSimplify(pts.slice(0, maxIdx + 1), eps)
  const right = rdpSimplify(pts.slice(maxIdx), eps)
  return [...left.slice(0, -1), ...right]
}

function isSharpCorner(prev: Point, curr: Point, next: Point, angleThreshold: number): boolean {
  const inLen = dist(prev, curr)
  const outLen = dist(curr, next)
  if (inLen < EPSILON || outLen < EPSILON) return false

  const dot =
    ((curr.x - prev.x) * (next.x - curr.x) + (curr.y - prev.y) * (next.y - curr.y)) /
    (inLen * outLen)
  const turn = Math.acos(Math.max(-1, Math.min(1, dot)))
  return Math.PI - turn < angleThreshold
}

/**
 * Count vertices whose interior angle (radians) is below `angleThreshold`.
 * A closed polyline repeats its first point at the end; its wrap-around vertex
 * counts too.
 */
export function countSharpCorners(pts: Point[], angleThreshold: number, closed: boolean): number {
  const n = closed ? pts.length - 1 : pts.length
  if (n < 3) return 0

  let count = 0
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    if (isSharpCorner(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], angleThreshold)) count++
  }
  return count
}

/** True when the stroke ends within `threshold` (a fraction of the bounding diagonal) of its start. */
export function isClosedStroke(pts: Point[], threshold: number): boolean {
  const { diagonal } = boundingBox(pts)
  if (diagonal < EPSILON) return true
  return dist(pts[0], pts[pts.length - 1]) / diagonal < threshold
}
