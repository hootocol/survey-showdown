// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { currentState, redo, undo } from './history'
import { loadHistory, SAVE_FORMAT_VERSION, saveHistory } from './persistence'
import { STORAGE_KEYS } from '../storage'
import {
  bonusP1Answering,
  bonusP1Answers,
  bonusReveal,
  buzz,
  dispatchAll,
  faceoffWon,
  play,
  reveal,
  startGame,
  startRound,
  showQuestion,
} from './testFixtures'
import { BonusPhase, RoundPhase, Team } from './types'

function storeRaw(value: unknown) {
  localStorage.setItem(STORAGE_KEYS.GAME_HISTORY, JSON.stringify(value))
}

describe('saving and resuming a game', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips the history, including redo', () => {
    const history = undo(
      dispatchAll(
        startGame(),
        startRound(),
        showQuestion,
        reveal('q1-sandwiches'),
      ),
    )
    saveHistory(localStorage, history)
    expect(loadHistory(localStorage)).toEqual(history)
  })

  it('round-trips several undone events in the right order', () => {
    const history = undo(
      undo(
        dispatchAll(
          startGame(),
          startRound(),
          showQuestion,
          reveal('q1-sandwiches'),
        ),
      ),
    )
    saveHistory(localStorage, history)
    expect(loadHistory(localStorage)).toEqual(history)
  })

  it('resumes in the middle of the bonus round, undo included', () => {
    const history = undo(
      dispatchAll(...bonusP1Answering(), ...bonusP1Answers(), bonusReveal),
    )
    saveHistory(localStorage, history)
    const loaded = loadHistory(localStorage)!
    expect(loaded).toEqual(history)
    expect(currentState(loaded).bonus!.phase).toBe(BonusPhase.REVEALING)
    expect(currentState(redo(loaded)).bonus!.entries[0][0].textRevealed).toBe(
      true,
    )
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

  it('resumes a game saved before the face-off ended by itself (D46)', () => {
    // Then the host clicked who won after the top answer; now the reveal
    // ends the face-off, so that click would no longer replay.
    const events = [
      startGame(),
      startRound(),
      buzz(Team.A),
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
    ]
    storeRaw({ version: 1, history: { events, redoStack: [] } })
    const round = currentState(loadHistory(localStorage)!).round!
    expect(round.phase).toBe(RoundPhase.PLAYING)
    expect(round.controllingTeam).toBe(Team.A)
    expect(round.bank).toBe(40)
  })

  it('drops what an old save could redo: the old face-off took more answers', () => {
    const events = [
      startGame(),
      startRound(),
      buzz(Team.A),
      reveal('q1-sandwiches'),
    ]
    storeRaw({
      version: 1,
      history: { events, redoStack: [reveal('q1-chips')] },
    })
    const loaded = loadHistory(localStorage)!
    expect(loaded.redoStack).toEqual([])
    expect(currentState(loaded).round!.revealedIds).toEqual(['q1-sandwiches'])
  })

  it('resumes a game saved before the host showed each question (D51): it was up from the start', () => {
    const events = [startGame(), startRound(), buzz(Team.A), reveal('q1-chips')]
    storeRaw({
      version: 2,
      history: { events, redoStack: [reveal('q1-sandwiches')] },
    })
    const loaded = loadHistory(localStorage)!
    const round = currentState(loaded).round!
    expect(round.questionShown).toBe(true)
    expect(round.revealedIds).toEqual(['q1-chips'])
    // What it could redo is kept, after the question it now shows.
    expect(currentState(redo(loaded)).round!.revealedIds).toContain(
      'q1-sandwiches',
    )
  })

  it('keeps an old save undone back past a round start: redo starts it, then shows it (D51)', () => {
    storeRaw({
      version: 2,
      // The next to redo is last: the round start, then a reveal.
      history: {
        events: [startGame()],
        redoStack: [reveal('q1-chips'), buzz(Team.A), startRound()],
      },
    })
    const loaded = loadHistory(localStorage)!
    expect(loaded).not.toBeNull()
    const started = redo(loaded)
    expect(currentState(started).round!.questionShown).toBe(false)
    expect(currentState(redo(started)).round!.questionShown).toBe(true)
  })

  it('returns null for a save from a different format version', () => {
    storeRaw({
      version: SAVE_FORMAT_VERSION + 1,
      history: { events: [startGame()], redoStack: [] },
    })
    expect(loadHistory(localStorage)).toBeNull()
  })
})
