import { useEffect, useRef, useState } from 'react'
import type { BoardSnapshot, HostSync } from './boardSync'
import { createBoardSync, createHostSync, SYNC_CHANNEL_NAME } from './boardSync'

const syncAvailable = () => typeof BroadcastChannel !== 'undefined'

/** Host console: keeps any open board window showing `snapshot`. */
export function useHostSync(snapshot: BoardSnapshot | null): void {
  const latest = useRef(snapshot)
  const sync = useRef<HostSync | null>(null)

  useEffect(() => {
    if (!syncAvailable()) return
    const host = createHostSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      () => latest.current,
    )
    sync.current = host
    return () => {
      sync.current = null
      host.close()
    }
  }, [])

  useEffect(() => {
    latest.current = snapshot
    if (snapshot) sync.current?.publish(snapshot)
  }, [snapshot])
}

/**
 * Board window: the latest snapshot from the host, or null until one arrives.
 * `onChange` hears each arrival with the snapshot it replaces.
 */
export function useBoardSync(
  onChange?: (prev: BoardSnapshot | null, next: BoardSnapshot) => void,
): BoardSnapshot | null {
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
    )
    return board.close
  }, [])
  return snapshot
}
