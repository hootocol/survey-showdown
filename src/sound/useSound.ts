import { useCallback, useRef, useState } from 'react'
import type { BoardCue } from '../cues/boardCues'
import type { SoundPlayer } from './sounds'
import { createSoundPlayer } from './sounds'

const audioAvailable = () => typeof AudioContext !== 'undefined'

/**
 * Sound for the board window. Browsers only allow audio after someone clicks or
 * presses a key in the page, so it starts off; `turnOn` must run from one.
 */
export function useSound() {
  const context = useRef<AudioContext | null>(null)
  const player = useRef<SoundPlayer | null>(null)
  const [on, setOn] = useState(false)
  const onRef = useRef(on)
  // Once the host picks on or off, nothing turns sound on for them again.
  const chosen = useRef(false)

  const setSound = useCallback((next: boolean) => {
    onRef.current = next
    setOn(next)
  }, [])

  const start = useCallback(() => {
    if (!audioAvailable()) return
    if (!context.current) {
      context.current = new AudioContext()
      player.current = createSoundPlayer(context.current)
    }
    void context.current.resume()
    setSound(true)
  }, [setSound])

  const turnOn = useCallback(() => {
    chosen.current = true
    start()
  }, [start])

  /** For the first full-screen click or F press: on, unless the host chose off. */
  const turnOnUnlessChosen = useCallback(() => {
    if (!chosen.current && !onRef.current) start()
  }, [start])

  const turnOff = useCallback(() => {
    chosen.current = true
    // Closing (not suspending) drops anything queued, so turning sound back on
    // can't release a backlog of stale sounds.
    void context.current?.close()
    context.current = null
    player.current = null
    setSound(false)
  }, [setSound])

  const play = useCallback((cues: readonly BoardCue[]) => {
    if (onRef.current) player.current?.play(cues)
  }, [])

  const stop = useCallback(() => player.current?.stop(), [])

  return {
    available: audioAvailable(),
    on,
    turnOn,
    turnOnUnlessChosen,
    turnOff,
    play,
    stop,
  }
}
