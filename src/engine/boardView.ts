import type { GamePhase, GameState, RoundPhase, TeamId } from './types'

export type BoardTile =
  | { rank: number; revealed: false }
  | {
      rank: number
      revealed: true
      text: string
      points: number
      forShowOnly: boolean
    }

/**
 * What the TV board is allowed to know. Unrevealed answer text is never included,
 * so it cannot leak to the board window (or anyone casting it).
 */
export interface BoardView {
  gamePhase: GamePhase
  teamNames: Record<TeamId, string>
  scores: Record<TeamId, number>
  winner: TeamId | null
  roundNumber: number | null
  roundPhase: RoundPhase | null
  questionText: string | null
  multiplier: number
  isSuddenDeath: boolean
  tiles: BoardTile[]
  bank: number
  strikes: number
  faceoffMisses: number
  controllingTeam: TeamId | null
}

export function toBoardView(state: GameState): BoardView {
  const { round } = state
  const revealed = new Set(round?.revealedIds)
  const shown = new Set(round?.shownIds)
  const tiles: BoardTile[] = (round?.question.answers ?? []).map(
    (answer, index) => {
      const rank = index + 1
      if (!revealed.has(answer.id) && !shown.has(answer.id))
        return { rank, revealed: false }
      return {
        rank,
        revealed: true,
        text: answer.text,
        points: answer.points,
        forShowOnly: shown.has(answer.id),
      }
    },
  )

  return {
    gamePhase: state.phase,
    teamNames: state.config.teamNames,
    scores: state.scores,
    winner: state.winner,
    roundNumber: round?.number ?? null,
    roundPhase: round?.phase ?? null,
    questionText: round?.question.text ?? null,
    multiplier: round?.multiplier ?? 1,
    isSuddenDeath: round?.isSuddenDeath ?? false,
    tiles,
    bank: round?.bank ?? 0,
    strikes: round?.strikes ?? 0,
    faceoffMisses: round?.faceoffMisses ?? 0,
    controllingTeam: round?.controllingTeam ?? null,
  }
}
