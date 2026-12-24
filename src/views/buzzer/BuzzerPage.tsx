import { useEffect, useRef, useState } from 'react'
import type { TeamId } from '../../engine/types'
import { DEFAULT_CONFIG, TEAMS } from '../../engine/types'
import type { Relay, RoomState } from '../../buzzers/relay'
import { isTeam, openRelay, RELAY_URL, roomFromLink } from '../../buzzers/relay'
import { STORAGE_KEYS } from '../../storage'
import { BuzzerText } from './buzzerText'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './buzzer.css'

const familyKey = (room: string) => `${STORAGE_KEYS.BUZZER_FAMILY}:${room}`
const readFamily = (room: string): TeamId | null => {
  const saved = localStorage.getItem(familyKey(room))
  return isTeam(saved) ? saved : null
}

/** Keeps the phone's screen on while it's a buzzer, where the browser can. */
function keepAwake() {
  navigator.wakeLock?.request('screen').catch(() => undefined)
}

/**
 * A family's phone as its face-off buzzer (D50): scanned in from the TV, then
 * one full-screen button in the family's colour. The first press to reach the
 * relay wins; a press before the buttons go on is just ignored there.
 */
export function BuzzerPage() {
  const [room, setRoom] = useState(() => roomFromLink(window.location.hash))
  // Another game's code opened in the same tab changes only the hash.
  useEffect(() => {
    const onHash = () => setRoom(roomFromLink(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  if (!room) {
    return (
      <main className="buzzer-pick">
        <p>{BuzzerText.BAD_LINK}</p>
      </main>
    )
  }
  return <Buzzer key={room} room={room} />
}

function Buzzer({ room }: { room: string }) {
  const [family, setFamily] = useState(() => readFamily(room))
  const [state, setState] = useState<RoomState | null>(null)
  const [connected, setConnected] = useState(false)
  const relay = useRef<Relay | null>(null)
  // The family as it is now, for the address when the connection comes back.
  const familyNow = useRef(family)
  useEffect(() => {
    familyNow.current = family
  }, [family])

  useEffect(() => {
    // The family the address carried, the last time it connected.
    let joinedAs: TeamId | null = null
    const opened = openRelay(
      () => {
        joinedAs = familyNow.current
        return `${RELAY_URL}/room/${room}?role=phone${joinedAs ? `&family=${joinedAs}` : ''}`
      },
      (message) => {
        if (message.t === 'state') setState(message)
      },
      (open) => {
        setConnected(open)
        // Picked while it was still connecting: the address didn't say.
        const f = familyNow.current
        if (open && f && f !== joinedAs) opened.send({ t: 'join', family: f })
      },
    )
    relay.current = opened
    // A screen lock lets the wake lock go: take it again on coming back.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && familyNow.current) {
        keepAwake()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    // Back with its family saved (a reload): stay awake from the start.
    if (familyNow.current) keepAwake()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      relay.current = null
      opened.close()
    }
  }, [room])

  const names = state?.names ?? DEFAULT_CONFIG.teamNames

  if (!family) {
    const pick = (team: TeamId) => {
      localStorage.setItem(familyKey(room), team)
      setFamily(team)
      relay.current?.send({ t: 'join', family: team })
      keepAwake()
    }
    return (
      <main className="buzzer-pick">
        <h1>{BuzzerText.PICK}</h1>
        {TEAMS.map((team) => (
          <button
            key={team}
            type="button"
            className={`buzzer-pick__family buzzer--${team}`}
            onClick={() => pick(team)}
          >
            {names[team]}
          </button>
        ))}
      </main>
    )
  }

  let text: string = BuzzerText.CONNECTING
  if (connected && state) {
    if (!state.host) text = BuzzerText.NO_HOST
    else if (state.live) text = BuzzerText.PRESS
    else if (state.winner === family) text = BuzzerText.FIRST
    else if (state.winner) text = BuzzerText.beatenBy(names[state.winner])
    else text = BuzzerText.WAIT
  }
  // Full colour to press, and for the family that was first; never while the
  // host's laptop is away, when a press wouldn't count.
  const bright =
    connected && state?.host === true && (state.live || state.winner === family)

  return (
    <main className="buzzer">
      <button
        type="button"
        className={`buzzer__pad buzzer--${family}${bright ? ' buzzer__pad--bright' : ''}`}
        // On the touch itself, not the lift: every millisecond counts.
        onPointerDown={() => {
          relay.current?.send({ t: 'press' })
          keepAwake()
        }}
      >
        <span className="buzzer__family">{names[family]}</span>
        <span className="buzzer__text">{text}</span>
      </button>
      <button
        type="button"
        className="buzzer__change"
        onClick={() => {
          localStorage.removeItem(familyKey(room))
          setFamily(null)
        }}
      >
        {BuzzerText.CHANGE}
      </button>
    </main>
  )
}
