import { canApply, isFaceoffSingles } from '../engine/engine'
import type { GameEvent, GameState, TeamId } from '../engine/types'
import { GameEventType, RoundPhase } from '../engine/types'

/**
 * When the phones are buzzers (D50): only for each question's opening face-off
 * pair. Without phones none of this does anything; the host's own
 * **⟨family⟩ answer first** buttons always work.
 */
export interface BuzzersWanted {
  /** The opening pair's face-off, as round:question, or null outside one. */
  faceoff: string | null
  /** A press would enter who answers first: nobody has said yet. */
  live: boolean
  /** Who answers first, once known. */
  turn: TeamId | null
}

/** What the room last told the host. */
export interface RoomView {
  armed: string | null
  live: boolean
  winner: TeamId | null
}

export type RoomAction = { t: 'arm'; id: string } | { t: 'disarm' }

const OFF: BuzzersWanted = { faceoff: null, live: false, turn: null }

export function buzzersWanted(state: GameState): BuzzersWanted {
  const round = state.round
  if (!round || round.phase !== RoundPhase.FACEOFF || isFaceoffSingles(round)) {
    return OFF
  }
  return {
    faceoff: `${round.number}:${round.question.id}`,
    live: canApply(state, { type: GameEventType.FACEOFF_BUZZ, team: 'A' }),
    turn: round.faceoffTurn,
  }
}

const isFor = (faceoff: string, id: string | null) =>
  id !== null && id.startsWith(`${faceoff}:`)

/**
 * What the host tells the room now, or null. `sent` is the last face-off it
 * turned the buttons on for; `seq` numbers a fresh one, so the buttons can go
 * on again for the same face-off after an undo.
 */
export function roomAction(
  want: BuzzersWanted,
  room: RoomView,
  sent: string | null,
  seq: number,
): RoomAction | null {
  const { faceoff } = want
  if (faceoff !== null && want.live) {
    if (room.live && isFor(faceoff, room.armed)) return null
    // Sent, and the room hasn't said so yet.
    if (isFor(faceoff, sent) && sent !== room.armed) return null
    return { t: 'arm', id: `${faceoff}:${seq}` }
  }
  if (faceoff !== null) {
    // Who got there first stays up on the phones, unless the host said otherwise.
    if (room.live || (room.winner !== null && room.winner !== want.turn)) {
      return { t: 'disarm' }
    }
    return null
  }
  return room.armed !== null ? { t: 'disarm' } : null
}

/** The event a phone's press enters, or null if it's too late or for another face-off. */
export function acceptsBuzz(
  state: GameState,
  pressed: { family: TeamId; id: string },
): GameEvent | null {
  const want = buzzersWanted(state)
  if (!want.live || want.faceoff === null || !isFor(want.faceoff, pressed.id)) {
    return null
  }
  const event: GameEvent = {
    type: GameEventType.FACEOFF_BUZZ,
    team: pressed.family,
  }
  return canApply(state, event) ? event : null
}
