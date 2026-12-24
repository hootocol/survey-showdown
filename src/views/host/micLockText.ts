import type { TeamId } from '../../engine/types'
import { TEAMS } from '../../engine/types'
import type { FaceoffMics } from '../../speech/faceoffMics'
import { MicProblem } from '../../speech/faceoffMics'
import type { Frame } from '../../speech/micCheck'

export interface LockInProps {
  /** Where the lock-in is; null while the mics open. */
  lock: FaceoffMics | null
  levels: Frame
  names: Record<TeamId, string>
  /** Who's up for each family, when the families gave names (D34). */
  up: Partial<Record<TeamId, string>>
}

const player = (props: LockInProps, team: TeamId) =>
  props.up[team] ?? `${props.names[team]} player`

/** Both mics carry the same sound, during the lock-in or after it (D47). */
export const SAME_SOUND_NOTE =
  "Both mics are picking up the same sound, so the game can't tell them apart. Check the receiver is in stereo mode, or skip the mics and click which family answers."

/** One sentence telling the host where the lock-in is (D47); null once done. */
export function lockInPrompt(props: LockInProps): string | null {
  const { lock, names } = props
  if (!lock) return 'Mic lock-in: opening the two mics…'
  const team = lock.waitingFor
  if (team === null) return null
  const name = names[team]
  if (lock.problem === MicProblem.SAME_SOUND) return SAME_SOUND_NOTE
  if (!lock.ready) {
    return `Mic lock-in: waiting for quiet, then ${player(props, team)} says “${name}”.`
  }
  switch (lock.problem) {
    case MicProblem.TAKEN: {
      const owner = TEAMS.find((t) => lock.channels[t] !== undefined)!
      return `That's the ${names[owner]} mic. ${player(props, team)}, say “${name}” into the other mic.`
    }
    default:
      return `Mic lock-in: ${player(props, team)}, say “${name}” into your mic.`
  }
}
