import { useCallback, useEffect, useRef, useState } from 'react'

/** The parts of the browser's SpeechRecognition used here (Chrome, Edge: D9). */
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  /** The mic is picking up sound / someone talking (for the log). */
  onaudiostart: (() => void) | null
  onspeechstart: (() => void) | null
}
interface RecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
}
type RecognitionClass = new () => Recognition

function recognitionClass(): RecognitionClass | null {
  const w = window as unknown as Record<string, RecognitionClass | undefined>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Whether this browser can listen at all. */
export const speechSupported = () => recognitionClass() !== null

export const SpeechMessage = {
  BLOCKED:
    "The browser isn't allowed to use the microphone. Allow it from the address bar, then try again.",
  NO_MIC: 'No microphone was found.',
  NOTHING_HEARD: "Didn't hear anything. Try again.",
  OFFLINE: 'Speech recognition needs the internet.',
  FAILED: 'The mic stopped. Try again.',
} as const

/**
 * Guesses asked of the recognizer. A short word is easy to mishear ("pens" heard
 * as "pins"); the other guesses often hold the right one, for Claude to weigh.
 */
const GUESSES = 3

/**
 * "Star" said on its own: Chrome writes it as "*" ("a star" comes back as
 * "A *"), which Claude can't read as the word. A "*" after a letter is Chrome
 * hiding a swear word ("s***"), and stays.
 */
const LONE_STAR = /(?<!\S)\*/g
const STAR = 'star'

/** The words of every result, reading the `n`th guess of each (or the best). */
const guessAt = (results: RecognitionEvent['results'], n: number): string =>
  Array.from(results, (r) => (n < r.length ? r[n] : r[0]).transcript)
    .join('')
    .replace(LONE_STAR, STAR)
    .trim()

/**
 * Chrome stopping the mic by itself: not a failure, but an end like a pause.
 * Seen in play, we think, as a mic gone quiet partway through a turn. (Our own
 * aborts are never heard: see `drop`.)
 */
const ABORTED = 'aborted'
/** Chrome's timeout when nobody speaks: silence, not a fault. */
const NO_SPEECH = 'no-speech'
const ERRORS: Record<string, string> = {
  'not-allowed': SpeechMessage.BLOCKED,
  'service-not-allowed': SpeechMessage.BLOCKED,
  'audio-capture': SpeechMessage.NO_MIC,
  [NO_SPEECH]: SpeechMessage.NOTHING_HEARD,
  network: SpeechMessage.OFFLINE,
}

/** How long a new mic waits for the one before it to end. */
export const OLD_MIC_WAIT_MS = 1000
/** How long Chrome gets to stop the mic when asked, before it's switched off. */
export const STOP_WAIT_MS = 1500

/** What the mic did, for the host's mic log: to see where it stopped. */
export const SpeechLog = {
  ON: 'Mic on',
  SOUND: 'Chrome hears sound',
  SPEECH: 'Chrome hears speech',
  NOTHING: 'Mic off: nothing heard',
  ABORTED: 'Chrome stopped the mic by itself',
  WONT_START: "Mic wouldn't start",
  /** A replaced mic finally ending: Chrome may not free the mic till then. */
  OLD_ENDED: 'Old mic ended',
  WAITING: 'Waiting for the old mic to end',
  FORCED_OFF: "Chrome didn't stop the mic, so it was switched off",
  heard: (words: string) => `Heard “${words}”`,
  error: (code: string) => `Chrome error: ${code}`,
} as const

/**
 * Listens for one thing said (until a pause), showing the words as they come.
 * `listen(onDone, onSilence)` hands over the final words and the recognizer's
 * other, different guesses at them; nothing on an error. `onSilence` hears when
 * nothing at all was said. A dropped recognizer is never heard from again.
 */
export function useSpeech(
  /** Told each step the mic takes (SpeechLog). */
  log?: (line: string) => void,
) {
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [error, setError] = useState<string | null>(null)
  const current = useRef<Recognition | null>(null)
  const note = useRef(log)
  useEffect(() => {
    note.current = log
  })

  // A dropped recognizer Chrome hasn't ended yet, and a start waiting for it:
  // started meanwhile, a new one can lock up (heard sound, never speech, and
  // deaf to Stop). Seen in play.
  const ending = useRef<Recognition | null>(null)
  const pending = useRef<(() => void) | null>(null)
  const waitTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const stopTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const begun = useRef(new WeakSet<Recognition>())
  // How the current recognizer ends: what was heard is handed over.
  const finishCurrent = useRef<(() => void) | null>(null)

  const startPending = useCallback(() => {
    clearTimeout(waitTimer.current)
    const start = pending.current
    pending.current = null
    start?.()
  }, [])

  /** Stops the mic, unheard: its ending no longer touches this hook. */
  const drop = useCallback(() => {
    clearTimeout(waitTimer.current)
    clearTimeout(stopTimer.current)
    pending.current = null
    const recognition = current.current
    current.current = null
    if (!recognition) return
    // One never started won't end: nothing to wait for.
    if (begun.current.has(recognition)) ending.current = recognition
    recognition.abort()
  }, [])

  // Leaving the page stops the mic, and hands over nothing.
  useEffect(() => drop, [drop])

  const listen = useCallback(
    (
      onDone: (said: string, alternatives: string[]) => void,
      onSilence?: () => void,
    ) => {
      const Recognizer = recognitionClass()
      if (!Recognizer) return
      drop()
      const recognition = new Recognizer()
      recognition.lang = navigator.language || 'en-US'
      recognition.continuous = false
      recognition.interimResults = true
      recognition.maxAlternatives = GUESSES
      let words = ''
      let alternatives: string[] = []
      let failed = false
      let silent = false
      recognition.onresult = (event) => {
        if (current.current !== recognition) return
        words = guessAt(event.results, 0)
        const seen = new Set([words.toLowerCase()])
        alternatives = []
        for (let n = 1; n < GUESSES; n++) {
          const guess = guessAt(event.results, n)
          if (guess === '' || seen.has(guess.toLowerCase())) continue
          seen.add(guess.toLowerCase())
          alternatives.push(guess)
        }
        setHeard(words)
      }
      recognition.onerror = (event) => {
        if (current.current !== recognition) return
        if (event.error === ABORTED) {
          note.current?.(SpeechLog.ABORTED)
          return
        }
        note.current?.(SpeechLog.error(event.error))
        failed = true
        silent = event.error === NO_SPEECH
        setError(ERRORS[event.error] ?? SpeechMessage.FAILED)
      }
      const finish = () => {
        current.current = null
        clearTimeout(stopTimer.current)
        setListening(false)
        if (failed) {
          if (silent) onSilence?.()
          return
        }
        // Stopped early (by the host, or by Chrome), the last words heard count.
        if (words) {
          note.current?.(SpeechLog.heard(words))
          onDone(words, alternatives)
        } else {
          note.current?.(SpeechLog.NOTHING)
          setError(SpeechMessage.NOTHING_HEARD)
          onSilence?.()
        }
      }
      recognition.onend = () => {
        // A dropped recognizer ending, at once or (in Chrome) a moment later,
        // mustn't touch the one listening now; a new one may wait for it.
        if (current.current !== recognition) {
          note.current?.(SpeechLog.OLD_ENDED)
          if (ending.current === recognition) {
            ending.current = null
            startPending()
          }
          return
        }
        finish()
      }
      recognition.onaudiostart = () => {
        if (current.current === recognition) note.current?.(SpeechLog.SOUND)
      }
      recognition.onspeechstart = () => {
        if (current.current === recognition) note.current?.(SpeechLog.SPEECH)
      }
      setHeard('')
      setError(null)
      current.current = recognition
      finishCurrent.current = finish
      setListening(true)
      const begin = () => {
        if (current.current !== recognition) return
        try {
          note.current?.(SpeechLog.ON)
          recognition.start()
          begun.current.add(recognition)
        } catch {
          current.current = null
          setListening(false)
          setError(SpeechMessage.FAILED)
          note.current?.(SpeechLog.WONT_START)
        }
      }
      if (!ending.current) return begin()
      note.current?.(SpeechLog.WAITING)
      pending.current = begin
      // Chrome may never end it: don't wait for ever.
      waitTimer.current = setTimeout(() => {
        ending.current = null
        startPending()
      }, OLD_MIC_WAIT_MS)
    },
    [drop, startPending],
  )

  /**
   * Stops listening now; what was heard so far is handed over. If Chrome
   * doesn't end the mic soon (seen in play: Stop pressed four times, the mic
   * stayed on), it's switched off here.
   */
  const stop = useCallback(() => {
    const recognition = current.current
    const finish = finishCurrent.current
    if (!recognition || !finish) return
    if (!begun.current.has(recognition)) {
      // Still waiting for the old mic: it never starts.
      clearTimeout(waitTimer.current)
      pending.current = null
      return finish()
    }
    recognition.stop()
    clearTimeout(stopTimer.current)
    stopTimer.current = setTimeout(() => {
      if (current.current !== recognition) return
      note.current?.(SpeechLog.FORCED_OFF)
      // Off first, so a listen from the words handed over waits for it.
      ending.current = recognition
      current.current = null
      recognition.abort()
      finish()
    }, STOP_WAIT_MS)
  }, [])

  /** Stops listening now, handing over nothing. */
  const cancel = useCallback(() => {
    drop()
    setListening(false)
  }, [drop])

  return {
    supported: speechSupported(),
    listening,
    heard,
    error,
    listen,
    stop,
    cancel,
  }
}
