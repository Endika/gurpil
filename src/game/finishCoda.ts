/**
 * The campaign's post-finish "off-the-edge" gag as pure rules. The medal and
 * time are locked in the instant the run finishes; this only decides how long
 * the car keeps driving, when it has gone over the end of the track, and when
 * the results overlay may appear.
 */

/** How long (ms) after the finish line the throttle stays on, so the car visibly
 *  drives off the end of the track instead of stopping at the line. */
const POST_FINISH_ROLL_MS = 900

/** Chassis y below which the car has fallen off the end of the track: well under
 *  the flat run-out's ground (y = 0), so ordinary driving never crosses it. */
const FALL_THROUGH_Y = -6

/** Cap (ms) since the finish on waiting for the fall before the overlay is
 *  revealed regardless, so the results screen always appears. */
const POST_FINISH_FALL_TIMEOUT_MS = 4000

export interface FinishCoda {
  /** Time since the finish-line crossing (ms). */
  msSinceFinish: number
  /** Whether the fall scream has already fired. */
  screamPlayed: boolean
  /** Whether the finish overlay may be shown. */
  revealOverlay: boolean
}

export const INITIAL_FINISH_CODA: FinishCoda = {
  msSinceFinish: 0,
  screamPlayed: false,
  revealOverlay: false,
}

/** True once the chassis has dropped below the track's edge with no ground under it. */
export function hasFallenOffEdge(chassisY: number): boolean {
  return chassisY < FALL_THROUGH_Y
}

/** Throttle (0 or 1) to apply this physics step after the finish. */
export function postFinishThrottle(msSinceFinish: number): 0 | 1 {
  return msSinceFinish < POST_FINISH_ROLL_MS ? 1 : 0
}

/** Advance the coda by one finished frame; `playScream` is true on the single
 *  frame the car first goes over the edge. */
export function stepFinishCoda(
  coda: FinishCoda,
  frameMs: number,
  chassisY: number,
): { coda: FinishCoda; playScream: boolean } {
  const msSinceFinish = coda.msSinceFinish + frameMs
  const playScream = !coda.screamPlayed && hasFallenOffEdge(chassisY)
  const screamPlayed = coda.screamPlayed || playScream
  const revealOverlay =
    coda.revealOverlay || screamPlayed || msSinceFinish >= POST_FINISH_FALL_TIMEOUT_MS
  return { coda: { msSinceFinish, screamPlayed, revealOverlay }, playScream }
}
