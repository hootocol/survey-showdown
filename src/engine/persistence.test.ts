// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { undo } from './history'
import { loadHistory, SAVE_FORMAT_VERSION, saveHistory } from './persistence'
import { STORAGE_KEYS } from '../storage'
import { dispatchAll, reveal, startGame, startRound } from './testFixtures'

function storeRaw(value: unknown) {
  localStorage.setItem(STORAGE_KEYS.GAME_HISTORY, JSON.stringify(value))
}

describe('saving and resuming a game', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips the history, including redo', () => {
    const history = undo(
      dispatchAll(startGame(), startRound(), reveal('q1-sandwiches')),
    )
    saveHistory(localStorage, history)
    expect(loadHistory(localStorage)).toEqual(history)
  })

  it('round-trips several undone events in the right order', () => {
    const history = undo(
      undo(dispatchAll(startGame(), startRound(), reveal('q1-sandwiches'))),
    )
    saveHistory(localStorage, history)
    expect(loadHistory(localStorage)).toEqual(history)
  })

  it('returns null when nothing is saved', () => {
    expect(loadHistory(localStorage)).toBeNull()
  })

  it('returns null for unreadable data', () => {
    localStorage.setItem(STORAGE_KEYS.GAME_HISTORY, '{not json')
    expect(loadHistory(localStorage)).toBeNull()
  })

  it('returns null when the saved events break the rules', () => {
    storeRaw({
      version: SAVE_FORMAT_VERSION,
      history: { events: [reveal('q1-sandwiches')], redoStack: [] },
    })
    expect(loadHistory(localStorage)).toBeNull()
  })

  it('returns null when an event that could be redone breaks the rules', () => {
    storeRaw({
      version: SAVE_FORMAT_VERSION,
      history: { events: [startGame()], redoStack: [reveal('q1-sandwiches')] },
    })
    expect(loadHistory(localStorage)).toBeNull()
  })

  it('returns null when the saved data has the wrong shape', () => {
    storeRaw({ version: SAVE_FORMAT_VERSION, history: { events: 'nope' } })
    expect(loadHistory(localStorage)).toBeNull()
  })

  it('returns null for a save from a different format version', () => {
    storeRaw({
      version: SAVE_FORMAT_VERSION + 1,
      history: { events: [startGame()], redoStack: [] },
    })
    expect(loadHistory(localStorage)).toBeNull()
  })
})
