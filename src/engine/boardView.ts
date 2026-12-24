import { upNow } from './lineup'
import { bonusClockEndsAt, bonusTotal, topAnswer } from './bonus'
import { BonusPhase } from './types'
import type {
  BonusState,
  GameConfig,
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
  /** The face-off player answering now (D35). */
  faceoffTurn: TeamId | null
  /** Who's up in each family that gave names (D34). */
  up: Partial<Record<TeamId, string>>
  /** Once a round is won: who won its bank, and for how much (D42). */
  award: BankAward | null
  bonus: BonusView | null
}

/** A won round's bank, multiplied into the points the family gets. */
export interface BankAward {
  team: TeamId
  bank: number
  multiplier: number
  points: number
}

/** One bonus answer on the board; null until turned over (or while covered). */
export interface BonusCell {
  text: string | null
  points: number | null
}

/** The bonus round as the TV may show it: never an answer not yet turned over. */
export interface BonusView {
  phase: BonusPhase
  /** 0 for player 1, 1 for player 2. */
  player: number
  /** The player's name, when the family picked two by name (D34). */
  playerName: string | null
  /** When the running clock reaches zero (ms since epoch); null when stopped. */
  clockEndsAt: number | null
  /** Seconds this player gets on the clock. */
  seconds: number
  /** The question being answered, shown to the player while the clock runs (D31). */
  question: string | null
  /** Cells per player, per question: `columns[player][question]`. */
  columns: BonusCell[][]
  /** Player 1's answers are hidden while player 2 is out answering. */
  firstPlayerCovered: boolean
  total: number
  target: number
  duplicates: number
  step: number
  /** Each question's top answer, once the host starts showing them; else null. */
  top: BonusCell[] | null
}

function toBonusView(bonus: BonusState, config: GameConfig): BonusView {
  const firstPlayerCovered =
    bonus.player > 0 &&
    (bonus.phase === BonusPhase.READY || bonus.phase === BonusPhase.ANSWERING)
  const columns = bonus.entries.map((entries, player) => {
    const covered = player === 0 && firstPlayerCovered
    return entries.map((e) => ({
      text: e.textRevealed && !covered ? e.text : null,
      points: e.pointsRevealed && !covered ? e.points : null,
    }))
  })
  return {
    phase: bonus.phase,
    player: bonus.player,
    playerName: bonus.playerNames?.[bonus.player] ?? null,
    clockEndsAt: bonusClockEndsAt(bonus, config),
    seconds: config.bonusSeconds[bonus.player],
    question:
      bonus.phase === BonusPhase.ANSWERING
        ? bonus.questions[bonus.current].text
        : null,
    columns,
    firstPlayerCovered,
    total: bonusTotal(bonus),
    target: config.bonusTarget,
    duplicates: bonus.duplicates,
    step: bonus.step,
    top:
      bonus.topShown === 0
        ? null
        : bonus.questions.map((q, i) => {
            if (i >= bonus.topShown) return { text: null, points: null }
            const { text, points } = topAnswer(q)
            return { text, points }
          }),
  }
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
    // Kept off the TV until the host shows it (D51).
    questionText: round?.questionShown ? round.question.text : null,
    multiplier: round?.multiplier ?? 1,
    isSuddenDeath: round?.isSuddenDeath ?? false,
    tiles,
    bank: round?.bank ?? 0,
    strikes: round?.strikes ?? 0,
    faceoffMisses: round?.faceoffMisses ?? 0,
    controllingTeam: round?.controllingTeam ?? null,
    faceoffWinner: round?.faceoffWinner ?? null,
    faceoffTurn: round?.faceoffTurn ?? null,
    up: upNow(state.config, round),
    award:
      round?.awardedTo != null
        ? {
            team: round.awardedTo,
            bank: round.bank,
            multiplier: round.multiplier,
            points: round.pointsAwarded,
          }
        : null,
    bonus: state.bonus && toBonusView(state.bonus, state.config),
  }
}
