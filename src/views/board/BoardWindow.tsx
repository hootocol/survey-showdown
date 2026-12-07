import { useEffect, useState } from 'react'
import { useBoardSync } from '../../sync/useSync'
import { BoardScreen } from './BoardScreen'

/** The window shown on the TV: follows the host console and can go full screen. */
export function BoardWindow() {
  const snapshot = useBoardSync()
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  return (
    <>
      <BoardScreen snapshot={snapshot} />
      {!fullscreen && (
        <button
          type="button"
          className="fullscreen-button"
          onClick={() =>
            // A refused request (browser policy, embedded frame) just stays windowed.
            document.documentElement
              .requestFullscreen?.()
              .catch(() => undefined)
          }
        >
          Full screen
        </button>
      )}
    </>
  )
}
