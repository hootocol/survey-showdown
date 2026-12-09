// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COUNT_UP_DELAY_MS, COUNT_UP_MS, useCountUp } from './useCountUp'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('a score counting up', () => {
  it('starts at the score it is first given', () => {
    const { result } = renderHook(() => useCountUp(150))
    expect(result.current).toEqual({ shown: 150, settled: 150 })
  })

  it('says which score it last settled on, so it pops once it gets there', () => {
    const { result, rerender } = renderHook(({ to }) => useCountUp(to), {
      initialProps: { to: 100 },
    })
    rerender({ to: 230 })
    act(() => vi.advanceTimersByTime(COUNT_UP_DELAY_MS + COUNT_UP_MS / 2))
    expect(result.current.settled).toBe(100)
    act(() => vi.advanceTimersByTime(COUNT_UP_MS))
    expect(result.current).toEqual({ shown: 230, settled: 230 })
    rerender({ to: 100 })
    expect(result.current).toEqual({ shown: 100, settled: 100 })
  })

  it('waits for the bank to arrive, then counts up to the new score', () => {
    const { result, rerender } = renderHook(({ to }) => useCountUp(to), {
      initialProps: { to: 100 },
    })
    rerender({ to: 230 })
    act(() => vi.advanceTimersByTime(COUNT_UP_DELAY_MS - 50))
    expect(result.current.shown).toBe(100)
    act(() => vi.advanceTimersByTime(50 + COUNT_UP_MS / 2))
    expect(result.current.shown).toBeGreaterThan(100)
    expect(result.current.shown).toBeLessThan(230)
    act(() => vi.advanceTimersByTime(COUNT_UP_MS))
    expect(result.current.shown).toBe(230)
  })

  it('drops at once when points are taken back by an undo', () => {
    const { result, rerender } = renderHook(({ to }) => useCountUp(to), {
      initialProps: { to: 230 },
    })
    rerender({ to: 100 })
    expect(result.current.shown).toBe(100)
  })

  it('carries on from where it got to when the score changes mid-count', () => {
    const { result, rerender } = renderHook(({ to }) => useCountUp(to), {
      initialProps: { to: 0 },
    })
    rerender({ to: 200 })
    act(() => vi.advanceTimersByTime(COUNT_UP_DELAY_MS + COUNT_UP_MS / 2))
    const midway = result.current.shown
    rerender({ to: 0 })
    expect(result.current.shown).toBe(0)
    expect(midway).toBeGreaterThan(0)
    // The old count is called off: it doesn't carry on up to 200.
    act(() => vi.advanceTimersByTime(COUNT_UP_DELAY_MS + COUNT_UP_MS))
    expect(result.current.shown).toBe(0)
  })
})
