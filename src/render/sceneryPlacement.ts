/**
 * Pure, deterministic placement rules for the landscape scenery: a sine hash,
 * range/pick helpers, evenly-jittered scatter along the course, instance
 * budgets and the cone/blob and grass/flower splits. No Three.js; the same
 * inputs always give the same layout, so rebuilding a course never reshuffles it.
 */

/** How far scenery extends before startX / after finishX (m), so props are
 *  already in view at the very start and end of the course. */
const COURSE_MARGIN = 40

/** Pseudo-random float in [0, 1) from a seed. A sine hash: not statistically
 *  strong, but stable across rebuilds and good enough for cosmetic variety. */
export function sceneryHash(seed: number): number {
  const s = Math.sin(seed) * 43758.5453123
  return s - Math.floor(s)
}

/** Map a [0,1) hash into [min, max). */
export function lerpRange(hash: number, min: number, max: number): number {
  return min + hash * (max - min)
}

/** Pick one element of `items` from a [0,1) hash. */
export function pickFromHash<T>(hash: number, items: readonly T[]): T {
  const i = Math.min(items.length - 1, Math.floor(hash * items.length))
  return items[i]
}

/** Shrink `baseSpacing`, if needed, so a range of `rangeLen` never yields more
 *  than `maxCount` points; keeps instance counts bounded on very long courses. */
export function spacingForBudget(rangeLen: number, baseSpacing: number, maxCount: number): number {
  if (maxCount <= 0) return baseSpacing
  const naiveCount = rangeLen / baseSpacing
  return naiveCount <= maxCount ? baseSpacing : rangeLen / maxCount
}

export interface ScatterPoint {
  /** World x, jittered off its nominal grid slot. */
  x: number
  /** [0,1) hash unique to this point: the seed for per-instance variety. */
  hash: number
}

/** Points across [startX, endX] about `spacing` apart, each jittered off its
 *  grid slot by a hash of its index and `seed`. */
export function scatterAlongCourse(
  startX: number,
  endX: number,
  spacing: number,
  seed: number,
): ScatterPoint[] {
  const points: ScatterPoint[] = []
  if (endX <= startX || spacing <= 0) return points
  let i = 0
  for (let gridX = startX; gridX <= endX; gridX += spacing) {
    const jitterHash = sceneryHash(seed + i * 12.9898)
    const varietyHash = sceneryHash(seed + i * 78.233 + 4.11)
    const jitter = (jitterHash - 0.5) * spacing * 0.7
    points.push({ x: gridX + jitter, hash: varietyHash })
    i++
  }
  return points
}

/** Scatter across the whole course plus its margins, with the spacing widened
 *  so no more than `maxCount` points are produced. */
export function scatterAroundCourse(
  course: { startX: number; finishX: number },
  baseSpacing: number,
  maxCount: number,
  seed: number,
): ScatterPoint[] {
  const rangeLen = course.finishX - course.startX + 2 * COURSE_MARGIN
  const spacing = spacingForBudget(rangeLen, baseSpacing, maxCount)
  return scatterAlongCourse(
    course.startX - COURSE_MARGIN,
    course.finishX + COURSE_MARGIN,
    spacing,
    seed,
  )
}

/** Split `count` forest slots into cone and blob canopies by hash: a slot is a
 *  blob when its hash falls below `blobFraction`. */
export function splitForestCanopies(
  count: number,
  seed: number,
  blobFraction: number,
): { cones: number[]; blobs: number[] } {
  const cones: number[] = []
  const blobs: number[] = []
  for (let i = 0; i < count; i++) {
    const kindHash = sceneryHash(seed + i * 2.7 + 6.6)
    if (kindHash < blobFraction) blobs.push(i)
    else cones.push(i)
  }
  return { cones, blobs }
}

/** Split scatter points into grass tufts and flowers: a point is a flower when
 *  its hash falls below `flowerChance`. */
export function splitGrassAndFlowers(
  points: readonly ScatterPoint[],
  flowerChance: number,
): { grass: ScatterPoint[]; flowers: ScatterPoint[] } {
  const grass: ScatterPoint[] = []
  const flowers: ScatterPoint[] = []
  for (const p of points) {
    if (p.hash < flowerChance) flowers.push(p)
    else grass.push(p)
  }
  return { grass, flowers }
}
