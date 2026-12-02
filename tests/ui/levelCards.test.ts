import { describe, it, expect } from 'vitest'
import {
  levelCardView,
  campaignCardViews,
  endlessCardView,
  themeMessageKey,
} from '../../src/ui/levelCards'
import { CAMPAIGN_SIZE, levelByNumber, type Level } from '../../src/core/campaign'
import { saveLevelResult, type KeyValueStore } from '../../src/core/records'
import { THEME_IDS } from '../../src/core/theme'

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

function level(n: number): Level {
  const l = levelByNumber(n)
  if (l === undefined) throw new Error(`no level ${n}`)
  return l
}

describe('levelCardView', () => {
  it('never reveals a record for a locked level', () => {
    const store = createMemoryStore()
    // Record a result for level 3 without unlocking it (level 2 unbeaten).
    saveLevelResult(store, 3, 1000, 'gold')
    const view = levelCardView(store, level(3))
    expect(view.locked).toBe(true)
    expect(view.bestMs).toBeNull()
    expect(view.medal).toBe('none')
  })
})

describe('campaignCardViews', () => {
  it('has only level 1 unlocked on a fresh store', () => {
    const store = createMemoryStore()
    const unlocked = campaignCardViews(store).filter((v) => !v.locked)
    expect(unlocked.map((v) => v.number)).toEqual([1])
  })
})

describe('endlessCardView', () => {
  function beatWholeCampaign(store: KeyValueStore): void {
    for (let n = 1; n <= CAMPAIGN_SIZE; n++) saveLevelResult(store, n, 5000, 'gold')
  }

  it('is unlocked with best 0 when the campaign is complete but never played', () => {
    const store = createMemoryStore()
    beatWholeCampaign(store)
    expect(endlessCardView(store)).toEqual({ locked: false, best: 0 })
  })
})

describe('themeMessageKey', () => {
  it('maps every theme id to its own i18n key', () => {
    for (const id of THEME_IDS) {
      expect(themeMessageKey(id)).toBe(`theme.${id}`)
    }
  })
})
