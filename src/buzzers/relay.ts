import type { TeamId } from '../engine/types'
import { STORAGE_KEYS } from '../storage'

/**
 * The phone buzzers' relay (D50): a Cloudflare Worker of the user's own, in
 * `relay/`. One room per game; the first press to arrive wins there.
 */
export const RELAY_URL = 'wss://survey-showdown-buzzers.codepro-7b1.workers.dev'

/** How long a dropped connection waits before trying again, doubling each time. */
export const RECONNECT_MS = 1000
/** The longest it waits between tries. */
export const RECONNECT_MAX_MS = 30_000
/** How the relay ends a host connection whose key isn't the room's (relay/src/index.ts). */
export const NOT_HOST_CODE = 4003

/** The room as the relay tells every phone and the host. */
export interface RoomState {
  names: Record<TeamId, string>
  /** The face-off the buttons are on for, or null. */
  armed: string | null
  live: boolean
  winner: TeamId | null
  presses: { family: TeamId; ms: number }[]
  phones: Record<TeamId, number>
  /** The host's laptop is connected. */
  host: boolean
}

export type RelayMessage =
  | ({ t: 'state' } & RoomState)
  | { t: 'buzz'; family: TeamId; id: string }
  | { t: 'pong'; n: number }

/** What the game sends the relay. */
export type ToRelay =
  | { t: 'names'; A: string; B: string }
  | { t: 'arm'; id: string }
  | { t: 'disarm' }
  | { t: 'join'; family: TeamId }
  | { t: 'press' }

export const isTeam = (v: unknown): v is TeamId => v === 'A' || v === 'B'

export function parseRelayMessage(raw: string): RelayMessage | null {
  let m: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    m = parsed as Record<string, unknown>
  } catch {
    return null
  }
  if (m.t === 'buzz') {
    return isTeam(m.family) && typeof m.id === 'string'
      ? { t: 'buzz', family: m.family, id: m.id }
      : null
  }
  if (m.t === 'state') {
    const names = m.names as Record<string, unknown> | undefined
    const phones = m.phones as Record<string, unknown> | undefined
    const ok =
      typeof names?.A === 'string' &&
      typeof names.B === 'string' &&
      typeof phones?.A === 'number' &&
      typeof phones.B === 'number' &&
      (m.armed === null || typeof m.armed === 'string') &&
      (m.winner === null || isTeam(m.winner)) &&
      Array.isArray(m.presses)
    return ok ? (m as unknown as RelayMessage) : null
  }
  return null
}

export interface Relay {
  send(message: ToRelay): void
  close(): void
}

/**
 * A connection to a room that connects again by itself when it drops (a phone
 * locking, Wi-Fi blinking), at the address `url` gives then, waiting longer
 * after each failed try. It gives up only when the room refuses this host.
 */
export function openRelay(
  url: () => string,
  onMessage: (message: RelayMessage) => void,
  onConnected: (connected: boolean) => void,
  onRefused: () => void = () => {},
): Relay {
  let ws: WebSocket | null = null
  let closed = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let wait = RECONNECT_MS
  const connect = () => {
    const socket = new WebSocket(url())
    ws = socket
    socket.onopen = () => {
      wait = RECONNECT_MS
      onConnected(true)
    }
    socket.onmessage = (event: MessageEvent) => {
      const message = parseRelayMessage(String(event.data))
      if (message) onMessage(message)
    }
    socket.onclose = (event: { code: number }) => {
      // Closed on purpose: whatever it says now, perhaps after a new room's
      // connection opened, is no news.
      if (ws !== socket || closed) return
      onConnected(false)
      if (event.code === NOT_HOST_CODE) {
        closed = true
        onRefused()
        return
      }
      retry = setTimeout(connect, wait)
      wait = Math.min(wait * 2, RECONNECT_MAX_MS)
    }
  }
  // Woken up or back online: try now, not after the longest wait.
  const tryNow = () => {
    if (closed || document.visibilityState === 'hidden') return
    const state = ws?.readyState
    if (state === WebSocket.OPEN || state === WebSocket.CONNECTING) return
    clearTimeout(retry)
    wait = RECONNECT_MS
    connect()
  }
  window.addEventListener('online', tryNow)
  document.addEventListener('visibilitychange', tryNow)
  connect()
  return {
    send(message) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message))
    },
    close() {
      closed = true
      clearTimeout(retry)
      window.removeEventListener('online', tryNow)
      document.removeEventListener('visibilitychange', tryNow)
      ws?.close()
    },
  }
}

type Store = Pick<Storage, 'getItem' | 'setItem'>
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const randomText = (length: number) =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(length)),
    (b) => LETTERS[b % LETTERS.length],
  ).join('')

export interface HostRoom {
  id: string
  key: string
}

/** The game's room: kept until the next game, so phones scan in once a game. */
export function hostRoom(storage: Store): HostRoom {
  try {
    const saved: unknown = JSON.parse(
      storage.getItem(STORAGE_KEYS.BUZZER_ROOM) ?? 'null',
    )
    const room = saved as { id?: unknown; key?: unknown } | null
    if (typeof room?.id === 'string' && typeof room.key === 'string') {
      return { id: room.id, key: room.key }
    }
  } catch {
    // A damaged entry: make a new room.
  }
  return freshHostRoom(storage)
}

/** A new room, kept from now on: the old one's phones are left behind. */
export function freshHostRoom(storage: Store): HostRoom {
  const room = { id: randomText(22), key: randomText(32) }
  storage.setItem(STORAGE_KEYS.BUZZER_ROOM, JSON.stringify(room))
  return room
}

/** The address of the host's side of its room. */
export const hostUrl = (room: HostRoom) =>
  `${RELAY_URL}/room/${room.id}?role=host&key=${room.key}`

const BUZZ_PATH = '#/buzz/'
const ROOM_ID = /^[A-Za-z0-9]{16,64}$/

/** The link a phone scans: this site's buzzer page for the room. */
export const joinLink = (siteUrl: string, roomId: string) =>
  `${siteUrl}${BUZZ_PATH}${roomId}`

/** The room a buzzer page's address is for, or null. */
export function roomFromLink(hash: string): string | null {
  if (!hash.startsWith(BUZZ_PATH)) return null
  const id = hash.slice(BUZZ_PATH.length)
  return ROOM_ID.test(id) ? id : null
}
