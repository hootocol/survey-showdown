import { useEffect, useState } from 'react'
import { boardCues, Cue, wentBackwards } from '../../cues/boardCues'
import { useSound } from '../../sound/useSound'
import { useBoardSync } from '../../sync/useSync'
import type { StrikeFlash } from './BoardScreen'
import { BoardScreen } from './BoardScreen'

const FULLSCREEN_KEY = 'f'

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
  const { turnOnUnlessChosen } = sound
  const [flash, setFlash] = useState<StrikeFlash | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  const snapshot = useBoardSync((prev, next) => {
    // An undo cuts off whatever the undone action was still playing.
    if (prev && wentBackwards(prev.view, next.view)) sound.stop()
    const cues = boardCues(prev?.view ?? null, next.view)
    if (cues.length === 0) return
    sound.play(cues)
    const strike = cues.find((cue) => cue.type === Cue.STRIKE)
    if (strike) setFlash({ marks: strike.marks, id: Date.now() })
  })

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== FULLSCREEN_KEY || event.repeat) return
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
              {sound.on ? 'Turn sound off' : 'Turn sound on'}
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
            Full screen
          </button>
        </div>
      )}
    </>
  )
}
