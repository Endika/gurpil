/** Pure formatting and gauge rules for the HUD readouts. */

/** Decimal digits of the elapsed-time and endless-countdown readouts. */
const TIME_DECIMALS = 3
const COUNTDOWN_DECIMALS = 1

/** Unit symbol of the endless distance readout. */
const DISTANCE_UNIT = 'm'

/** Forward speed (m/s) that fills the gauge: roughly the circle's top speed on
 *  flat ground, so a struggling wheel reads visibly low. */
const MAX_DISPLAY_SPEED = 8

/** Hue (degrees) of a full gauge; an empty one is red at 0. */
const GAUGE_MAX_HUE = 120

/** Gauge fill fraction (0..1) for a forward speed in m/s; backwards clamps to 0. */
export function speedFraction(speedMps: number): number {
  return Math.min(Math.max(speedMps / MAX_DISPLAY_SPEED, 0), 1)
}

/** Gauge fill height and colour (red when slow, green when fast) for a speed. */
export function gaugeFillStyle(speedMps: number): { height: string; background: string } {
  const f = speedFraction(speedMps)
  return {
    height: `${(f * 100).toFixed(1)}%`,
    background: `hsl(${(f * GAUGE_MAX_HUE).toFixed(0)}, 85%, 50%)`,
  }
}

/** Elapsed milliseconds as "S.SSS s". */
export function formatTime(ms: number): string {
  return (ms / 1000).toFixed(TIME_DECIMALS) + ' s'
}

/** Endless countdown (ms remaining) as "S.S s"; an exhausted clock clamps to 0. */
export function formatCountdown(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(COUNTDOWN_DECIMALS) + ' s'
}

/** Endless distance (metres) as a whole-metre "N m"; negatives clamp to 0. */
export function formatDistance(metres: number): string {
  return `${Math.max(0, Math.floor(metres))} ${DISTANCE_UNIT}`
}
