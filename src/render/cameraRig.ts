/**
 * Pure camera rules: how far back the camera must sit to keep a minimum slice
 * of track visible at any aspect, and the smoothing step that follows the car.
 */

/** Vertical field of view (degrees). */
export const CAM_FOV_Y = 34

/** Camera y offset: keeps the car slightly below centre for sky headroom. */
export const CAM_Y_OFFSET = 2

/** Minimum half-width of track always visible around the car (m). */
const MIN_VISIBLE_HALF_WIDTH = 7

/** Minimum half-height always visible around the car (m). */
const MIN_VISIBLE_HALF_HEIGHT = 6

/** Per-frame lerp factor of the follow camera; 1 would snap instantly. */
const CAM_LERP = 0.1

/**
 * Camera-to-target distance for a viewport aspect (w/h) that guarantees both
 * visible minimums at the target's depth: the larger of the vertical and
 * horizontal fits, so portrait pushes the camera further back.
 */
export function requiredCameraDistance(aspect: number): number {
  const t = Math.tan((CAM_FOV_Y * Math.PI) / 180 / 2)
  const distForHeight = MIN_VISIBLE_HALF_HEIGHT / t
  const distForWidth = MIN_VISIBLE_HALF_WIDTH / (t * aspect)
  return Math.max(distForHeight, distForWidth)
}

/** One smoothing step of a camera axis toward its target. */
export function followAxis(current: number, target: number): number {
  return current + (target - current) * CAM_LERP
}
