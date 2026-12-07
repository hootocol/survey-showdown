// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Cue } from '../cues/boardCues'
import { clockCue, secondsLeft, useCountdown } from './countdown'

describe('seconds left on the clock', () => {
  it('rounds up, so the clock shows 1 until time is really up', () => {
    expect(secondsLeft(10_000, 1_000)).toBe(9)
    expect(secondsLeft(10_000, 9_001)).toBe(1)
    expect(secondsLeft(10_000, 10_000)).toBe(0)
    expect(secondsLeft(10_000, 99_000)).toBe(0)
  })
})

describe('clock sounds', () => {
  it('ticks through the last five seconds, then sounds time up', () => {
    expect(clockCue(7, 6)).toBeNull()
    expect(clockCue(6, 5)).toEqual({ type: Cue.TICK })
    expect(clockCue(2, 1)).toEqual({ type: Cue.TICK })
    expect(clockCue(1, 0)).toEqual({ type: Cue.TIME_UP })
  })

  it('stays quiet when nothing counted down', () => {
    // Opening the board on a clock already at 3, or one already over.
    expect(clockCue(null, 3)).toBeNull()
    expect(clockCue(null, 0)).toBeNull()
    expect(clockCue(3, 3)).toBeNull()
    // A new clock starting, or the clock stopping.
    expect(clockCue(0, 25)).toBeNull()
    expect(clockCue(4, null)).toBeNull()
  })
})

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
  })
  afterEach(() => vi.useRealTimers())

  it('counts down to zero while the clock runs', () => {
    const { result } = renderHook(() => useCountdown(1_000_000 + 3_000))
    act(() => vi.advanceTimersByTime(0))
    expect(result.current).toBe(3)
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current).toBe(2)
    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current).toBe(0)
  })

  it('reads the time afresh when a stopped clock comes back (an undo)', () => {
    const endsAt = 1_000_000 + 8_000
    const { result, rerender } = renderHook(
      ({ end }: { end: number | null }) => useCountdown(end),
      { initialProps: { end: endsAt as number | null } },
    )
    act(() => vi.advanceTimersByTime(0))
    expect(result.current).toBe(8)
    rerender({ end: null })
    act(() => vi.advanceTimersByTime(30_000))
    rerender({ end: endsAt })
    // Never 8 then 0, which would sound time-up: blank until read, then 0.
    expect(result.current).toBeNull()
    act(() => vi.advanceTimersByTime(0))
    expect(result.current).toBe(0)
  })

  it("never shows one clock's reading for another", () => {
    const seen: (number | null)[] = []
    const { rerender } = renderHook(
      ({ end }: { end: number }) => {
        const value = useCountdown(end)
        seen.push(value)
        return value
      },
      { initialProps: { end: 1_000_000 + 8_000 } },
    )
    act(() => vi.advanceTimersByTime(0))
    // 30 s pass with no reading taken, then a new 10-second-left clock arrives.
    vi.setSystemTime(1_000_000 + 30_000)
    rerender({ end: 1_000_000 + 40_000 })
    act(() => vi.advanceTimersByTime(0))
    // Read against the old time it would show 40; it must only ever show 10.
    expect(seen).not.toContain(40)
    expect(seen.at(-1)).toBe(10)
  })

  it('shows nothing when no clock is running', () => {
    const { result } = renderHook(() => useCountdown(null))
    expect(result.current).toBeNull()
  })
})
