import type { TeamId } from '../engine/types'
import type { Frame } from './micCheck'
import {
  buzzDetector,
  decibels,
  SAME_SOUND_DB,
  TALKING_LEVEL,
} from './micCheck'

/** About a second of talking, in one go, with both mics level: the same sound. */
export const SAME_SOUND_FRAMES = 20
/** About a third of a second of quiet: one voice has finished. */
export const QUIET_FRAMES = 6

export const MicProblem = {
  /** The family asked spoke into the mic another family has locked. */
  TAKEN: 'taken',
  /** Both mics carry the same sound: the game can't tell them apart. */
  SAME_SOUND: 'sameSound',
} as const
export type MicProblem = (typeof MicProblem)[keyof typeof MicProblem]

/** Where a face-off pair's two mics are (D47). */
export interface FaceoffMics {
  /** Each family's channel, once its player has said its name into it. */
  channels: Partial<Record<TeamId, 0 | 1>>
  /** The family asked to say its name now; null once every mic is locked. */
  waitingFor: TeamId | null
  /**
   * The room has gone quiet, so the mics are listening: for the family asked,
   * or, once all are locked, for the buzz.
   */
  ready: boolean
  problem: MicProblem | null
  /** The family whose mic talked first after the lock-in. */
  buzzed: TeamId | null
}

/**
 * A face-off pair's mics, fed a frame at a time (D47): each family in `order`
 * says its name into its mic, and the mic that talks is locked to it; once
 * all are locked, the first mic to talk names the family that buzzed in. Each
 * step waits for a moment of quiet first, so the end of a name, or the round's
 * opening sting, isn't taken for the next. Both mics carrying the same sound
 * is flagged whenever they're listening.
 */
export function faceoffMics(
  order: readonly TeamId[],
): (frame: Frame) => FaceoffMics {
  let state: FaceoffMics = {
    channels: {},
    waitingFor: order[0] ?? null,
    ready: false,
    problem: null,
    buzzed: null,
  }
  let detect = buzzDetector()
  let quiet = 0
  let sameSound = 0
  const owner = (channel: 0 | 1) =>
    order.find((team) => state.channels[team] === channel) ?? null

  return (frame) => {
    if (state.buzzed !== null) return state
    const [left, right] = frame
    const louder = Math.max(left, right)
    const talking = louder >= TALKING_LEVEL

    // A quiet spell ends one go of talking.
    quiet = talking ? 0 : quiet + 1
    if (quiet >= QUIET_FRAMES) sameSound = 0
    // Counted only while listening: room noise before then is level too.
    if (
      state.ready &&
      talking &&
      decibels(louder, Math.min(left, right)) < SAME_SOUND_DB
    ) {
      sameSound++
      if (sameSound === SAME_SOUND_FRAMES) {
        state = { ...state, problem: MicProblem.SAME_SOUND }
      }
    }

    if (!state.ready) {
      if (quiet < QUIET_FRAMES) return state
      detect = buzzDetector()
      state = { ...state, ready: true }
      return state
    }
    const channel = detect(frame)
    if (channel === null) return state

    const asked = state.waitingFor
    if (asked === null) {
      const team = owner(channel)
      if (team !== null) state = { ...state, buzzed: team }
      return state
    }
    if (owner(channel) !== null) {
      detect = buzzDetector()
      state = { ...state, problem: MicProblem.TAKEN }
      return state
    }
    const channels = { ...state.channels, [asked]: channel }
    sameSound = 0
    state = {
      channels,
      waitingFor: order.find((team) => channels[team] === undefined) ?? null,
      ready: false,
      problem: null,
      buzzed: null,
    }
    return state
  }
}
