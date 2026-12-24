// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  reveal,
  startGame,
  startRound,
  showQuestion,
} from '../engine/testFixtures'
import { GamePhase } from '../engine/types'
import { dispatch } from '../engine/history'
import { saveHistory } from '../engine/persistence'
import { STORAGE_KEYS } from '../storage'
import { useGame } from './useGame'

describe('useGame', () => {
  beforeEach(() => localStorage.clear())

  it('applies actions and exposes the resulting state', () => {
    const { result } = renderHook(() => useGame(localStorage))
    act(() => {
      result.current.dispatch(startGame())
      result.current.dispatch(startRound())
      result.current.dispatch(showQuestion)
      result.current.dispatch(reveal('q1-sandwiches'))
    })
    expect(result.current.state.round!.bank).toBe(40)
    expect(result.current.error).toBeNull()
  })

  it('reports a rejected action instead of throwing, and records nothing', () => {
    const { result } = renderHook(() => useGame(localStorage))
    act(() => {
      result.current.dispatch(startGame())
    })
    let accepted = true
    act(() => {
      accepted = result.current.dispatch(reveal('q1-sandwiches'))
    })
    expect(accepted).toBe(false)
    expect(result.current.error).toMatch(/no round/i)
    expect(result.current.history.events).toHaveLength(1)
  })

  it('clears the error after the next accepted action', () => {
    const { result } = renderHook(() => useGame(localStorage))
    act(() => {
      result.current.dispatch(startGame())
      result.current.dispatch(reveal('nope'))
      result.current.dispatch(startRound())
      result.current.dispatch(showQuestion)
    })
    expect(result.current.error).toBeNull()
  })

  it('undoes and redoes', () => {
    const { result } = renderHook(() => useGame(localStorage))
    act(() => {
      result.current.dispatch(startGame())
      result.current.dispatch(startRound())
      result.current.dispatch(showQuestion)
      result.current.dispatch(reveal('q1-sandwiches'))
    })
    act(() => result.current.undo())
    expect(result.current.state.round!.bank).toBe(0)
    expect(result.current.canRedo).toBe(true)
    act(() => result.current.redo())
    expect(result.current.state.round!.bank).toBe(40)
  })

  it('saves after every change and resumes the saved game', () => {
    const first = renderHook(() => useGame(localStorage))
    act(() => {
      first.result.current.dispatch(startGame())
      first.result.current.dispatch(startRound())
      first.result.current.dispatch(showQuestion)
      first.result.current.dispatch(reveal('q1-blanket'))
    })
    first.unmount()

    const { result } = renderHook(() => useGame(localStorage))
    expect(result.current.state.round!.bank).toBe(25)
  })

  it("follows another host tab's saved changes", () => {
    const { result } = renderHook(() => useGame(localStorage))
    act(() => {
      result.current.dispatch(startGame())
      result.current.dispatch(startRound())
      result.current.dispatch(showQuestion)
    })
    // Another tab reveals an answer and saves.
    const other = dispatch(result.current.history, reveal('q1-drinks'))
    saveHistory(localStorage, other)
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEYS.GAME_HISTORY,
          newValue: localStorage.getItem(STORAGE_KEYS.GAME_HISTORY),
        }),
      )
    })
    expect(result.current.state.round!.bank).toBe(15)
  })

  it('keeps playing and reports it when the browser will not save', () => {
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    const { result } = renderHook(() => useGame(blocked))
    act(() => {
      result.current.dispatch(startGame())
    })
    expect(result.current.state.phase).toBe(GamePhase.IN_PROGRESS)
    expect(result.current.error).toMatch(/could not be saved/i)
  })

  it('starts over with a new game', () => {
    const { result } = renderHook(() => useGame(localStorage))
    act(() => {
      result.current.dispatch(startGame())
    })
    act(() => result.current.newGame())
    expect(result.current.state.phase).toBe(GamePhase.NOT_STARTED)
    expect(result.current.canUndo).toBe(false)
  })
})
