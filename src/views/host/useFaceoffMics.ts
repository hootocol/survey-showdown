import { useEffect, useRef, useState } from 'react'
import { TEAMS } from '../../engine/types'
import type { TeamId } from '../../engine/types'
import type { FaceoffMics } from '../../speech/faceoffMics'
import { faceoffMics } from '../../speech/faceoffMics'
import type { Frame } from '../../speech/micCheck'
import { FRAME_MS } from '../../speech/micCheck'
import type { StereoAudio } from '../../speech/stereoInput'
import type { TwoMics } from '../../speech/twoMics'

export const BuzzMessage = {
  CANT_OPEN:
    "The two mics couldn't open, so click who answered first. Run the mic check in Settings to see why.",
  UNDONE:
    'The mics already buzzed in for this pair, so after the undo, click who answered first.',
} as const

/** The face-off pair's mics, for the host screen (D47). */
export interface MicsNow {
  /** The mics are on for this pair: locking in, then listening for the buzz. */
  on: boolean
  /** Where the lock-in is; null until the mics have opened. */
  lock: FaceoffMics | null
  /** Each channel's level now, for the meters. */
  levels: Frame
  /** A note for the host, or null. */
  note: string | null
  /** The host takes this pair over: no lock-in, they click who answers first. */
  skip: () => void
}

const SILENT: Frame = [0, 0]

/**
 * The two-mic face-off (D35, D47): while a face-off pair can buzz in (`pair`
 * names it; null when none can), opens both mics, has each family lock in its
 * mic by saying its name, then calls `onBuzz` with the family whose mic talks
 * first. Each pair is buzzed in once: if the host undoes it, the mics would
 * only enter whoever is still talking, so the host clicks instead. Lets go of
 * the mics when done.
 */
export function useFaceoffMics(
  pair: string | null,
  mics: TwoMics | null,
  audio: StereoAudio,
  onBuzz: (team: TeamId) => void,
): MicsNow {
  const latest = useRef(onBuzz)
  useEffect(() => {
    latest.current = onBuzz
  })
  // The pair the mics wouldn't open for.
  const [failed, setFailed] = useState<string | null>(null)
  // The last pair the mics buzzed in for, and one the host skipped.
  const [buzzed, setBuzzed] = useState<string | null>(null)
  const [skipped, setSkipped] = useState<string | null>(null)
  const [lock, setLock] = useState<{ pair: string; mics: FaceoffMics } | null>(
    null,
  )
  const [levels, setLevels] = useState<Frame>(SILENT)
  const deviceId = mics?.deviceId ?? undefined
  const on =
    pair !== null && mics !== null && pair !== buzzed && pair !== skipped

  useEffect(() => {
    if (!on) return
    let done = false
    let stop = () => {}
    let timer: ReturnType<typeof setInterval> | undefined
    audio.open(deviceId).then(
      (opened) => {
        if (done) return opened.stop()
        stop = opened.stop
        const next = faceoffMics(TEAMS)
        let shown: FaceoffMics | null = null
        timer = setInterval(() => {
          if (done) return
          const frame = opened.read()
          setLevels(frame)
          const now = next(frame)
          if (now !== shown) {
            shown = now
            setLock({ pair, mics: now })
          }
          if (now.buzzed === null) return
          // One buzz per pair: the game moving on lets go of the mics.
          done = true
          clearInterval(timer)
          setBuzzed(pair)
          latest.current(now.buzzed)
        }, FRAME_MS)
      },
      () => {
        if (!done) setFailed(pair)
      },
    )
    return () => {
      done = true
      clearInterval(timer)
      stop()
    }
  }, [on, pair, deviceId, audio])

  const undone = pair !== null && mics !== null && pair === buzzed
  return {
    on,
    lock: on && lock?.pair === pair ? lock.mics : null,
    levels: on ? levels : SILENT,
    note: undone
      ? BuzzMessage.UNDONE
      : on && failed === pair
        ? BuzzMessage.CANT_OPEN
        : null,
    skip: () => setSkipped(pair),
  }
}
