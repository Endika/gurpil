/**
 * Synth audio — every sound in Gurpil is generated at runtime from Web Audio
 * oscillators/gain nodes. There are NO audio asset files: this keeps the game
 * a small, fully offline PWA, matching the sibling apps' "no binary assets"
 * bias. Sounds are kept tasteful and subtle — low base volumes, short
 * one-shot cues, a gentle continuous engine hum — never intrusive.
 *
 * Autoplay policy: browsers block audio output until a user gesture. The
 * `AudioContext` is created lazily and (re)resumed from `unlock()`, which the
 * game calls on the player's first draw-box gesture (see src/game/game.ts) —
 * the first reliable gesture in the boot flow.
 *
 * Mute state persists across sessions via `createLocalStorageStore`
 * (src/ui/localStorageStore.ts), the same storage-agnostic pattern used by
 * `src/core/records.ts` — falls back to an in-memory flag if storage is
 * unavailable, never throws.
 *
 * The pure mappings (pitches, gains, jingle schedule) live in `./sound` so
 * they are unit-testable without an `AudioContext`.
 */

import type { Medal } from '../core/medal'
import { createLocalStorageStore } from '../ui/localStorageStore'
import {
  FALL_SCREAM_DURATION_SECONDS,
  FALL_SCREAM_END_FREQ_HZ,
  FALL_SCREAM_START_FREQ_HZ,
  FINISH_NOTE_DURATION_SECONDS,
  engineTone,
  finishSchedule,
} from './sound'

// ─── Persistence ────────────────────────────────────────────────────────────

const MUTE_STORAGE_KEY = 'gurpil.audio.muted'

// ─── Engine hum (continuous, speed-driven) ─────────────────────────────────

/** Oscillator waveform for the engine hum — buzzy but not harsh. */
const ENGINE_OSCILLATOR_TYPE: OscillatorType = 'sawtooth'

/**
 * Time constant (seconds) used to smooth frequency/gain changes every frame.
 * Without smoothing, per-frame `setEngine` calls would produce audible
 * clicks/steps as values jump discontinuously.
 */
const ENGINE_SMOOTHING_SECONDS = 0.12

// ─── Shape-swap blip ────────────────────────────────────────────────────────

const BLIP_OSCILLATOR_TYPE: OscillatorType = 'sine'
const BLIP_FREQ_HZ = 880
const BLIP_DURATION_SECONDS = 0.09
const BLIP_GAIN = 0.09

// ─── Finish jingle ──────────────────────────────────────────────────────────

const FINISH_OSCILLATOR_TYPE: OscillatorType = 'triangle'
const FINISH_GAIN = 0.08

// ─── Off-the-edge fall scream (finish-line gag) ────────────────────────────
//
// After crossing the finish line the car keeps rolling and drives off the end
// of the track — there is no ground beyond `course.finishX` (see
// src/game/game.ts's post-finish coda). This is the comedic cartoon "falling
// scream" that plays once it tips over the edge: an ORIGINAL synthesized
// voice — no recorded/sampled audio, matching every other sound in this file.

/** Oscillator type for the scream's "voice" — a sawtooth reads as more vocal/
 *  buzzy than the sine/triangle used for the calmer cues above. */
const FALL_SCREAM_OSCILLATOR_TYPE: OscillatorType = 'sawtooth'

/** Vibrato (wobble) rate (Hz) layered on top of the downward sweep — the
 *  wavering "waaaAAAaaa" that sells the comedic falling voice. */
const FALL_SCREAM_VIBRATO_RATE_HZ = 24

/** Vibrato depth (Hz) — how far the wobble swings the pitch each cycle. */
const FALL_SCREAM_VIBRATO_DEPTH_HZ = 70

/** Peak loudness — in line with the other one-shot cues (BLIP_GAIN/FINISH_GAIN). */
const FALL_SCREAM_GAIN = 0.09

/** Fade-in time (seconds) — snappier than TONE_ATTACK_SECONDS since a scream
 *  should start abruptly, not fade in gently. */
const FALL_SCREAM_ATTACK_SECONDS = 0.015

// ─── One-shot tone envelope ─────────────────────────────────────────────────

/** Fade-in time for one-shot tones (blip/jingle notes) — avoids a click. */
const TONE_ATTACK_SECONDS = 0.01

/** Extra tail after the requested duration before the oscillator is stopped,
 *  giving the exponential release ramp room to reach silence. */
const TONE_RELEASE_TAIL_SECONDS = 0.05

/** Floor gain for exponential ramps (`exponentialRampToValueAtTime` cannot
 *  target exactly 0). */
const TONE_RELEASE_FLOOR = 0.0001

// ─── Mute persistence (storage-agnostic, never throws) ─────────────────────

function readMuted(): boolean {
  try {
    return createLocalStorageStore().get(MUTE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeMuted(muted: boolean): void {
  try {
    createLocalStorageStore().set(MUTE_STORAGE_KEY, muted ? '1' : '0')
  } catch {
    // Storage unavailable — mute choice just won't survive a reload.
  }
}

// ─── AudioContext resolution (guards environments without Web Audio) ──────

interface WindowWithWebkitAudio {
  AudioContext?: typeof AudioContext
  webkitAudioContext?: typeof AudioContext
}

function resolveAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window !== 'object' || window === null) return undefined
  const w = window as unknown as WindowWithWebkitAudio
  return w.AudioContext ?? w.webkitAudioContext
}

// ─── Public API ─────────────────────────────────────────────────────────────

export interface Audio {
  /** Lazily create/resume the AudioContext. MUST be called from a user
   *  gesture — browsers block audio output before that. Safe to call
   *  repeatedly (no-ops once unlocked). */
  unlock(): void
  /** Update the continuous engine hum from a normalized speed fraction (0..1,
   *  see `speedFraction` in src/ui/hud.ts). Call every frame; smoothed
   *  internally so per-frame updates never click. */
  setEngine(speedFraction: number): void
  /** Play a short pleasant blip for a shape swap. */
  blip(): void
  /** Play a short arpeggio jingle graded by the earned medal. */
  finish(medal: Medal): void
  /** Play the comedic cartoon "falling scream" once the car tumbles off the
   *  end of the track after the finish line (see src/game/game.ts). */
  fallScream(): void
  /** Mute/unmute all output; persists the choice. */
  setMuted(muted: boolean): void
  /** Whether audio is currently muted. */
  isMuted(): boolean
}

interface EngineNodes {
  osc: OscillatorNode
  sub: OscillatorNode
  gain: GainNode
  subGain: GainNode
}

/**
 * Play a single enveloped tone (attack → sustain → exponential release) on
 * `context`, starting `startOffsetSeconds` from now. Self-contained — creates
 * and tears down its own oscillator/gain nodes.
 */
function playTone(
  context: AudioContext,
  freqHz: number,
  durationSeconds: number,
  peakGain: number,
  type: OscillatorType,
  startOffsetSeconds: number,
): void {
  const startAt = context.currentTime + startOffsetSeconds
  const osc = context.createOscillator()
  osc.type = type
  osc.frequency.value = freqHz

  const gain = context.createGain()
  gain.gain.setValueAtTime(0, startAt)
  gain.gain.linearRampToValueAtTime(peakGain, startAt + TONE_ATTACK_SECONDS)
  gain.gain.exponentialRampToValueAtTime(TONE_RELEASE_FLOOR, startAt + durationSeconds)

  osc.connect(gain)
  gain.connect(context.destination)
  osc.start(startAt)
  osc.stop(startAt + durationSeconds + TONE_RELEASE_TAIL_SECONDS)
}

/**
 * Play the comedic off-the-edge fall scream on `context`: a sawtooth voice
 * sweeping down in pitch (see `fallScreamFreqHz`) with a wobbling vibrato
 * layered on top, and a soft attack/decay envelope. Self-contained — creates
 * and tears down its own oscillator/gain/LFO nodes.
 */
function playFallScream(context: AudioContext): void {
  const startAt = context.currentTime

  const osc = context.createOscillator()
  osc.type = FALL_SCREAM_OSCILLATOR_TYPE
  osc.frequency.setValueAtTime(FALL_SCREAM_START_FREQ_HZ, startAt)
  osc.frequency.exponentialRampToValueAtTime(
    FALL_SCREAM_END_FREQ_HZ,
    startAt + FALL_SCREAM_DURATION_SECONDS,
  )

  // Vibrato LFO: a slow sine wobbling the oscillator's pitch, for the
  // comedic wavering cartoon-scream quality.
  const vibrato = context.createOscillator()
  vibrato.type = 'sine'
  vibrato.frequency.value = FALL_SCREAM_VIBRATO_RATE_HZ
  const vibratoGain = context.createGain()
  vibratoGain.gain.value = FALL_SCREAM_VIBRATO_DEPTH_HZ
  vibrato.connect(vibratoGain)
  vibratoGain.connect(osc.frequency)
  vibrato.start(startAt)
  vibrato.stop(startAt + FALL_SCREAM_DURATION_SECONDS + TONE_RELEASE_TAIL_SECONDS)

  const gain = context.createGain()
  gain.gain.setValueAtTime(0, startAt)
  gain.gain.linearRampToValueAtTime(FALL_SCREAM_GAIN, startAt + FALL_SCREAM_ATTACK_SECONDS)
  gain.gain.exponentialRampToValueAtTime(TONE_RELEASE_FLOOR, startAt + FALL_SCREAM_DURATION_SECONDS)

  osc.connect(gain)
  gain.connect(context.destination)
  osc.start(startAt)
  osc.stop(startAt + FALL_SCREAM_DURATION_SECONDS + TONE_RELEASE_TAIL_SECONDS)
}

/**
 * Create the game's audio engine. Safe to construct even where Web Audio is
 * unavailable (SSR, unsupported browser, headless tests) — every method
 * becomes a graceful no-op in that case.
 */
export function createAudio(): Audio {
  let muted = readMuted()
  let ctx: AudioContext | null = null
  let engineNodes: EngineNodes | null = null
  let lastSpeedFraction = 0

  function ensureContext(): AudioContext | null {
    if (ctx !== null) return ctx
    const Ctor = resolveAudioContextCtor()
    if (Ctor === undefined) return null
    ctx = new Ctor()
    return ctx
  }

  function ensureEngineNodes(context: AudioContext): EngineNodes {
    if (engineNodes !== null) return engineNodes

    const idle = engineTone(0)
    const osc = context.createOscillator()
    osc.type = ENGINE_OSCILLATOR_TYPE
    osc.frequency.value = idle.freqHz
    const gain = context.createGain()
    gain.gain.value = 0
    osc.connect(gain)
    gain.connect(context.destination)
    osc.start()

    const sub = context.createOscillator()
    sub.type = ENGINE_OSCILLATOR_TYPE
    sub.frequency.value = idle.subFreqHz
    const subGain = context.createGain()
    subGain.gain.value = 0
    sub.connect(subGain)
    subGain.connect(context.destination)
    sub.start()

    engineNodes = { osc, sub, gain, subGain }
    return engineNodes
  }

  /** Apply the current mute + last-known speed to the (already running)
   *  engine hum, without waiting for the next `setEngine` frame call. */
  function applyEngineGain(): void {
    if (ctx === null || engineNodes === null) return
    const now = ctx.currentTime
    const tone = engineTone(lastSpeedFraction)
    engineNodes.gain.gain.setTargetAtTime(muted ? 0 : tone.gain, now, ENGINE_SMOOTHING_SECONDS)
    engineNodes.subGain.gain.setTargetAtTime(
      muted ? 0 : tone.subGain,
      now,
      ENGINE_SMOOTHING_SECONDS,
    )
  }

  return {
    unlock(): void {
      const context = ensureContext()
      if (context === null) return
      if (context.state === 'suspended') {
        context.resume().catch(() => {
          // Resume can reject (e.g. no gesture yet) — next unlock() retries.
        })
      }
      ensureEngineNodes(context)
      applyEngineGain()
    },
    setEngine(speedFraction: number): void {
      lastSpeedFraction = speedFraction
      if (ctx === null || engineNodes === null) return
      const now = ctx.currentTime
      const tone = engineTone(speedFraction)
      engineNodes.osc.frequency.setTargetAtTime(tone.freqHz, now, ENGINE_SMOOTHING_SECONDS)
      engineNodes.sub.frequency.setTargetAtTime(tone.subFreqHz, now, ENGINE_SMOOTHING_SECONDS)
      applyEngineGain()
    },
    blip(): void {
      if (muted || ctx === null) return
      playTone(ctx, BLIP_FREQ_HZ, BLIP_DURATION_SECONDS, BLIP_GAIN, BLIP_OSCILLATOR_TYPE, 0)
    },
    finish(medal: Medal): void {
      if (muted || ctx === null) return
      const context = ctx
      for (const { freqHz, startOffsetSeconds } of finishSchedule(medal)) {
        playTone(
          context,
          freqHz,
          FINISH_NOTE_DURATION_SECONDS,
          FINISH_GAIN,
          FINISH_OSCILLATOR_TYPE,
          startOffsetSeconds,
        )
      }
    },
    fallScream(): void {
      if (muted || ctx === null) return
      playFallScream(ctx)
    },
    setMuted(nextMuted: boolean): void {
      muted = nextMuted
      writeMuted(muted)
      applyEngineGain()
    },
    isMuted(): boolean {
      return muted
    },
  }
}
