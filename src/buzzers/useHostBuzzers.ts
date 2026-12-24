import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameEvent, GameState, TeamId } from '../engine/types'
import { DEFAULT_CONFIG } from '../engine/types'
import { STORAGE_KEYS } from '../storage'
import { acceptsBuzz, buzzersWanted, roomAction } from './plan'
import type { Relay, RoomState } from './relay'
import { freshHostRoom, hostRoom, hostUrl, joinLink, openRelay } from './relay'

/** A phone's press that the game took, for the TV's beep and flash. */
export interface Buzzed {
  team: TeamId
  /** When it came: each new one beeps once. */
  at: number
}

export interface HostBuzzers {
  /** What a family's phone scans to join. */
  joinUrl: string
  /** The relay is reachable. Without it the host just clicks who was first. */
  connected: boolean
  phones: Record<TeamId, number>
  buzzed: Buzzed | null
  /** A new game: a new room, leaving the last game's phones behind. */
  newRoom: () => void
}

const NO_PHONES: Record<TeamId, number> = { A: 0, B: 0 }
/** The relay takes names up to this long. */
const NAME_MAX = 40
const named = (name: string, fallback: string) =>
  (name.trim() || fallback).slice(0, NAME_MAX)

/**
 * The host's side of the phone buzzers (D50). Turns the phones' buttons on for
 * each question's opening face-off pair, and enters the first press as who
 * answers first, exactly as the host's own click does. The host's buttons
 * always still work: with no phones, or no relay, nothing here gets in the way.
 */
export function useHostBuzzers(
  state: GameState,
  dispatch: (event: GameEvent) => boolean,
): HostBuzzers {
  const [room, setRoom] = useState(() => hostRoom(localStorage))
  const newRoom = useCallback(() => setRoom(freshHostRoom(localStorage)), [])
  const [connected, setConnected] = useState(false)
  const [roomState, setRoomState] = useState<RoomState | null>(null)
  const [buzzed, setBuzzed] = useState<Buzzed | null>(null)
  const relay = useRef<Relay | null>(null)
  const latest = useRef({ state, dispatch })
  useEffect(() => {
    latest.current = { state, dispatch }
  })
  // The face-off the buttons were last turned on for, and a number for the next:
  // from the clock, so a reload never reuses one the room already has.
  const sent = useRef<string | null>(null)
  const seq = useRef(0)

  useEffect(() => {
    seq.current = Date.now()
    const opened = openRelay(
      () => hostUrl(room),
      (message) => {
        if (message.t === 'state') setRoomState(message)
        if (message.t !== 'buzz') return
        const event = acceptsBuzz(latest.current.state, message)
        if (event && latest.current.dispatch(event)) {
          setBuzzed({ team: message.family, at: Date.now() })
          // The relay tells the host first and everyone a moment later: until
          // then the room still looks live, which would read as the host
          // having clicked instead and turn the phones' winner off.
          setRoomState(
            (room) => room && { ...room, live: false, winner: message.family },
          )
        }
      },
      (open) => {
        setConnected(open)
        if (!open) {
          sent.current = null
          setRoomState(null)
        }
      },
      // Not this browser's room any more (it sat idle and was cleared, and
      // someone else has it): start a new one, for the phones to scan again.
      newRoom,
    )
    relay.current = opened
    return () => {
      relay.current = null
      opened.close()
      // Off to another room: nothing here is true of it.
      setConnected(false)
      setRoomState(null)
      sent.current = null
    }
  }, [room, newRoom])

  // Another host tab started a new game's room: the same room in both, so the
  // TV shows one code.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEYS.BUZZER_ROOM) return
      const saved = hostRoom(localStorage)
      setRoom((now) => (now.id === saved.id ? now : saved))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const { A, B } = state.config.teamNames
  useEffect(() => {
    if (connected) {
      relay.current?.send({
        t: 'names',
        A: named(A, DEFAULT_CONFIG.teamNames.A),
        B: named(B, DEFAULT_CONFIG.teamNames.B),
      })
    }
  }, [connected, A, B])

  const wanted = JSON.stringify(buzzersWanted(state))
  useEffect(() => {
    // Once the room has said where it is.
    if (!connected || !roomState) return
    const action = roomAction(
      JSON.parse(wanted),
      roomState,
      sent.current,
      seq.current,
    )
    if (!action) return
    if (action.t === 'arm') {
      sent.current = action.id
      seq.current++
    } else {
      // Off: an undo turns them on again with a new id.
      sent.current = null
    }
    relay.current?.send(action)
  }, [connected, roomState, wanted])

  return {
    joinUrl: joinLink(
      `${window.location.origin}${window.location.pathname}`,
      room.id,
    ),
    connected,
    phones: roomState?.phones ?? NO_PHONES,
    buzzed,
    newRoom,
  }
}
