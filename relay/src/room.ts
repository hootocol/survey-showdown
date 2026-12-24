/**
 * One game's buzzer room (PLAN D50): the host's laptop turns the phones'
 * buttons on as each face-off question goes up, and the first press to arrive
 * wins. Pure, so the Durable Object around it only carries messages.
 */

export const FAMILIES = ['A', 'B'] as const
export type FamilyId = (typeof FAMILIES)[number]

export type Client =
  { role: 'host' } | { role: 'phone'; family: FamilyId | null }

export interface RoomState {
  names: Record<FamilyId, string>
  /** The face-off the buttons are on for (the host's id for it), or null. */
  armed: string | null
  armedAt: number
  winner: FamilyId | null
  /** Each family's first press for this face-off, ms after the buttons went on. */
  presses: { family: FamilyId; ms: number }[]
}

export type InMessage =
  | { t: 'names'; A: string; B: string }
  | { t: 'arm'; id: string }
  | { t: 'disarm' }
  | { t: 'join'; family: FamilyId }
  | { t: 'press' }
  | { t: 'ping'; n: number }

export type OutMessage =
  | { t: 'changed' }
  | { t: 'buzz'; family: FamilyId; id: string }
  | { t: 'pong'; n: number }

export interface Out {
  to: 'all' | 'host' | 'self'
  msg: OutMessage
}

export const MAX_MESSAGE = 512
const MAX_NAME = 40
const MAX_ID = 100

/** The game's own names for the families until the host sends theirs. */
export const DEFAULT_NAMES: Record<FamilyId, string> = {
  A: 'Family A',
  B: 'Family B',
}

export function newRoom(): RoomState {
  return {
    names: DEFAULT_NAMES,
    armed: null,
    armedAt: 0,
    winner: null,
    presses: [],
  }
}

/**
 * How the room ends a host connection whose key isn't the room's, so the
 * host's laptop makes a new room (the game's copy: src/buzzers/relay.ts).
 */
export const NOT_HOST_CODE = 4003

const CHANGED: Out = { to: 'all', msg: { t: 'changed' } }

/**
 * What one message from one client does to the room. `hostHere` says the
 * host's laptop is connected: a press it could never hear of doesn't count.
 */
export function handle(
  state: RoomState,
  client: Client,
  msg: InMessage,
  now: number,
  hostHere = true,
): { state: RoomState; out: Out[]; join?: FamilyId } {
  const none = { state, out: [] }
  if (msg.t === 'ping')
    return { state, out: [{ to: 'self', msg: { t: 'pong', n: msg.n } }] }
  if (client.role === 'host') {
    switch (msg.t) {
      case 'names':
        if (state.names.A === msg.A && state.names.B === msg.B) return none
        return {
          state: { ...state, names: { A: msg.A, B: msg.B } },
          out: [CHANGED],
        }
      case 'arm':
        if (state.armed === msg.id) return none
        return {
          state: {
            ...state,
            armed: msg.id,
            armedAt: now,
            winner: null,
            presses: [],
          },
          out: [CHANGED],
        }
      case 'disarm':
        if (state.armed === null && state.winner === null) return none
        return {
          state: { ...state, armed: null, winner: null, presses: [] },
          out: [CHANGED],
        }
      default:
        return none
    }
  }
  if (msg.t === 'join') {
    // Already that family's phone: no news for anyone.
    if (client.family === msg.family) return none
    return { state, out: [CHANGED], join: msg.family }
  }
  if (msg.t !== 'press') return none
  const family = client.family
  // An early press, one from a phone with no family, or one while the host is
  // away, is just ignored.
  if (family === null || state.armed === null || !hostHere) return none
  if (state.presses.some((p) => p.family === family)) return none
  const presses = [...state.presses, { family, ms: now - state.armedAt }]
  if (state.winner !== null)
    return { state: { ...state, presses }, out: [CHANGED] }
  return {
    state: { ...state, presses, winner: family },
    out: [{ to: 'host', msg: { t: 'buzz', family, id: state.armed } }, CHANGED],
  }
}

const isFamily = (v: unknown): v is FamilyId => v === 'A' || v === 'B'
const isText = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max

/** A client's message, or null for anything this room doesn't take. */
export function parseMessage(raw: string): InMessage | null {
  if (raw.length > MAX_MESSAGE) return null
  let m: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    m = parsed as Record<string, unknown>
  } catch {
    return null
  }
  switch (m.t) {
    case 'names':
      return isText(m.A, MAX_NAME) && isText(m.B, MAX_NAME)
        ? { t: 'names', A: m.A, B: m.B }
        : null
    case 'arm':
      return isText(m.id, MAX_ID) ? { t: 'arm', id: m.id } : null
    case 'disarm':
      return { t: 'disarm' }
    case 'join':
      return isFamily(m.family) ? { t: 'join', family: m.family } : null
    case 'press':
      return { t: 'press' }
    case 'ping':
      return Number.isFinite(m.n) ? { t: 'ping', n: m.n as number } : null
    default:
      return null
  }
}
