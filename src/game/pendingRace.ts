/**
 * Pending-race handoff — pure (de)serialization for the state carried across
 * a `location.reload()`.
 *
 * Why a reload at all: `game.ts` boots a Rapier `World` and a Three.js
 * `WebGLRenderer` that appends its own `<canvas>` directly to `document.body`
 * (see `src/render/scene.ts`). Neither owns a teardown path today, so calling
 * the boot sequence a second time in the same page would leak a physics
 * world and stack a second WebGL canvas. Rather than build first-class
 * teardown for both subsystems just for this, the finish-overlay actions
 * ("Retry" / "Next level") do a full page reload — the simplest reset already
 * used by the MVP restart flow — but first stash WHICH campaign LEVEL the next
 * boot should land on in `sessionStorage`. "Levels" (back to the grid) clears
 * it. `game.ts` reads and clears that on boot.
 *
 * This module holds only the PURE parse/serialize logic so it is unit
 * testable without touching `sessionStorage`; `game.ts` wraps it with the
 * actual storage read/write (impure, browser-only).
 *
 * A pending race is a DISCRIMINATED UNION on `mode`: either a campaign LEVEL
 * (carrying its 1-based number) or an ENDLESS run (carrying its run seed). The
 * reload boots directly into whichever it describes; a `null` result means "no
 * pending race — show the level-select grid".
 */

import { CAMPAIGN_SIZE } from '../core/campaign'

/** Seeds are unsigned 32-bit integers. */
const MAX_SEED = 0xffffffff

export const PENDING_RACE_STORAGE_KEY = 'gurpil.pendingRace'

/** A reload should boot directly into this campaign level (skipping the grid). */
export interface PendingLevel {
  mode: 'level'
  /** 1-based campaign level number (1 … CAMPAIGN_SIZE). */
  number: number
}

/** A reload should boot directly into a fresh endless run with this seed. */
export interface PendingEndless {
  mode: 'endless'
  /** Seed for `generateEndlessCourse` / `pickTheme` — fixes the run's track+look. */
  seed: number
}

/** What the next boot should land on: a campaign level OR an endless run. */
export type PendingRace = PendingLevel | PendingEndless

/** Is `n` an integer within `min … max` (inclusive)? Pure. */
function isIntegerInRange(n: unknown, min: number, max: number): n is number {
  if (!Number.isInteger(n)) return false
  const value = n as number
  return value >= min && value <= max
}

/** Serialize a pending race to a storage-ready string. Pure. */
export function serializePendingRace(pending: PendingRace): string {
  return JSON.stringify(pending)
}

/**
 * Parse a pending race back from a stored string. Tolerates a missing value,
 * invalid JSON, an unknown/missing `mode`, or a value with the wrong shape /
 * out-of-range fields — all resolve to `null` (meaning: "no pending race, show
 * the level-select grid"). Pure.
 */
export function parsePendingRace(raw: string | null): PendingRace | null {
  // Stryker disable next-line ConditionalExpression: JSON.parse(null) yields null, which is rejected below anyway
  if (raw === null) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }

  const candidate = (parsed ?? {}) as { mode?: unknown; number?: unknown; seed?: unknown }

  if (candidate.mode === 'level' && isIntegerInRange(candidate.number, 1, CAMPAIGN_SIZE)) {
    return { mode: 'level', number: candidate.number }
  }
  if (candidate.mode === 'endless' && isIntegerInRange(candidate.seed, 0, MAX_SEED)) {
    return { mode: 'endless', seed: candidate.seed }
  }
  return null
}
