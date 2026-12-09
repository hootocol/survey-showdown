import { useEffect, useRef, useState } from 'react'

/** The score waits while the bank flies over to it (D42)... */
export const COUNT_UP_DELAY_MS = 1000
/** ...then counts up to its new value over this long. */
export const COUNT_UP_MS = 800
const STEP_MS = 30

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * A score as shown: it counts up to a higher value, after the bank has had time
 * to arrive. A lower value (an undo) shows at once, as does the first value.
 * `settled` is the last value it finished on: it changes once per count.
 */
export function useCountUp(target: number): {
  shown: number
  settled: number
} {
  const [shown, setShown] = useState(target)
  const [settled, setSettled] = useState(target)
  const current = useRef(target)

  useEffect(() => {
    const show = (value: number) => {
      current.current = value
      setShown(value)
      if (value === target) setSettled(value)
    }
    const from = current.current
    if (target <= from || reducedMotion()) {
      show(target)
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    let started = 0
    const step = () => {
      const t = Math.min(1, (Date.now() - started) / COUNT_UP_MS)
      // Eases out: quick at first, settling onto the new score.
      show(Math.round(from + (target - from) * (1 - (1 - t) ** 3)))
      if (t < 1) timer = setTimeout(step, STEP_MS)
    }
    timer = setTimeout(() => {
      started = Date.now()
      step()
    }, COUNT_UP_DELAY_MS)
    return () => clearTimeout(timer)
  }, [target])

  return { shown, settled }
}
