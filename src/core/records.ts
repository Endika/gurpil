/**
 * Best-time records — pure persistence logic for per-difficulty best runs.
 *
 * Storage-agnostic: callers inject a `KeyValueStore` (a minimal get/set
 * string interface). `src/ui/localStorageStore.ts` provides the real
 * browser-backed implementation; tests use an in-memory fake. No DOM here.
 */

import type { Difficulty } from './course'
import type { Medal } from './medal'
import { medalRank } from './medal'
import { CAMPAIGN_SIZE } from './campaign'

// ─── Public types ───────────────────────────────────────────────────────────

/** The best result achieved so far for a difficulty. */
export interface Record {
  bestMs: number | null
  bestMedal: Medal
}

/** A single completed run, as reported by the game loop. */
export interface RunResult {
  difficulty: Difficulty
  elapsedMs: number
  medal: Medal
}

/** Minimal storage the record store needs. Implemented by localStorage,
 *  an in-memory Map, or anything else with string get/set semantics. */
export interface KeyValueStore {
  get(key: string): string | null
  set(key: string, value: string): void
}

// ─── Record logic (pure, immutable) ────────────────────────────────────────

/** A record with no run recorded yet. */
export function emptyRecord(): Record {
  return { bestMs: null, bestMedal: 'none' }
}

/**
 * Merge a new result into a previous record, keeping the best of each field
 * independently: the lowest elapsed time ever achieved, and the highest
 * medal ever achieved. Either can improve without the other doing so in the
 * same run. Pure — returns a new object, never mutates `prev`.
 */
export function updateRecord(prev: Record, elapsedMs: number, medal: Medal): Record {
  const bestMs = prev.bestMs === null ? elapsedMs : Math.min(elapsedMs, prev.bestMs)
  // Stryker disable next-line EqualityOperator: equal ranks mean the same medal, so > and >= agree
  const bestMedal = medalRank(medal) > medalRank(prev.bestMedal) ? medal : prev.bestMedal
  return { bestMs, bestMedal }
}

// ─── Storage (JSON-serialized, corruption-tolerant) ────────────────────────

const STORAGE_KEY_PREFIX = 'gurpil.record.'

function keyFor(difficulty: Difficulty): string {
  return `${STORAGE_KEY_PREFIX}${difficulty}`
}

const VALID_MEDALS: readonly Medal[] = ['none', 'bronze', 'silver', 'gold']

/** Type-guard: is `value` a well-formed, persisted Record? */
function isRecord(value: unknown): value is Record {
  const { bestMs, bestMedal } = (value ?? {}) as { bestMs?: unknown; bestMedal?: unknown }
  return (
    (bestMs === null || typeof bestMs === 'number') && VALID_MEDALS.includes(bestMedal as Medal)
  )
}

/** The record stored under `key`: null when the key is absent or unreadable. */
function readRecord(store: KeyValueStore, key: string): Record | null {
  const raw = store.get(key)
  // Stryker disable next-line ConditionalExpression: JSON.parse(null) yields null, which isRecord rejects anyway
  if (raw === null) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  return isRecord(parsed) ? parsed : null
}

/**
 * Load the persisted record for a difficulty. Tolerates a missing key,
 * invalid JSON, or a value that doesn't match the Record shape — all fall
 * back to `emptyRecord()` rather than throwing.
 */
export function loadRecord(store: KeyValueStore, difficulty: Difficulty): Record {
  return readRecord(store, keyFor(difficulty)) ?? emptyRecord()
}

/**
 * Load the current record, merge in a new result, persist it, and return the
 * (possibly improved) record. Only ever improves — see `updateRecord`.
 */
export function saveResult(
  store: KeyValueStore,
  difficulty: Difficulty,
  elapsedMs: number,
  medal: Medal,
): Record {
  const prev = loadRecord(store, difficulty)
  const next = updateRecord(prev, elapsedMs, medal)
  store.set(keyFor(difficulty), JSON.stringify(next))
  return next
}

// ─── Per-level records (campaign) ──────────────────────────────────────────
//
// The campaign (see `core/campaign.ts`) stores a best result PER LEVEL NUMBER,
// independently of the per-difficulty records above. Same Record shape, same
// corruption tolerance and only-improves semantics; just a different key space.

const LEVEL_STORAGE_KEY_PREFIX = 'gurpil.levelRecord.'

function keyForLevel(levelNumber: number): string {
  return `${LEVEL_STORAGE_KEY_PREFIX}${levelNumber}`
}

/**
 * Load the persisted record for a campaign level number. Tolerates a missing
 * key, invalid JSON, or a wrong-shaped value — all fall back to `emptyRecord()`.
 */
export function loadLevelRecord(store: KeyValueStore, levelNumber: number): Record {
  return readRecord(store, keyForLevel(levelNumber)) ?? emptyRecord()
}

/**
 * Load the current record for a level, merge in a new result, persist it, and
 * return the (possibly improved) record. Only ever improves — see `updateRecord`.
 */
export function saveLevelResult(
  store: KeyValueStore,
  levelNumber: number,
  elapsedMs: number,
  medal: Medal,
): Record {
  const prev = loadLevelRecord(store, levelNumber)
  const next = updateRecord(prev, elapsedMs, medal)
  store.set(keyForLevel(levelNumber), JSON.stringify(next))
  return next
}

// ─── Unlock progression ────────────────────────────────────────────────────
//
// Level 1 is always unlocked; every later level unlocks once its PREDECESSOR
// has been BEATEN. "Beaten" = has any recorded finish (a stored best time),
// regardless of medal — finishing at all is enough to progress. Missing
// storage (never played) yields an empty record, so everything beyond level 1
// stays locked until the player actually finishes.
//
// A CORRUPT predecessor record is different from a missing one: it means the
// level WAS played (something was written there) but we can no longer read
// it. Treating that the same as "never played" would re-lock every later
// level even when THEY have their own perfectly valid records — which could
// only exist if the player had already unlocked and beaten them. So a level
// with its own valid finish is considered unlocked regardless of whether its
// predecessor's record is now unreadable.

/** Has this level ever been finished (has a recorded best time)? */
function isLevelBeaten(store: KeyValueStore, levelNumber: number): boolean {
  return loadLevelRecord(store, levelNumber).bestMs !== null
}

/** Is this level's stored record present but unparseable (as opposed to
 *  simply never having been saved)? */
function isLevelRecordUnreadable(store: KeyValueStore, levelNumber: number): boolean {
  const key = keyForLevel(levelNumber)
  return store.get(key) !== null && readRecord(store, key) === null
}

/**
 * Is the given campaign level unlocked? Level 1 is always unlocked; level N
 * (1 < N ≤ CAMPAIGN_SIZE) is unlocked iff level N-1 has been beaten, OR (when
 * N-1's record is corrupt rather than merely missing) level N itself already
 * has a valid recorded finish — proof it was unlocked before the corruption.
 * Numbers outside 1 … CAMPAIGN_SIZE are never unlocked.
 */
export function isLevelUnlocked(store: KeyValueStore, levelNumber: number): boolean {
  if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > CAMPAIGN_SIZE) {
    return false
  }
  if (levelNumber === 1) return true
  if (isLevelBeaten(store, levelNumber - 1)) return true
  if (!isLevelRecordUnreadable(store, levelNumber - 1)) return false
  return isLevelBeaten(store, levelNumber)
}

/**
 * The highest currently-unlocked level number (≥ 1, capped at CAMPAIGN_SIZE):
 * the furthest point the player can reach given what they have beaten so far.
 */
export function highestUnlocked(store: KeyValueStore): number {
  let highest = 1
  while (isLevelUnlocked(store, highest + 1)) {
    highest++
  }
  return highest
}

// ─── Endless best distance ───────────────────────────────────────────────────
//
// The endless arcade mode (see `core/endless.ts`) keeps a single best-distance
// record: the furthest the player has EVER travelled. Stored as a bare number
// string; only ever increases; a missing/corrupt/negative value reads as 0.

const ENDLESS_BEST_KEY = 'gurpil.endless.best'

/** Finite, non-negative distances pass through; anything else reads as 0. */
function sanitizeDistance(distance: number): number {
  return Number.isFinite(distance) ? Math.max(0, distance) : 0
}

/**
 * Load the best endless distance ever recorded. Tolerates a missing key
 * (`Number(null)` is 0), a non-numeric value, NaN/Infinity, or a negative
 * value — all fall back to 0.
 */
export function loadEndlessBest(store: KeyValueStore): number {
  return sanitizeDistance(Number(store.get(ENDLESS_BEST_KEY)))
}

/**
 * Record an endless run's distance, keeping the MAXIMUM ever seen, and return the
 * (possibly improved) best. A negative distance is treated as 0. Only improves.
 */
export function saveEndlessDistance(store: KeyValueStore, distance: number): number {
  const best = Math.max(loadEndlessBest(store), sanitizeDistance(distance))
  store.set(ENDLESS_BEST_KEY, String(best))
  return best
}

/**
 * Is the endless arcade mode unlocked? It unlocks once the WHOLE campaign is
 * complete — i.e. the final level (`CAMPAIGN_SIZE`) has been beaten (has a
 * recorded finish). Corrupt/missing storage reads as not-beaten → still locked.
 */
export function isEndlessUnlocked(store: KeyValueStore): boolean {
  return isLevelBeaten(store, CAMPAIGN_SIZE)
}
