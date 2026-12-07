import type {
  GamePhase,
  GameState,
  RoundPhase,
  RoundState,
  TeamId,
} from './types'

/** How an answer stands on the board. `shown` = revealed after the round, for show only. */
export const AnswerStatus = {
  HIDDEN: 'hidden',
  REVEALED: 'revealed',
  SHOWN: 'shown',
} as const
export type AnswerStatusId = (typeof AnswerStatus)[keyof typeof AnswerStatus]

export function answerStatus(
  round: Pick<RoundState, 'revealedIds' | 'shownIds'>,
  answerId: string,
): AnswerStatusId {
  if (round.revealedIds.includes(answerId)) return AnswerStatus.REVEALED
  if (round.shownIds.includes(answerId)) return AnswerStatus.SHOWN
  return AnswerStatus.HIDDEN
}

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
  faceoffWinner: TeamId | null
}

export function toBoardView(state: GameState): BoardView {
  const { round } = state
  const tiles: BoardTile[] = (round?.question.answers ?? []).map(
    (answer, index) => {
      const rank = index + 1
      const status = answerStatus(round!, answer.id)
      if (status === AnswerStatus.HIDDEN) return { rank, revealed: false }
      return {
        rank,
        revealed: true,
        text: answer.text,
        points: answer.points,
        forShowOnly: status === AnswerStatus.SHOWN,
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
    faceoffWinner: round?.faceoffWinner ?? null,
  }
}
