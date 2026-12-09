import { useEffect, useRef, useState } from 'react'
import type {
  BoardSnapshot,
  BoardStatus,
  BoardSync,
  HostSync,
} from './boardSync'
import {
  createBoardSync,
  createHostSync,
  NEW_BOARD_STATUS,
  SYNC_CHANNEL_NAME,
} from './boardSync'

const syncAvailable = () => typeof BroadcastChannel !== 'undefined'

/**
 * How often the host asks the board window how it is (D43). The host asks, not
 * the board: the host is on screen, while Chrome slows the timers of a window
 * left hidden, and messages still reach a hidden window at once.
 */
export const BOARD_POLL_MS = 2000
/** How long the host waits without a word before taking the board as closed. */
export const BOARD_SILENT_MS = 6000

/**
 * Host console: keeps any open board window showing `snapshot`. Returns the
 * board's state as it last reported it, or null while no board window is open.
 */
export function useHostSync(
  snapshot: BoardSnapshot | null,
): BoardStatus | null {
  const latest = useRef(snapshot)
  const sync = useRef<HostSync | null>(null)
  const [status, setStatus] = useState<BoardStatus | null>(null)

  useEffect(() => {
    if (!syncAvailable()) return
    // A board window that's closed without a word (a crash, a closed laptop
    // lid) goes quiet: after a while without a report, it counts as gone.
    let silent: ReturnType<typeof setTimeout> | undefined
    const host = createHostSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      () => latest.current,
      (next) => {
        clearTimeout(silent)
        setStatus(next)
        if (next) silent = setTimeout(() => setStatus(null), BOARD_SILENT_MS)
      },
    )
    sync.current = host
    const poll = setInterval(host.requestStatus, BOARD_POLL_MS)
    return () => {
      clearInterval(poll)
      clearTimeout(silent)
      sync.current = null
      host.close()
    }
  }, [])

  useEffect(() => {
    latest.current = snapshot
    if (snapshot) sync.current?.publish(snapshot)
  }, [snapshot])

  return status
}

/**
 * Board window: the latest snapshot from the host, or null until one arrives.
 * `onChange` hears each arrival with the snapshot it replaces. The host is told
 * `status` as it opens, whenever it changes, and whenever the host asks.
 */
export function useBoardSync(
  onChange?: (prev: BoardSnapshot | null, next: BoardSnapshot) => void,
  status: BoardStatus = NEW_BOARD_STATUS,
): BoardSnapshot | null {
  const sync = useRef<BoardSync | null>(null)
  const currentStatus = useRef(status)
  const { fullscreen, soundOn } = status
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null)
  const latest = useRef<BoardSnapshot | null>(null)
  const listener = useRef(onChange)
  useEffect(() => {
    listener.current = onChange
  })

  useEffect(() => {
    if (!syncAvailable()) return
    const board = createBoardSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      (next) => {
        const prev = latest.current
        latest.current = next
        setSnapshot(next)
        listener.current?.(prev, next)
      },
      () => currentStatus.current,
    )
    sync.current = board
    // A closed window tells the host straight away, not after it goes quiet.
    window.addEventListener('pagehide', board.close)
    return () => {
      window.removeEventListener('pagehide', board.close)
      sync.current = null
      board.close()
    }
  }, [])

  useEffect(() => {
    currentStatus.current = { fullscreen, soundOn }
    sync.current?.sendStatus()
  }, [fullscreen, soundOn])

  return snapshot
}
