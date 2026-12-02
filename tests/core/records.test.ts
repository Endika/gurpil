import { describe, it, expect } from 'vitest'
import {
  emptyRecord,
  updateRecord,
  loadRecord,
  saveResult,
  loadLevelRecord,
  saveLevelResult,
  isLevelUnlocked,
  highestUnlocked,
  loadEndlessBest,
  saveEndlessDistance,
  isEndlessUnlocked,
  type KeyValueStore,
} from '../../src/core/records'
import { CAMPAIGN_SIZE } from '../../src/core/campaign'

/** A real, in-memory KeyValueStore fake (not a mock) backed by a Map. */
function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>()
  return {
    get: (key) => map.get(key) ?? null,
    set: (key, value): void => {
      map.set(key, value)
    },
  }
}

describe('emptyRecord', () => {
  it('has no best time and no medal', () => {
    expect(emptyRecord()).toEqual({ bestMs: null, bestMedal: 'none' })
  })
})

describe('updateRecord', () => {
  it('sets bestMs and bestMedal from the first result', () => {
    const next = updateRecord(emptyRecord(), 5000, 'silver')
    expect(next).toEqual({ bestMs: 5000, bestMedal: 'silver' })
  })

  it('does not replace bestMs with a slower time', () => {
    const prev = updateRecord(emptyRecord(), 5000, 'silver')
    const next = updateRecord(prev, 8000, 'silver')
    expect(next.bestMs).toBe(5000)
  })

  it('replaces bestMs with a faster time', () => {
    const prev = updateRecord(emptyRecord(), 5000, 'silver')
    const next = updateRecord(prev, 3000, 'bronze')
    expect(next.bestMs).toBe(3000)
  })

  it('upgrades bestMedal when a better medal is achieved, independent of time', () => {
    const prev = updateRecord(emptyRecord(), 5000, 'bronze')
    // Slower run, but a better medal (e.g. an easier track) still upgrades bestMedal.
    const next = updateRecord(prev, 9000, 'gold')
    expect(next.bestMedal).toBe('gold')
    expect(next.bestMs).toBe(5000)
  })

  it('does not downgrade bestMedal with a worse medal', () => {
    const prev = updateRecord(emptyRecord(), 5000, 'gold')
    const next = updateRecord(prev, 3000, 'bronze')
    expect(next.bestMedal).toBe('gold')
    expect(next.bestMs).toBe(3000)
  })

  it('does not mutate the input record', () => {
    const prev = updateRecord(emptyRecord(), 5000, 'silver')
    const snapshot = { ...prev }
    updateRecord(prev, 1000, 'gold')
    expect(prev).toEqual(snapshot)
  })
})

describe('loadRecord / saveResult', () => {
  it('loadRecord returns emptyRecord when nothing was ever saved', () => {
    const store = createMemoryStore()
    expect(loadRecord(store, 'easy')).toEqual(emptyRecord())
  })

  it('saveResult persists and loadRecord round-trips it', () => {
    const store = createMemoryStore()
    const saved = saveResult(store, 'medium', 4200, 'gold')
    expect(saved).toEqual({ bestMs: 4200, bestMedal: 'gold' })
    expect(loadRecord(store, 'medium')).toEqual({ bestMs: 4200, bestMedal: 'gold' })
  })

  it('keeps separate records per difficulty', () => {
    const store = createMemoryStore()
    saveResult(store, 'easy', 3000, 'gold')
    saveResult(store, 'hard', 9000, 'bronze')
    expect(loadRecord(store, 'easy')).toEqual({ bestMs: 3000, bestMedal: 'gold' })
    expect(loadRecord(store, 'hard')).toEqual({ bestMs: 9000, bestMedal: 'bronze' })
  })

  it('saveResult only improves: a slower/worse follow-up does not regress the record', () => {
    const store = createMemoryStore()
    saveResult(store, 'easy', 4000, 'silver')
    const after = saveResult(store, 'easy', 6000, 'bronze')
    expect(after).toEqual({ bestMs: 4000, bestMedal: 'silver' })
  })

  it('saveResult improves on a better follow-up', () => {
    const store = createMemoryStore()
    saveResult(store, 'easy', 4000, 'silver')
    const after = saveResult(store, 'easy', 2500, 'gold')
    expect(after).toEqual({ bestMs: 2500, bestMedal: 'gold' })
  })

  it('loadRecord falls back to emptyRecord on corrupt JSON', () => {
    const store = createMemoryStore()
    store.set('gurpil.record.easy', 'not json{{{')
    expect(loadRecord(store, 'easy')).toEqual(emptyRecord())
  })

  it('loadRecord falls back to emptyRecord on a value with the wrong shape', () => {
    const store = createMemoryStore()
    store.set('gurpil.record.easy', JSON.stringify({ foo: 'bar' }))
    expect(loadRecord(store, 'easy')).toEqual(emptyRecord())
  })

  it.each(['null', '5', '"gold"', '[]', '{"bestMs":"fast","bestMedal":"gold"}'])(
    'loadRecord falls back to emptyRecord on the JSON value %s',
    (raw) => {
      const store = createMemoryStore()
      store.set('gurpil.record.easy', raw)
      expect(loadRecord(store, 'easy')).toEqual(emptyRecord())
    },
  )

  it('loadRecord keeps a medal earned without a time', () => {
    const store = createMemoryStore()
    store.set('gurpil.record.easy', '{"bestMs":null,"bestMedal":"gold"}')
    expect(loadRecord(store, 'easy')).toEqual({ bestMs: null, bestMedal: 'gold' })
  })

  it('loadRecord falls back to emptyRecord on an invalid medal value', () => {
    const store = createMemoryStore()
    store.set('gurpil.record.easy', JSON.stringify({ bestMs: 100, bestMedal: 'platinum' }))
    expect(loadRecord(store, 'easy')).toEqual(emptyRecord())
  })

  it('saveResult after an unreadable record simply writes the new result (unreadable → empty, as today)', () => {
    const store = createMemoryStore()
    store.set('gurpil.record.easy', 'not json{{{')
    const result = saveResult(store, 'easy', 9000, 'bronze')
    expect(result).toEqual({ bestMs: 9000, bestMedal: 'bronze' })
    expect(loadRecord(store, 'easy')).toEqual({ bestMs: 9000, bestMedal: 'bronze' })
  })
})

describe('loadLevelRecord / saveLevelResult (per-level)', () => {
  it('loadLevelRecord returns emptyRecord when nothing was ever saved', () => {
    const store = createMemoryStore()
    expect(loadLevelRecord(store, 1)).toEqual(emptyRecord())
  })

  it('saveLevelResult persists and loadLevelRecord round-trips it', () => {
    const store = createMemoryStore()
    const saved = saveLevelResult(store, 3, 4200, 'gold')
    expect(saved).toEqual({ bestMs: 4200, bestMedal: 'gold' })
    expect(loadLevelRecord(store, 3)).toEqual({ bestMs: 4200, bestMedal: 'gold' })
  })

  it('keeps separate records per level number', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 1, 3000, 'gold')
    saveLevelResult(store, 2, 9000, 'bronze')
    expect(loadLevelRecord(store, 1)).toEqual({ bestMs: 3000, bestMedal: 'gold' })
    expect(loadLevelRecord(store, 2)).toEqual({ bestMs: 9000, bestMedal: 'bronze' })
  })

  it('does not collide with the per-difficulty record key space', () => {
    const store = createMemoryStore()
    saveResult(store, 'easy', 5000, 'silver')
    // Level 1 shares no storage with difficulty "easy".
    expect(loadLevelRecord(store, 1)).toEqual(emptyRecord())
  })

  it('saveLevelResult only improves: slower/worse follow-up does not regress', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 5, 4000, 'silver')
    const after = saveLevelResult(store, 5, 6000, 'bronze')
    expect(after).toEqual({ bestMs: 4000, bestMedal: 'silver' })
  })

  it('saveLevelResult improves on a better follow-up', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 5, 4000, 'silver')
    const after = saveLevelResult(store, 5, 2500, 'gold')
    expect(after).toEqual({ bestMs: 2500, bestMedal: 'gold' })
  })

  it('loadLevelRecord falls back to emptyRecord on corrupt JSON', () => {
    const store = createMemoryStore()
    store.set('gurpil.levelRecord.1', 'not json{{{')
    expect(loadLevelRecord(store, 1)).toEqual(emptyRecord())
  })

  it('loadLevelRecord falls back to emptyRecord on a wrong-shaped value', () => {
    const store = createMemoryStore()
    store.set('gurpil.levelRecord.1', JSON.stringify({ foo: 'bar' }))
    expect(loadLevelRecord(store, 1)).toEqual(emptyRecord())
  })

  it('saveLevelResult after an unreadable record simply writes the new result (unreadable → empty, as today)', () => {
    const store = createMemoryStore()
    store.set('gurpil.levelRecord.5', JSON.stringify({ bestMs: 1, bestMedal: 'unknown-medal' }))
    const result = saveLevelResult(store, 5, 9000, 'bronze')
    expect(result).toEqual({ bestMs: 9000, bestMedal: 'bronze' })
    expect(loadLevelRecord(store, 5)).toEqual({ bestMs: 9000, bestMedal: 'bronze' })
  })
})

describe('isLevelUnlocked / highestUnlocked', () => {
  it('level 1 is always unlocked, even on an empty store', () => {
    const store = createMemoryStore()
    expect(isLevelUnlocked(store, 1)).toBe(true)
  })

  it('locks every level beyond 1 on a fresh store', () => {
    const store = createMemoryStore()
    expect(isLevelUnlocked(store, 2)).toBe(false)
    expect(isLevelUnlocked(store, CAMPAIGN_SIZE)).toBe(false)
  })

  it('unlocks level N once level N-1 is beaten (any finish, even no medal)', () => {
    const store = createMemoryStore()
    expect(isLevelUnlocked(store, 2)).toBe(false)
    saveLevelResult(store, 1, 12000, 'none')
    expect(isLevelUnlocked(store, 2)).toBe(true)
  })

  it('does not unlock level N+2 just because N was beaten', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 1, 5000, 'gold')
    expect(isLevelUnlocked(store, 2)).toBe(true)
    expect(isLevelUnlocked(store, 3)).toBe(false)
  })

  it('never unlocks numbers outside 1 … CAMPAIGN_SIZE', () => {
    const store = createMemoryStore()
    for (const n of [0, -1, 1.5, NaN, CAMPAIGN_SIZE + 1]) {
      saveLevelResult(store, n - 1, 5000, 'gold')
      expect(isLevelUnlocked(store, n)).toBe(false)
    }
  })

  it.each(['not json{{{', '{"foo":1}', 'null'])(
    'treats a predecessor record %s as not-beaten when the level itself has no record either',
    (raw) => {
      const store = createMemoryStore()
      store.set('gurpil.levelRecord.1', raw)
      expect(isLevelUnlocked(store, 2)).toBe(false)
    },
  )

  it('keeps a level locked when only it, not its missing predecessor, has a finish', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 3, 4000, 'silver')
    expect(isLevelUnlocked(store, 3)).toBe(false)
  })

  it('unlocks a level with its own finish when the predecessor record has the wrong shape', () => {
    const store = createMemoryStore()
    store.set('gurpil.levelRecord.1', '{"foo":1}')
    saveLevelResult(store, 2, 4000, 'silver')
    expect(isLevelUnlocked(store, 2)).toBe(true)
  })

  it('does not re-lock a level that has its own valid record, even if its corrupt predecessor looks unbeaten', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 1, 5000, 'gold')
    saveLevelResult(store, 2, 4000, 'silver')
    saveLevelResult(store, 3, 3000, 'gold')
    // Level 2's record gets corrupted after the fact (e.g. a storage glitch).
    store.set('gurpil.levelRecord.2', 'not json{{{')
    // Level 2 itself stays playable (its OWN unlock only depends on level 1).
    expect(isLevelUnlocked(store, 2)).toBe(true)
    // Level 3 must not re-lock: it has its own valid finish, which could only
    // exist if it had already been unlocked and played before the corruption.
    expect(isLevelUnlocked(store, 3)).toBe(true)
    expect(highestUnlocked(store)).toBe(4)
  })

  it('keeps a level locked when its predecessor has a readable but unfinished record', () => {
    const store = createMemoryStore()
    store.set('gurpil.levelRecord.1', '{"bestMs":null,"bestMedal":"none"}')
    saveLevelResult(store, 2, 4000, 'silver')
    expect(isLevelUnlocked(store, 2)).toBe(false)
  })

  it('keeps a level with its own record locked while its predecessor was never played', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 1, 5000, 'gold')
    saveLevelResult(store, 3, 3000, 'gold')
    expect(isLevelUnlocked(store, 3)).toBe(false)
  })

  it('highestUnlocked is 1 on a fresh store', () => {
    const store = createMemoryStore()
    expect(highestUnlocked(store)).toBe(1)
  })

  it('highestUnlocked advances as consecutive levels are beaten', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 1, 5000, 'gold')
    expect(highestUnlocked(store)).toBe(2)
    saveLevelResult(store, 2, 5000, 'silver')
    expect(highestUnlocked(store)).toBe(3)
  })

  it('highestUnlocked stops at the first unbeaten level (no skipping gaps)', () => {
    const store = createMemoryStore()
    saveLevelResult(store, 1, 5000, 'gold')
    // Beat level 3 but NOT level 2 — the chain breaks at 2.
    saveLevelResult(store, 3, 5000, 'gold')
    expect(highestUnlocked(store)).toBe(2)
  })

  it('highestUnlocked never exceeds CAMPAIGN_SIZE (whole campaign beaten)', () => {
    const store = createMemoryStore()
    for (let n = 1; n <= CAMPAIGN_SIZE; n++) saveLevelResult(store, n, 5000, 'gold')
    expect(highestUnlocked(store)).toBe(CAMPAIGN_SIZE)
  })
})

describe('loadEndlessBest / saveEndlessDistance', () => {
  it('loadEndlessBest is 0 on a fresh store', () => {
    expect(loadEndlessBest(createMemoryStore())).toBe(0)
  })

  it('saveEndlessDistance persists and loadEndlessBest round-trips it', () => {
    const store = createMemoryStore()
    const saved = saveEndlessDistance(store, 1234.5)
    expect(saved).toBe(1234.5)
    expect(loadEndlessBest(store)).toBe(1234.5)
  })

  it('only increases: a shorter follow-up does not regress the best', () => {
    const store = createMemoryStore()
    saveEndlessDistance(store, 900)
    const after = saveEndlessDistance(store, 300)
    expect(after).toBe(900)
    expect(loadEndlessBest(store)).toBe(900)
  })

  it('improves on a longer follow-up', () => {
    const store = createMemoryStore()
    saveEndlessDistance(store, 500)
    const after = saveEndlessDistance(store, 1500)
    expect(after).toBe(1500)
  })

  it.each([-50, NaN, Infinity, 0])('treats a distance of %s as 0', (distance) => {
    const store = createMemoryStore()
    expect(saveEndlessDistance(store, distance)).toBe(0)
    expect(loadEndlessBest(store)).toBe(0)
  })

  it.each([
    ['not a number', 0],
    ['-42', 0],
    ['Infinity', 0],
    ['0', 0],
    ['42.5', 42.5],
  ])('loadEndlessBest reads the stored value %s as %s', (raw, expected) => {
    const store = createMemoryStore()
    store.set('gurpil.endless.best', raw)
    expect(loadEndlessBest(store)).toBe(expected)
  })

  it('does not collide with the per-difficulty or per-level key space', () => {
    const store = createMemoryStore()
    saveResult(store, 'easy', 5000, 'gold')
    saveLevelResult(store, 1, 5000, 'gold')
    expect(loadEndlessBest(store)).toBe(0)
  })

  it('saveEndlessDistance after an unreadable best simply writes the new distance (unreadable → 0, as today)', () => {
    const store = createMemoryStore()
    store.set('gurpil.endless.best', 'not a number')
    const result = saveEndlessDistance(store, 300)
    expect(result).toBe(300)
    expect(loadEndlessBest(store)).toBe(300)
  })
})

describe('isEndlessUnlocked', () => {
  it('is locked on a fresh store', () => {
    expect(isEndlessUnlocked(createMemoryStore())).toBe(false)
  })

  it('stays locked while the final level is unbeaten (even most beaten)', () => {
    const store = createMemoryStore()
    for (let n = 1; n < CAMPAIGN_SIZE; n++) saveLevelResult(store, n, 5000, 'gold')
    expect(isEndlessUnlocked(store)).toBe(false)
  })

  it('unlocks once the final level is beaten (any finish, even no medal)', () => {
    const store = createMemoryStore()
    saveLevelResult(store, CAMPAIGN_SIZE, 20000, 'none')
    expect(isEndlessUnlocked(store)).toBe(true)
  })

  it('treats corrupt final-level storage as not-beaten (stays locked)', () => {
    const store = createMemoryStore()
    store.set(`gurpil.levelRecord.${CAMPAIGN_SIZE}`, 'not json{{{')
    expect(isEndlessUnlocked(store)).toBe(false)
  })
})

// ─── Format guards ──────────────────────────────────────────────────────────
//
// Each fixture below is exactly what the real save path writes today (built
// with saveResult/saveLevelResult/saveEndlessDistance, then frozen as a
// literal). It stands in for data already sitting in a real player's storage.
// If a future change alters the stored shape without a migration, these old
// bytes stop parsing as valid and silently fall back to empty/0 — these tests
// catch that by asserting the CURRENT loader still reads them complete.
describe("format guards — a fixture in today's format must still load complete", () => {
  it('per-difficulty record', () => {
    const store = createMemoryStore()
    store.set('gurpil.record.hard', '{"bestMs":4200,"bestMedal":"gold"}')
    expect(loadRecord(store, 'hard')).toEqual({ bestMs: 4200, bestMedal: 'gold' })
  })

  it('per-level record', () => {
    const store = createMemoryStore()
    store.set('gurpil.levelRecord.7', '{"bestMs":4200,"bestMedal":"gold"}')
    expect(loadLevelRecord(store, 7)).toEqual({ bestMs: 4200, bestMedal: 'gold' })
  })

  it('endless best distance', () => {
    const store = createMemoryStore()
    store.set('gurpil.endless.best', '1234.5')
    expect(loadEndlessBest(store)).toBe(1234.5)
  })
})
