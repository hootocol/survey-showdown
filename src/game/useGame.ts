import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GameHistory } from '../engine/history'
import {
  canRedo,
  canUndo,
  currentState,
  dispatch as record,
  emptyHistory,
  redo as redoHistory,
  undo as undoHistory,
} from '../engine/history'
import { loadHistory, saveHistory } from '../engine/persistence'
import type { GameEvent } from '../engine/types'
import { GameRuleError } from '../engine/types'
import { STORAGE_KEYS } from '../storage'

export const SAVE_FAILED_MESSAGE =
  'This game could not be saved in this browser. Play continues, but a reload will lose it.'

type GameStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Host-side game state: the event log, saved after every change and resumed on
 * reload. Rejected actions and failed saves are reported through `error` rather
 * than thrown. Another host tab's saves are adopted, so two consoles can't drift
 * apart or overwrite each other's game.
 */
export function useGame(storage: GameStorage) {
  const [history, setHistory] = useState<GameHistory>(
    () => loadHistory(storage) ?? emptyHistory,
  )
  const [error, setError] = useState<string | null>(null)
  // The latest history, so several dispatches in one handler build on each other.
  const historyRef = useRef(history)

  const adopt = useCallback((next: GameHistory) => {
    historyRef.current = next
    setHistory(next)
  }, [])

  /** Adopt and save a change made here; the error reflects whether it saved. */
  const commit = useCallback(
    (next: GameHistory) => {
      adopt(next)
      try {
        saveHistory(storage, next)
        setError(null)
      } catch {
        setError(SAVE_FAILED_MESSAGE)
      }
    },
    [storage, adopt],
  )

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEYS.GAME_HISTORY) return
      adopt(loadHistory(storage) ?? emptyHistory)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storage, adopt])

  const dispatch = useCallback(
    (event: GameEvent): boolean => {
      try {
        commit(record(historyRef.current, event))
        return true
      } catch (e) {
        if (!(e instanceof GameRuleError)) throw e
        setError(e.message)
        return false
      }
    },
    [commit],
  )

  const undo = useCallback(
    () => commit(undoHistory(historyRef.current)),
    [commit],
  )
  const redo = useCallback(
    () => commit(redoHistory(historyRef.current)),
    [commit],
  )
  const newGame = useCallback(() => commit(emptyHistory), [commit])

  const state = useMemo(() => currentState(history), [history])

  return {
    state,
    history,
    error,
    dispatch,
    undo,
    redo,
    newGame,
    canUndo: canUndo(history),
    canRedo: canRedo(history),
  }
}
