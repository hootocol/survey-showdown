import type { GameHistory } from './history'
import { replay } from './history'

export const STORAGE_KEYS = {
  GAME_HISTORY: 'survey-showdown:game-history',
} as const

/** Bump when the saved shape or event format changes; older saves are then ignored. */
export const SAVE_FORMAT_VERSION = 1

interface SavedGame {
  version: number
  history: GameHistory
}

/** Saves the in-progress game so a refresh resumes exactly where play stopped. */
export function saveHistory(
  storage: Pick<Storage, 'setItem'>,
  history: GameHistory,
): void {
  const saved: SavedGame = { version: SAVE_FORMAT_VERSION, history }
  storage.setItem(STORAGE_KEYS.GAME_HISTORY, JSON.stringify(saved))
}

/** Loads the saved game, or null if there is none or it can't be replayed under the rules. */
export function loadHistory(
  storage: Pick<Storage, 'getItem'>,
): GameHistory | null {
  const raw = storage.getItem(STORAGE_KEYS.GAME_HISTORY)
  if (raw === null) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isSavedGame(parsed) || parsed.version !== SAVE_FORMAT_VERSION) {
      return null
    }
    const { events, redoStack } = parsed.history
    // Validate the whole chain, including events that could be redone
    // (the redo stack holds the most recently undone event last).
    replay([...events, ...[...redoStack].reverse()])
    return parsed.history
  } catch {
    return null
  }
}

function isSavedGame(value: unknown): value is SavedGame {
  if (typeof value !== 'object' || value === null) return false
  const { history } = value as Record<string, unknown>
  if (typeof history !== 'object' || history === null) return false
  const { events, redoStack } = history as Record<string, unknown>
  return Array.isArray(events) && Array.isArray(redoStack)
}
