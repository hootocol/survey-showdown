import { isFaceoffSingles, otherTeam } from './engine'
import type { GameConfig, RoundState, TeamId } from './types'
import { RoundPhase, TEAMS } from './types'

/** The captain gives a steal answer, after the family talks it over (D34). */
const CAPTAIN = 0

/**
 * Who answers now, by name, following the show's order (D34): each round's
 * face-off goes to each family's next member in line, after the last of its
 * own sent up in the face-off before (D52); when both miss, one
 * player at a time, back and forth (D48). The family in control answers down
 * its line from the member after the last of its own sent up in the face-off
 * (its opening player, or the last sent up one at a time), moving on after
 * every answer; a steal is the captain's. Each line
 * wraps round to its first member. A family with no names has none.
 */
export function upNow(
  config: GameConfig,
  round: RoundState | null,
): Partial<Record<TeamId, string>> {
  if (!round) return {}
  const members = config.teamMembers
  // Each round's face-off goes to the member after the last of each family's
  // sent up in the round before's (D52), then to its players sent up one at a
  // time after (D48).
  const last = (team: TeamId) =>
    round.faceoffFrom[team] + round.faceoffSteps[team]
  const at = (team: TeamId, place: number): Partial<Record<TeamId, string>> => {
    const line = members[team]
    return line.length === 0 ? {} : { [team]: line[place % line.length] }
  }
  switch (round.phase) {
    case RoundPhase.FACEOFF: {
      const turn = round.faceoffTurn
      if (!isFaceoffSingles(round)) {
        return Object.assign({}, ...TEAMS.map((team) => at(team, last(team))))
      }
      // One at a time: the player trying now, or, while the host picks which
      // family goes next, each family's next player.
      return turn
        ? at(turn, last(turn))
        : Object.assign({}, ...TEAMS.map((team) => at(team, last(team) + 1)))
    }
    case RoundPhase.PLAYING:
      return at(
        round.controllingTeam!,
        last(round.controllingTeam!) + 1 + round.playTurns,
      )
    case RoundPhase.STEAL:
      return at(otherTeam(round.controllingTeam!), CAPTAIN)
    default:
      return {}
  }
}
