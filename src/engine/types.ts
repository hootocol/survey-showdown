import type { SurveyPack, SurveyQuestion } from '../surveys/types'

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
/** The most members a family can name (D34). */
export const MAX_TEAM_MEMBERS = 8

export interface GameConfig {
  teamNames: Record<TeamId, string>
  /**
   * Each family's members, in line order; the first is the captain (D34). None
   * for a family that didn't give names: it's never prompted.
   */
  teamMembers: Record<TeamId, string[]>
  targetScore: number
  /** Multiplier per round, in order. Rounds beyond this list are sudden death. */
  multipliers: number[]
  suddenDeathMultiplier: number
  /** Whether a successful steal also adds the stolen answer's points to the bank. */
  stealAddsAnswerPoints: boolean
  /** Bonus round: combined points the two players need to win. */
  bonusTarget: number
  /** Bonus round: seconds on the clock for player 1, then player 2. */
  bonusSeconds: [number, number]
}

export const DEFAULT_CONFIG: GameConfig = {
  teamNames: { A: 'Family A', B: 'Family B' },
  teamMembers: { A: [], B: [] },
  targetScore: 300,
  multipliers: [1, 1, 2, 3],
  suddenDeathMultiplier: 3,
  stealAddsAnswerPoints: true,
  bonusTarget: 200,
  // Long enough to read each question aloud and for Claude to judge (user, 2026-12-07).
  bonusSeconds: [40, 50],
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
  /** Answers given while playing the board, right or wrong: whose turn it is (D34). */
  playTurns: number
  /**
   * The face-off player answering now: buzzed in first, then the other (D35);
   * after both miss, one player at a time, back and forth (D48).
   */
  faceoffTurn: TeamId | null
  /**
   * The host put the question up on the TV (D51): until then nobody can buzz
   * in, answer or miss, and the phones' buttons stay off.
   */
  questionShown: boolean
  /**
   * Face-off answers that count toward deciding it: the opening pair's, or,
   * once both missed, from the first answer on the board (D48).
   */
  faceoffAnswers: number
  /**
   * Players each family sent up after the opening pair both missed, one at a
   * time (D48), less a challenger the host ended the face-off before: who's up
   * counts on from them.
   */
  faceoffSteps: Record<TeamId, number>
  /**
   * Where in each family's line this round's face-off starts: the member after
   * the last of its own sent up in the round before's (D52). Round 1's is the
   * first in line.
   */
  faceoffFrom: Record<TeamId, number>
  faceoffWinner: TeamId | null
  controllingTeam: TeamId | null
  awardedTo: TeamId | null
  pointsAwarded: number
}

/** Questions in the bonus round, asked to both players. */
export const BONUS_QUESTIONS = 5
/** The bonus round has two players from the winning family. */
export const BONUS_PLAYERS = 2

export const BonusPhase = {
  /** Waiting for the host to start this player's clock. */
  READY: 'ready',
  /** The clock is running; the host records each answer. */
  ANSWERING: 'answering',
  /** This player's points are turned over one answer at a time. */
  REVEALING: 'revealing',
  /** Player 1's answers and points all show; the host hides them for player 2. */
  SHOWING: 'showing',
  /** Both players are done; the total decides the win. */
  COMPLETE: 'complete',
} as const
export type BonusPhase = (typeof BonusPhase)[keyof typeof BonusPhase]

export const BonusEntryStatus = {
  /** Not reached before the turn ended. */
  EMPTY: 'empty',
  /** Passed; the player may come back to it while time remains. */
  PASSED: 'passed',
  ANSWERED: 'answered',
} as const
export type BonusEntryStatus =
  (typeof BonusEntryStatus)[keyof typeof BonusEntryStatus]

/** One player's answer to one bonus question. */
export interface BonusEntry {
  status: BonusEntryStatus
  /** The survey answer it matched; null if it isn't on the survey (or unanswered). */
  answerId: string | null
  /** The words shown on the board: the survey answer's, or what the host typed. */
  text: string
  points: number
  textRevealed: boolean
  pointsRevealed: boolean
}

export interface BonusState {
  /** The family playing: the game's winner. */
  team: TeamId
  questions: SurveyQuestion[]
  /** 0 for player 1, 1 for player 2. */
  player: number
  /** The two members the family picked, in order; null without names (D34). */
  playerNames: [string, string] | null
  phase: BonusPhase
  /** The question being asked now (index into `questions`). */
  current: number
  /** When this player's clock started (ms since epoch), from the host's clock. */
  clockStartedAt: number | null
  /** Answers per player, per question: `entries[player][question]`. */
  entries: BonusEntry[][]
  /** Player 2 answers rejected as repeats of player 1's (each gets "try again"). */
  duplicates: number
  /** The last action was a repeat of player 1's answer: ask for another. */
  tryAgain: boolean
  /** Bonus events applied so far; lets the board tell forward play from undo. */
  step: number
  /** How many questions' top answers are on the board, once both are done. */
  topShown: number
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
  /** The bonus round, once the winners start it. */
  bonus: BonusState | null
  /**
   * The question set this game plays, copied in when it started, so editing or
   * switching sets can't change a game under way. Null in older saves.
   */
  pack: SurveyPack | null
}

export const GameEventType = {
  START_GAME: 'startGame',
  START_ROUND: 'startRound',
  /** The host puts the round's question up on the TV (D51). */
  SHOW_QUESTION: 'showQuestion',
  REVEAL: 'reveal',
  STRIKE: 'strike',
  FACEOFF_WON: 'faceoffWon',
  /** Who answered first in the face-off: the host says (D35). */
  FACEOFF_BUZZ: 'faceoffBuzz',
  REVEAL_REST: 'revealRest',
  CHOOSE_PLAY_OR_PASS: 'choosePlayOrPass',
  START_BONUS: 'startBonus',
  BONUS_START_CLOCK: 'bonusStartClock',
  BONUS_ANSWER: 'bonusAnswer',
  BONUS_PASS: 'bonusPass',
  BONUS_END_TURN: 'bonusEndTurn',
  BONUS_REVEAL: 'bonusReveal',
  BONUS_SHOW_TOP: 'bonusShowTop',
  BONUS_NEXT_PLAYER: 'bonusNextPlayer',
} as const

export type GameEvent =
  | {
      type: typeof GameEventType.START_GAME
      config: GameConfig
      /** The question set to play (optional: older saves have none). */
      pack?: SurveyPack
    }
  | { type: typeof GameEventType.START_ROUND; question: SurveyQuestion }
  | { type: typeof GameEventType.SHOW_QUESTION }
  | { type: typeof GameEventType.REVEAL; answerId: string }
  | { type: typeof GameEventType.STRIKE }
  | { type: typeof GameEventType.FACEOFF_WON; team: TeamId }
  | { type: typeof GameEventType.FACEOFF_BUZZ; team: TeamId }
  /** After a round is won: every answer still hidden, shown for no points. */
  | { type: typeof GameEventType.REVEAL_REST }
  | { type: typeof GameEventType.CHOOSE_PLAY_OR_PASS; choice: PlayChoice }
  | {
      type: typeof GameEventType.START_BONUS
      questions: SurveyQuestion[]
      /** The two members playing, from the family's names (D34). */
      players?: [string, string]
    }
  /** `at`: the host's clock (ms since epoch), recorded so replays agree. */
  | { type: typeof GameEventType.BONUS_START_CLOCK; at: number }
  /** `answerId` null: the answer isn't on the survey. */
  /** `text`: the AI's short summary of what was said, shown on the board (D24). */
  | {
      type: typeof GameEventType.BONUS_ANSWER
      answerId: string | null
      text?: string
    }
  | { type: typeof GameEventType.BONUS_PASS }
  | { type: typeof GameEventType.BONUS_END_TURN }
  | { type: typeof GameEventType.BONUS_REVEAL }
  /** After the bonus round: the next question's top answer, on the board. */
  | { type: typeof GameEventType.BONUS_SHOW_TOP }
  | { type: typeof GameEventType.BONUS_NEXT_PLAYER }

/** Thrown when an event is not allowed in the current state. The event is not recorded. */
export class GameRuleError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GameRuleError'
  }
}
