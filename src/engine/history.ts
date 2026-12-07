import { applyEvent, initialGameState } from './engine'
import type { GameEvent, GameState } from './types'

/**
 * The game is an event log. State is derived by replaying it, so undo is just
 * "drop the last event" and redo is "put it back". Logs are a few hundred events
 * at most, so replaying on every change is cheap.
 */
export interface GameHistory {
  events: GameEvent[]
  /** Undone events, most recently undone last. */
  redoStack: GameEvent[]
}

export const emptyHistory: GameHistory = { events: [], redoStack: [] }

export function replay(events: GameEvent[]): GameState {
  return events.reduce(applyEvent, initialGameState)
}

export function currentState(history: GameHistory): GameState {
  return replay(history.events)
}

/** Records an event. Throws GameRuleError (and records nothing) if the rules reject it. */
export function dispatch(history: GameHistory, event: GameEvent): GameHistory {
  // Keep a private copy so later edits to (say) a survey question can't rewrite the game.
  const recorded = structuredClone(event)
  applyEvent(currentState(history), recorded)
  return { events: [...history.events, recorded], redoStack: [] }
}

export function canUndo(history: GameHistory): boolean {
  return history.events.length > 0
}

export function canRedo(history: GameHistory): boolean {
  return history.redoStack.length > 0
}

export function undo(history: GameHistory): GameHistory {
  if (!canUndo(history)) return history
  const last = history.events[history.events.length - 1]
  return {
    events: history.events.slice(0, -1),
    redoStack: [...history.redoStack, last],
  }
}

export function redo(history: GameHistory): GameHistory {
  if (!canRedo(history)) return history
  const next = history.redoStack[history.redoStack.length - 1]
  return {
    events: [...history.events, next],
    redoStack: history.redoStack.slice(0, -1),
  }
}
