/** Pure view-models for the level-select screen, derived from the record store. */

import { CAMPAIGN, type Level } from '../core/campaign'
import type { Medal } from '../core/medal'
import {
  isLevelUnlocked,
  isEndlessUnlocked,
  loadLevelRecord,
  loadEndlessBest,
  type KeyValueStore,
} from '../core/records'
import type { ThemeId } from '../core/theme'
import type { MessageKey } from './i18n'

/** Everything a single level card needs to render, derived from the store. */
export interface LevelCardView {
  number: number
  /** Locked levels are not playable and hide their record. */
  locked: boolean
  /** Best medal earned so far (`'none'` if unlocked-but-unfinished / locked). */
  medal: Medal
  /** Best time in ms, or `null` if never finished (or locked). */
  bestMs: number | null
}

/** One campaign level's card: a locked level reports no medal and no best time;
 *  an unlocked one reflects its stored record. */
export function levelCardView(store: KeyValueStore, level: Level): LevelCardView {
  if (!isLevelUnlocked(store, level.number)) {
    return { number: level.number, locked: true, medal: 'none', bestMs: null }
  }
  const record = loadLevelRecord(store, level.number)
  return { number: level.number, locked: false, medal: record.bestMedal, bestMs: record.bestMs }
}

/** Cards for the whole campaign, in level order. */
export function campaignCardViews(store: KeyValueStore): LevelCardView[] {
  return CAMPAIGN.map((level) => levelCardView(store, level))
}

/** Everything the ENDLESS entry needs to render, derived from the store. */
export interface EndlessCardView {
  /** Locked until the whole campaign is complete (`isEndlessUnlocked`). */
  locked: boolean
  /** Best endless distance ever recorded (metres); 0 while locked / unplayed. */
  best: number
}

/** The endless entry: locked until the campaign is complete, then its best distance. */
export function endlessCardView(store: KeyValueStore): EndlessCardView {
  const locked = !isEndlessUnlocked(store)
  return { locked, best: locked ? 0 : loadEndlessBest(store) }
}

const THEME_MESSAGE_KEYS: Record<ThemeId, MessageKey> = {
  grassland: 'theme.grassland',
  desert: 'theme.desert',
  snow: 'theme.snow',
  night: 'theme.night',
  lava: 'theme.lava',
}

/** The i18n key for a theme's display name. */
export function themeMessageKey(themeId: ThemeId): MessageKey {
  return THEME_MESSAGE_KEYS[themeId]
}
