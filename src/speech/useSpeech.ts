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
const ABORTED_NOTE = 'Speech: Chrome stopped the mic by itself.'
/** Chrome's timeout when nobody speaks: silence, not a fault. */
const NO_SPEECH = 'no-speech'
const ERRORS: Record<string, string> = {
  'not-allowed': SpeechMessage.BLOCKED,
  'service-not-allowed': SpeechMessage.BLOCKED,
  'audio-capture': SpeechMessage.NO_MIC,
  [NO_SPEECH]: SpeechMessage.NOTHING_HEARD,
  network: SpeechMessage.OFFLINE,
}

/**
 * Listens for one thing said (until a pause), showing the words as they come.
 * `listen(onDone, onSilence)` hands over the final words and the recognizer's
 * other, different guesses at them; nothing on an error. `onSilence` hears when
 * nothing at all was said. A dropped recognizer is never heard from again.
 */
export function useSpeech() {
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [error, setError] = useState<string | null>(null)
  const current = useRef<Recognition | null>(null)

  /** Stops the mic, unheard: its ending no longer touches this hook. */
  const drop = useCallback(() => {
    const recognition = current.current
    current.current = null
    recognition?.abort()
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
          // A trace, to confirm the cause if the mic goes quiet again.
          console.warn(ABORTED_NOTE)
          return
        }
        failed = true
        silent = event.error === NO_SPEECH
        setError(ERRORS[event.error] ?? SpeechMessage.FAILED)
      }
      recognition.onend = () => {
        // A dropped recognizer ending, at once or (in Chrome) a moment later,
        // mustn't touch the one listening now.
        if (current.current !== recognition) return
        current.current = null
        setListening(false)
        if (failed) {
          if (silent) onSilence?.()
          return
        }
        // Stopped early (by the host, or by Chrome), the last words heard count.
        if (words) {
          onDone(words, alternatives)
        } else {
          setError(SpeechMessage.NOTHING_HEARD)
          onSilence?.()
        }
      }
      setHeard('')
      setError(null)
      current.current = recognition
      try {
        recognition.start()
        setListening(true)
      } catch {
        current.current = null
        // The recognizer aborted above may not have ended yet, and never will
        // for this hook: it isn't the current one any more.
        setListening(false)
        setError(SpeechMessage.FAILED)
      }
    },
    [drop],
  )

  /** Stops listening now; what was heard so far is handed over. */
  const stop = useCallback(() => current.current?.stop(), [])

  return {
    supported: speechSupported(),
    listening,
    heard,
    error,
    listen,
    stop,
  }
}
