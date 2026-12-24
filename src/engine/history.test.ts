import { describe, expect, it } from 'vitest'
import {
  canRedo,
  canUndo,
  currentState,
  dispatch,
  emptyHistory,
  redo,
  undo,
} from './history'
import {
  dispatchAll,
  makeQuestion,
  reveal,
  startGame,
  startRound,
  showQuestion,
} from './testFixtures'
import { GamePhase, GameRuleError } from './types'

describe('game history', () => {
  it('records events and derives the current state from them', () => {
    const history = dispatchAll(
      startGame(),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
    )
    expect(history.events).toHaveLength(4)
    expect(currentState(history).round!.bank).toBe(40)
  })

  it('does not record an event the rules reject', () => {
    const history = dispatchAll(startGame())
    expect(() => dispatch(history, reveal('q1-sandwiches'))).toThrow(
      GameRuleError,
    )
    expect(history.events).toHaveLength(1)
  })

  it('keeps its own copy of each event, so later edits to a question cannot change the game', () => {
    const question = makeQuestion()
    const history = dispatchAll(startGame(), startRound(question), showQuestion)
    question.answers[0].points = 99 // e.g. the survey editor changes the question
    const blanket = currentState(history).round!.question.answers.find(
      (a) => a.text === 'Blanket',
    )!
    expect(blanket.points).toBe(25)
  })

  it('undoes the last action', () => {
    const history = undo(
      dispatchAll(
        startGame(),
        startRound(),
        showQuestion,
        reveal('q1-sandwiches'),
      ),
    )
    expect(currentState(history).round!.bank).toBe(0)
    expect(history.redoStack).toHaveLength(1)
  })

  it('redoes an undone action', () => {
    const history = redo(
      undo(
        dispatchAll(
          startGame(),
          startRound(),
          showQuestion,
          reveal('q1-sandwiches'),
        ),
      ),
    )
    expect(currentState(history).round!.bank).toBe(40)
    expect(history.redoStack).toHaveLength(0)
  })

  it('can undo all the way back to before the game started', () => {
    const history = undo(
      undo(undo(dispatchAll(startGame(), startRound(), showQuestion))),
    )
    expect(currentState(history).phase).toBe(GamePhase.NOT_STARTED)
    expect(canUndo(history)).toBe(false)
  })

  it('clears redo once a new action is taken after undo', () => {
    const afterUndo = undo(
      dispatchAll(
        startGame(),
        startRound(),
        showQuestion,
        reveal('q1-sandwiches'),
      ),
    )
    expect(canRedo(afterUndo)).toBe(true)
    const history = dispatch(afterUndo, reveal('q1-blanket'))
    expect(canRedo(history)).toBe(false)
    expect(currentState(history).round!.bank).toBe(25)
  })

  it('ignores undo and redo when there is nothing to undo or redo', () => {
    expect(undo(emptyHistory)).toBe(emptyHistory)
    expect(redo(emptyHistory)).toBe(emptyHistory)
  })
})
