/**
 * Pure rules behind the juice effects: when a landing puffs dust (and how
 * often), when sparks and splashes fire, how many confetti pieces a medal
 * earns and the shape-swap pop/flash timing. No Three.js.
 */

import type { Medal } from '../core/medal'

/** Downward chassis velocity (m/s) the frame before landing must reach for a
 *  hard landing rather than a tiny bounce. */
export const LANDING_FALL_SPEED_MIN = 4.5

/** Vertical velocity (m/s) the chassis must recover to this frame for the fall
 *  to count as arrested. Slightly negative so a landing that still settles counts. */
export const LANDING_ARREST_THRESHOLD = -1.5

/** Minimum seconds between two landing puffs. */
const LANDING_COOLDOWN_SEC = 0.35

/** Forward speed (m/s) at or above which sparks fly; a bit below the top speed. */
const SPARK_SPEED_THRESHOLD = 6.5

/** Forward speed (m/s) above which wheels splash over water. */
const SPLASH_MIN_SPEED = 0.4

/** Peak wheel scale during the swap pop. */
const SWAP_POP_PEAK = 1.35

/** Duration (s) of the swap scale pop and of the colour flash. */
const SWAP_POP_DURATION_SEC = 0.25
const SWAP_FLASH_DURATION_SEC = 0.18

/** Confetti piece count per medal. */
const CONFETTI_COUNT_BY_MEDAL: Record<Medal, number> = {
  none: 0,
  bronze: 14,
  silver: 22,
  gold: 36,
}

/** The biggest burst any medal can ask for; sizes the confetti pool. */
export const MAX_CONFETTI_COUNT = Math.max(...Object.values(CONFETTI_COUNT_BY_MEDAL))

/** True when the chassis fell at least LANDING_FALL_SPEED_MIN last frame and
 *  that fall has been arrested by this frame. */
export function detectLanding(prevVelY: number, currVelY: number): boolean {
  return prevVelY <= -LANDING_FALL_SPEED_MIN && currVelY >= LANDING_ARREST_THRESHOLD
}

/** Advance the landing-dust cooldown by `dtSec`; a burst fires once the cooldown
 *  has run out and a hard landing is detected, which restarts the cooldown. */
export function stepLandingDust(
  cooldownSec: number,
  prevVelY: number,
  currVelY: number,
  dtSec: number,
): { burst: boolean; cooldownSec: number } {
  const remaining = cooldownSec - dtSec
  if (remaining <= 0 && detectLanding(prevVelY, currVelY)) {
    return { burst: true, cooldownSec: LANDING_COOLDOWN_SEC }
  }
  return { burst: false, cooldownSec: remaining }
}

/** Whether the rear wheel throws sparks at this forward speed. */
export function isSparking(forwardSpeed: number): boolean {
  return Math.abs(forwardSpeed) >= SPARK_SPEED_THRESHOLD
}

/** Whether wheels splash: over water and moving faster than a crawl. */
export function isSplashing(overWater: boolean, forwardSpeed: number): boolean {
  return overWater && Math.abs(forwardSpeed) > SPLASH_MIN_SPEED
}

/** Confetti pieces a medal earns; 0 for 'none'. */
export function confettiCountForMedal(medal: Medal): number {
  return CONFETTI_COUNT_BY_MEDAL[medal]
}

/** Progress (0..1) of the swap scale pop after `elapsedSec`. */
export function swapPopProgress(elapsedSec: number): number {
  return Math.min(elapsedSec / SWAP_POP_DURATION_SEC, 1)
}

/** Progress (0..1) of the swap colour flash after `elapsedSec`. */
export function swapFlashProgress(elapsedSec: number): number {
  return Math.min(elapsedSec / SWAP_FLASH_DURATION_SEC, 1)
}

/** Wheel scale at a pop progress: a triangle wave from 1 up to the peak at
 *  progress 0.5 and back down to 1. */
export function swapPopScale(progress: number): number {
  const rise = 1 - Math.abs(2 * progress - 1)
  return 1 + (SWAP_POP_PEAK - 1) * rise
}
