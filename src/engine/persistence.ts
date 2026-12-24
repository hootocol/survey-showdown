import type { GameHistory } from './history'
import { replay } from './history'
import type { GameEvent } from './types'
import { GameEventType } from './types'
import { STORAGE_KEYS } from '../storage'

/** Bump when the saved shape or event format changes; older saves are then converted or ignored. */
export const SAVE_FORMAT_VERSION = 2

/**
 * Saves from before the face-off ended by itself (D46). Without the buzz-ins,
 * the engine leaves each face-off to the host's click, as it was then; only
 * who answered first in past face-offs is lost. One with a double miss can't
 * replay now (it waits for the host to pick who goes next: D48), so it starts
 * fresh. Undone events are dropped too:
 * one taken under the old face-off rules may not redo now.
 */
const BEFORE_FACEOFF_ENDS = 1
const withoutBuzzes = (events: GameEvent[]) =>
  events.filter((event) => event.type !== GameEventType.FACEOFF_BUZZ)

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
    if (!isSavedGame(parsed)) return null
    let history = parsed.history
    if (parsed.version === BEFORE_FACEOFF_ENDS) {
      history = {
        events: withoutBuzzes(history.events),
        redoStack: [],
      }
    } else if (parsed.version !== SAVE_FORMAT_VERSION) {
      return null
    }
    const { events, redoStack } = history
    // Validate the whole chain, including events that could be redone
    // (the redo stack holds the most recently undone event last).
    replay([...events, ...[...redoStack].reverse()])
    return history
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
