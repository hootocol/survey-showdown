import { useEffect, useRef, useState } from 'react'
import { buzzDetector, FRAME_MS } from '../../speech/micCheck'
import type { StereoAudio, StereoInput } from '../../speech/stereoInput'
import type { TwoMics } from '../../speech/twoMics'

export const BuzzMessage = {
  CANT_OPEN:
    "The two mics couldn't open, so click who answered first. Run the mic check in Settings to see why.",
  UNDONE:
    'The mics already buzzed in for this pair, so after the undo, click who answered first.',
} as const

/**
 * The two-mic face-off's buzzer (D35): while a face-off pair can buzz in
 * (`pair` names it; null when none can), listens on both channels and calls
 * `onBuzz` with the first to talk. Each pair is buzzed in once: if the host
 * undoes it, the mics would only enter whoever is still talking, so the host
 * clicks instead. Lets go of the mics when done. Returns a note for the host.
 */
export function useBuzzIn(
  pair: string | null,
  mics: TwoMics | null,
  audio: StereoAudio,
  onBuzz: (channel: 0 | 1) => void,
): string | null {
  const latest = useRef(onBuzz)
  useEffect(() => {
    latest.current = onBuzz
  })
  const [error, setError] = useState<string | null>(null)
  // The last pair the mics buzzed in for.
  const [buzzed, setBuzzed] = useState<string | null>(null)
  const deviceId = mics?.deviceId ?? undefined
  const on = pair !== null && mics !== null && pair !== buzzed

  useEffect(() => {
    if (!on) return
    let done = false
    let input: StereoInput | null = null
    let timer: ReturnType<typeof setInterval> | undefined
    audio.open(deviceId).then(
      (opened) => {
        if (done) return opened.stop()
        input = opened
        setError(null)
        const detect = buzzDetector()
        timer = setInterval(() => {
          const channel = detect(opened.read())
          if (channel === null || done) return
          // One buzz per pair: the game moving on lets go of the mics.
          done = true
          clearInterval(timer)
          setBuzzed(pair)
          latest.current(channel)
        }, FRAME_MS)
      },
      () => {
        if (!done) setError(BuzzMessage.CANT_OPEN)
      },
    )
    return () => {
      done = true
      clearInterval(timer)
      input?.stop()
    }
  }, [on, pair, deviceId, audio])

  if (pair !== null && mics !== null && pair === buzzed) {
    return BuzzMessage.UNDONE
  }
  return on ? error : null
}
