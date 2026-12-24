import { useEffect, useRef, useState } from 'react'
import { clockCue, useCountdown } from '../../clock/countdown'
import { boardCues, Cue, wentBackwards } from '../../cues/boardCues'
import { useSound } from '../../sound/useSound'
import { useBoardSync } from '../../sync/useSync'
import type { BuzzFlash, RoundCard, StrikeFlash } from './BoardScreen'
import { BoardScreen } from './BoardScreen'
import { BoardControl, FULL_SCREEN_KEY } from './controls'
import { roundTitle } from './roundTitle'

function toggleFullscreen() {
  // A refused request (browser policy, embedded frame) just stays windowed.
  const request = document.fullscreenElement
    ? document.exitFullscreen?.()
    : document.documentElement.requestFullscreen?.()
  request?.catch(() => undefined)
}

/**
 * The window shown on the TV: follows the host console, plays the sounds and
 * strike flashes for each change, and can go full screen (button or F key).
 */
export function BoardWindow() {
  const sound = useSound()
  const { turnOnUnlessChosen, play } = sound
  const [flash, setFlash] = useState<StrikeFlash | null>(null)
  const [roundCard, setRoundCard] = useState<RoundCard | null>(null)
  const [buzzFlash, setBuzzFlash] = useState<BuzzFlash | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  const snapshot = useBoardSync(
    (prev, next) => {
      // An undo cuts off whatever the undone action was still playing.
      if (prev && wentBackwards(prev.view, next.view)) {
        sound.stop()
        setRoundCard(null)
      }
      // A phone buzzed in first (D50): a beep at once, cutting off anything
      // still playing (the round's sting), and that family's panel flashes.
      // Not for one already in when this window opened.
      const buzzed = next.buzzers?.buzzed ?? null
      if (prev && buzzed && buzzed.at !== prev.buzzers?.buzzed?.at) {
        sound.stop()
        sound.play([{ type: Cue.BUZZED }])
        // The round's title card would hide the flash.
        setRoundCard(null)
        setBuzzFlash({ team: buzzed.team, id: buzzed.at })
      }
      // The question going up (D51): the face-off starts, so nothing covers it.
      if (prev && !prev.view.questionText && next.view.questionText) {
        setRoundCard(null)
      }
      const cues = boardCues(prev?.view ?? null, next.view)
      if (cues.length === 0) return
      sound.play(cues)
      const title = cues.some((cue) => cue.type === Cue.ROUND_START)
        ? roundTitle(next.view)
        : null
      if (title) setRoundCard({ ...title, id: Date.now() })
      const strike = cues.find((cue) => cue.type === Cue.STRIKE)
      if (strike) setFlash({ marks: strike.marks, id: Date.now() })
    },
    // The host is told when the TV goes full screen or sound goes on (D43).
    { fullscreen, soundOn: sound.on },
  )

  // The bonus round's clock: shown on the board, ticking through its last seconds.
  const clockEndsAt = snapshot?.view.bonus?.clockEndsAt ?? null
  const clockSeconds = useCountdown(clockEndsAt)
  // The last reading, and which clock it was from: a different clock never ticks
  // off the old one's reading.
  const lastClock = useRef<{ endsAt: number | null; seconds: number | null }>({
    endsAt: null,
    seconds: null,
  })
  useEffect(() => {
    const before =
      lastClock.current.endsAt === clockEndsAt
        ? lastClock.current.seconds
        : null
    lastClock.current = { endsAt: clockEndsAt, seconds: clockSeconds }
    const cue = clockCue(before, clockSeconds)
    if (cue) play([cue])
  }, [clockEndsAt, clockSeconds, play])

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== FULL_SCREEN_KEY || event.repeat) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      turnOnUnlessChosen()
      toggleFullscreen()
    }
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [turnOnUnlessChosen])

  return (
    <>
      <BoardScreen
        snapshot={snapshot}
        strikeFlash={flash}
        onStrikeFlashEnd={() => setFlash(null)}
        roundCard={roundCard}
        onRoundCardEnd={() => setRoundCard(null)}
        clockSeconds={clockSeconds}
        buzzFlash={buzzFlash}
        onBuzzFlashEnd={() => setBuzzFlash(null)}
      />
      {!fullscreen && (
        <div className="board-controls">
          {sound.available && (
            <button
              type="button"
              className="board-controls__button"
              aria-pressed={sound.on}
              onClick={sound.on ? sound.turnOff : sound.turnOn}
            >
              {sound.on ? BoardControl.SOUND_OFF : BoardControl.SOUND_ON}
            </button>
          )}
          <button
            type="button"
            className="board-controls__button"
            aria-keyshortcuts="F"
            onClick={() => {
              // Going full screen is the usual first click on the TV: start sound
              // too, unless the host has already chosen.
              sound.turnOnUnlessChosen()
              toggleFullscreen()
            }}
          >
            {BoardControl.FULL_SCREEN}
          </button>
        </div>
      )}
    </>
  )
}
