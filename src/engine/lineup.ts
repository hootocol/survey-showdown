import { otherTeam } from './engine'
import type { GameConfig, RoundState, TeamId } from './types'
import { RoundPhase, TEAMS } from './types'

/** The captain gives a steal answer, after the family talks it over (D34). */
const CAPTAIN = 0
/** Face-off misses that use up a pair: both players missed, so the next pair goes. */
const PAIR_MISSES = 2

/**
 * Who answers now, by name, following the show's order (D34): each round's
 * face-off goes to each family's next member in line, and to the next pair
 * when both miss; the family in control
 * answers down its line from the member after its face-off player, moving on
 * after every answer; a steal is the captain's. A family with no names has none.
 */
export function upNow(
  config: GameConfig,
  round: RoundState | null,
): Partial<Record<TeamId, string>> {
  if (!round) return {}
  const members = config.teamMembers
  // Round 1's face-off is each family's first member, round 2's the second…
  // and the next pair steps up each time both players miss.
  const faceoff =
    round.number - 1 + Math.floor(round.faceoffMisses / PAIR_MISSES)
  const at = (team: TeamId, place: number): Partial<Record<TeamId, string>> => {
    const line = members[team]
    return line.length === 0 ? {} : { [team]: line[place % line.length] }
  }
  switch (round.phase) {
    case RoundPhase.FACEOFF:
      return Object.assign({}, ...TEAMS.map((team) => at(team, faceoff)))
    case RoundPhase.PLAYING:
      return at(round.controllingTeam!, faceoff + 1 + round.playTurns)
    case RoundPhase.STEAL:
      return at(otherTeam(round.controllingTeam!), CAPTAIN)
    default:
      return {}
  }
}
