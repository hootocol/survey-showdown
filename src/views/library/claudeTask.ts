import { useCallback, useState } from 'react'
import { aiErrorMessage } from '../../ai/errors'

/** Shown while a request to Claude runs. */
export const WRITING = 'Claude is writing…'

/** "1 question", "3 questions". */
export const plural = (n: number, word: string) =>
  `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * One request to Claude at a time, from a button: whether it's running, and
 * what to tell the host afterwards (the task's own words, or why it failed).
 */
export function useClaudeTask() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const run = useCallback(async (task: () => Promise<string>) => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      setDone(await task())
    } catch (e) {
      setError(aiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }, [])

  /** Refuses before asking Claude, e.g. for a count out of range. */
  const refuse = useCallback((message: string) => {
    setDone(null)
    setError(message)
  }, [])

  const clear = useCallback(() => {
    setDone(null)
    setError(null)
  }, [])

  return { busy, error, done, run, refuse, clear }
}
