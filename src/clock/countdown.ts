import { useEffect, useState } from 'react'
import type { BoardCue } from '../cues/boardCues'
import { Cue } from '../cues/boardCues'

/** The clock's last seconds: it ticks, and both screens show it in red. */
export const CLOCK_WARNING_SECONDS = 5
/** How often a running clock re-reads the time: smooth enough for whole seconds. */
const REFRESH_MS = 100

/** Whole seconds left, rounded up: the clock reads 1 until time is really up. */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000))
}

/**
 * The sound for the clock going from `before` to `after` seconds: a tick for
 * each of the last few, time up at zero. Nothing unless it actually counted down.
 */
export function clockCue(
  before: number | null,
  after: number | null,
): BoardCue | null {
  if (before === null || after === null || after >= before) return null
  if (after === 0) return { type: Cue.TIME_UP }
  return after <= CLOCK_WARNING_SECONDS ? { type: Cue.TICK } : null
}

/** Seconds left until `endsAt` (ms since epoch), updating as it runs; null if stopped. */
export function useCountdown(endsAt: number | null): number | null {
  // Each reading is stored with the clock it was taken for. A clock that changes
  // (started, or brought back by an undo) shows nothing until it is read afresh,
  // never a stale number, which could sound a false tick or time-up.
  const [reading, setReading] = useState<{
    endsAt: number | null
    now: number | null
  }>({ endsAt, now: null })
  useEffect(() => {
    if (endsAt === null) return
    const update = () => setReading({ endsAt, now: Date.now() })
    const first = setTimeout(update, 0)
    const timer = setInterval(update, REFRESH_MS)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
      // A stopped clock forgets its reading, even if the same clock comes back.
      setReading({ endsAt: null, now: null })
    }
  }, [endsAt])
  if (endsAt === null || reading.endsAt !== endsAt || reading.now === null) {
    return null
  }
  return secondsLeft(endsAt, reading.now)
}
