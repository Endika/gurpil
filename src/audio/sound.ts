/**
 * Pure sound design: the numbers behind the engine hum, the finish jingle and
 * the fall scream. No AudioContext, so every mapping is unit-tested.
 */

import type { Medal } from '../core/medal'

/** Engine pitch (Hz) at a standstill and at full speed. */
const ENGINE_BASE_FREQ_HZ = 55
const ENGINE_MAX_FREQ_HZ = 190

/** Engine loudness at a standstill (a hint of idle rumble) and at full speed. */
const ENGINE_BASE_GAIN = 0.012
const ENGINE_MAX_GAIN = 0.055

/** The sub-oscillator sits an octave below the main tone and is quieter. */
const ENGINE_SUB_FREQ_RATIO = 0.5
const ENGINE_SUB_GAIN_RATIO = 0.6

/** Seconds per jingle note and the gap between notes. */
export const FINISH_NOTE_DURATION_SECONDS = 0.12
const FINISH_NOTE_GAP_SECONDS = 0.09

const NOTE_A3 = 220.0
const NOTE_G3 = 196.0
const NOTE_C4 = 261.63
const NOTE_E4 = 329.63
const NOTE_G4 = 392.0
const NOTE_C5 = 523.25
const NOTE_E5 = 659.25
const NOTE_G5 = 783.99
const NOTE_C6 = 1046.5

/** Arpeggio per medal: brightest and longest for gold, a short low descent for none. */
const FINISH_NOTES: Record<Medal, readonly number[]> = {
  gold: [NOTE_C5, NOTE_E5, NOTE_G5, NOTE_C6],
  silver: [NOTE_C5, NOTE_E5, NOTE_G5],
  bronze: [NOTE_C4, NOTE_E4, NOTE_G4],
  none: [NOTE_A3, NOTE_G3],
}

/** The fall scream sweeps down from a startled yelp over one second. */
export const FALL_SCREAM_DURATION_SECONDS = 1.0
export const FALL_SCREAM_START_FREQ_HZ = 1100
export const FALL_SCREAM_END_FREQ_HZ = 160

function clamp01(fraction: number): number {
  return Math.min(Math.max(fraction, 0), 1)
}

/** Engine hum pitch (Hz) for a speed fraction (0..1; out-of-range input clamps). */
export function engineFreq(speedFraction: number): number {
  return ENGINE_BASE_FREQ_HZ + clamp01(speedFraction) * (ENGINE_MAX_FREQ_HZ - ENGINE_BASE_FREQ_HZ)
}

/** Engine hum loudness (linear gain) for a speed fraction (0..1; clamps). */
export function engineGain(speedFraction: number): number {
  return ENGINE_BASE_GAIN + clamp01(speedFraction) * (ENGINE_MAX_GAIN - ENGINE_BASE_GAIN)
}

/** Pitch and loudness of both engine oscillators for a speed fraction. */
export function engineTone(speedFraction: number): {
  freqHz: number
  subFreqHz: number
  gain: number
  subGain: number
} {
  const freqHz = engineFreq(speedFraction)
  const gain = engineGain(speedFraction)
  return {
    freqHz,
    subFreqHz: freqHz * ENGINE_SUB_FREQ_RATIO,
    gain,
    subGain: gain * ENGINE_SUB_GAIN_RATIO,
  }
}

/** The jingle for a medal: each note's pitch and its start offset in seconds. */
export function finishSchedule(medal: Medal): { freqHz: number; startOffsetSeconds: number }[] {
  return FINISH_NOTES[medal].map((freqHz, i) => ({
    freqHz,
    startOffsetSeconds: i * (FINISH_NOTE_DURATION_SECONDS + FINISH_NOTE_GAP_SECONDS),
  }))
}

/** Pitch (Hz) of the scream's downward sweep `elapsedSeconds` after it starts,
 *  geometric like the real exponential ramp; clamps to the sweep's ends. */
export function fallScreamFreqHz(elapsedSeconds: number): number {
  // Stryker disable next-line ArithmeticOperator: the sweep lasts exactly one second, so dividing and multiplying agree
  const progress = clamp01(elapsedSeconds / FALL_SCREAM_DURATION_SECONDS)
  return (
    FALL_SCREAM_START_FREQ_HZ * (FALL_SCREAM_END_FREQ_HZ / FALL_SCREAM_START_FREQ_HZ) ** progress
  )
}
