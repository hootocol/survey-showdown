/** Test helper: a stand-in for the browser's SpeechRecognition. */
import { vi } from 'vitest'

export interface FakeRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  started: boolean
  /** Speech so far: interim (still changing) or final. */
  /** `others`: the recognizer's less likely guesses at the same words. */
  say(text: string, isFinal?: boolean, others?: string[]): void
  /** The recognizer stops on its own (after a pause). */
  end(): void
  fail(error: string): void
  /** Overridable per recognizer: Chrome may end a stopped one late, or never. */
  stop(): void
  abort(): void
  onerror: ((event: { error: string }) => void) | null
}

/** Installs the stand-in on `window`; `last()` is the recognizer listening now. */
export function installFakeSpeech() {
  const instances: FakeRecognition[] = []
  class Recognition implements FakeRecognition {
    lang = ''
    continuous = true
    interimResults = false
    maxAlternatives = 0
    started = false
    onresult: ((event: unknown) => void) | null = null
    onerror: ((event: { error: string }) => void) | null = null
    onend: (() => void) | null = null
    onaudiostart: (() => void) | null = null
    onspeechstart: (() => void) | null = null
    private spoken = false
    constructor() {
      instances.push(this)
    }
    start() {
      this.started = true
      // The mic hears the room straight away.
      this.onaudiostart?.()
    }
    stop() {
      this.end()
    }
    abort() {
      this.onerror?.({ error: 'aborted' })
      this.end()
    }
    say(text: string, isFinal = true, others: string[] = []) {
      if (!this.spoken) this.onspeechstart?.()
      this.spoken = true
      const guesses = [text, ...others].map((transcript) => ({
        transcript,
        confidence: 0.9,
      }))
      const result = Object.assign(guesses, { isFinal })
      this.onresult?.({ results: Object.assign([result], { length: 1 }) })
    }
    end() {
      if (!this.started) return
      this.started = false
      this.onend?.()
    }
    fail(error: string) {
      this.onerror?.({ error })
      this.end()
    }
  }
  vi.stubGlobal('SpeechRecognition', Recognition)
  return { instances, last: () => instances.at(-1)! }
}
