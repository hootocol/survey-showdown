import type { SurveyQuestion } from '../surveys/types'

export const Team = { A: 'A', B: 'B' } as const
export type TeamId = (typeof Team)[keyof typeof Team]

/** Both families, in board order. */
export const TEAMS: readonly TeamId[] = [Team.A, Team.B]

export const GamePhase = {
  NOT_STARTED: 'notStarted',
  IN_PROGRESS: 'inProgress',
  GAME_OVER: 'gameOver',
} as const
export type GamePhase = (typeof GamePhase)[keyof typeof GamePhase]

export const RoundPhase = {
  /** One player per family races to name a board answer. */
  FACEOFF: 'faceoff',
  /** Face-off winner decides to play the question or pass it. */
  PLAY_OR_PASS: 'playOrPass',
  /** Controlling family answers until the board is cleared or three strikes. */
  PLAYING: 'playing',
  /** After three strikes the other family gets one answer to steal the bank. */
  STEAL: 'steal',
  /** Bank awarded; remaining answers may be revealed for show (no points). */
  REVEAL_REMAINING: 'revealRemaining',
  /** Every answer is visible; ready for the next round. */
  COMPLETE: 'complete',
} as const
export type RoundPhase = (typeof RoundPhase)[keyof typeof RoundPhase]

export const PlayChoice = { PLAY: 'play', PASS: 'pass' } as const
export type PlayChoice = (typeof PlayChoice)[keyof typeof PlayChoice]

export const MAX_STRIKES = 3

export interface GameConfig {
  teamNames: Record<TeamId, string>
  targetScore: number
  /** Multiplier per round, in order. Rounds beyond this list are sudden death. */
  multipliers: number[]
  suddenDeathMultiplier: number
  /** Whether a successful steal also adds the stolen answer's points to the bank. */
  stealAddsAnswerPoints: boolean
}

export const DEFAULT_CONFIG: GameConfig = {
  teamNames: { A: 'Family A', B: 'Family B' },
  targetScore: 300,
  multipliers: [1, 1, 2, 3],
  suddenDeathMultiplier: 3,
  stealAddsAnswerPoints: true,
}

export interface RoundState {
  number: number
  /** Answers sorted by points (desc); in sudden death only the top answer. */
  question: SurveyQuestion
  multiplier: number
  isSuddenDeath: boolean
  phase: RoundPhase
  /** Answers revealed for points (face-off, play, steal). */
  revealedIds: string[]
  /** Answers revealed after the bank was awarded, for show only. */
  shownIds: string[]
  bank: number
  strikes: number
  /** Wrong answers during the face-off (shown on the board, not counted as strikes). */
  faceoffMisses: number
  faceoffWinner: TeamId | null
  controllingTeam: TeamId | null
  awardedTo: TeamId | null
  pointsAwarded: number
}

export interface RoundResult {
  number: number
  questionId: string
  awardedTo: TeamId
  points: number
}

export interface GameState {
  phase: GamePhase
  config: GameConfig
  scores: Record<TeamId, number>
  round: RoundState | null
  completedRounds: RoundResult[]
  winner: TeamId | null
}

export const GameEventType = {
  START_GAME: 'startGame',
  START_ROUND: 'startRound',
  REVEAL: 'reveal',
  STRIKE: 'strike',
  FACEOFF_WON: 'faceoffWon',
  CHOOSE_PLAY_OR_PASS: 'choosePlayOrPass',
} as const

export type GameEvent =
  | { type: typeof GameEventType.START_GAME; config: GameConfig }
  | { type: typeof GameEventType.START_ROUND; question: SurveyQuestion }
  | { type: typeof GameEventType.REVEAL; answerId: string }
  | { type: typeof GameEventType.STRIKE }
  | { type: typeof GameEventType.FACEOFF_WON; team: TeamId }
  | { type: typeof GameEventType.CHOOSE_PLAY_OR_PASS; choice: PlayChoice }

/** Thrown when an event is not allowed in the current state. The event is not recorded. */
export class GameRuleError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GameRuleError'
  }
}
