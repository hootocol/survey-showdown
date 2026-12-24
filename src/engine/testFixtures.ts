import type { SurveyQuestion } from '../surveys/types'
import { SurveySource } from '../surveys/types'
import { applyEvent, initialGameState, SHOW_QUESTION } from './engine'
import type { GameHistory } from './history'
import { dispatch, emptyHistory } from './history'
import type { GameConfig, GameEvent, GameState, TeamId } from './types'
import { DEFAULT_CONFIG, GameEventType, PlayChoice, Team } from './types'

/** A test question whose answers are deliberately NOT in points order. */
export function makeQuestion(id = 'q1'): SurveyQuestion {
  return {
    id,
    text: 'Name something people bring to a picnic',
    surveyed: 100,
    source: SurveySource.MANUAL,
    answers: [
      { id: `${id}-blanket`, text: 'Blanket', points: 25, aliases: [] },
      { id: `${id}-sandwiches`, text: 'Sandwiches', points: 40, aliases: [] },
      { id: `${id}-chips`, text: 'Chips', points: 10, aliases: [] },
      { id: `${id}-drinks`, text: 'Drinks', points: 15, aliases: [] },
    ],
  }
}

/** A question with `count` answers (points 30, 29, …), for board-size rules. */
export function questionWithAnswers(count: number, id = 'qn'): SurveyQuestion {
  return {
    ...makeQuestion(id),
    answers: Array.from({ length: count }, (_, i) => ({
      id: `${id}-a${i}`,
      text: `Answer ${i}`,
      points: 30 - i,
      aliases: [],
    })),
  }
}

export const startGame = (config: GameConfig = DEFAULT_CONFIG): GameEvent => ({
  type: GameEventType.START_GAME,
  config,
})
export const startRound = (
  question: SurveyQuestion = makeQuestion(),
): GameEvent => ({
  type: GameEventType.START_ROUND,
  question,
})
/** The host puts the round's question up on the TV (D51). */
export const showQuestion = SHOW_QUESTION
export const reveal = (answerId: string): GameEvent => ({
  type: GameEventType.REVEAL,
  answerId,
})
export const strike = (): GameEvent => ({ type: GameEventType.STRIKE })
export const revealRest: GameEvent = { type: GameEventType.REVEAL_REST }
export const faceoffWon = (team: TeamId): GameEvent => ({
  type: GameEventType.FACEOFF_WON,
  team,
})
export const buzz = (team: TeamId): GameEvent => ({
  type: GameEventType.FACEOFF_BUZZ,
  team,
})
export const play: GameEvent = {
  type: GameEventType.CHOOSE_PLAY_OR_PASS,
  choice: PlayChoice.PLAY,
}
export const pass: GameEvent = {
  type: GameEventType.CHOOSE_PLAY_OR_PASS,
  choice: PlayChoice.PASS,
}

export const startBonus = (
  questions: SurveyQuestion[] = bonusQuestions(),
  players?: [string, string],
): GameEvent =>
  players
    ? { type: GameEventType.START_BONUS, questions, players }
    : { type: GameEventType.START_BONUS, questions }
/** Five bonus questions b1–b5, each with makeQuestion's picnic answers. */
export const bonusQuestions = (): SurveyQuestion[] =>
  [1, 2, 3, 4, 5].map((n) => ({
    ...makeQuestion(`b${n}`),
    text: `Picnic question ${n}`,
  }))
export const startClock = (at = 1_000_000): GameEvent => ({
  type: GameEventType.BONUS_START_CLOCK,
  at,
})
export const bonusAnswer = (
  answerId: string | null,
  text?: string,
): GameEvent =>
  text === undefined
    ? { type: GameEventType.BONUS_ANSWER, answerId }
    : { type: GameEventType.BONUS_ANSWER, answerId, text }
export const bonusPass: GameEvent = { type: GameEventType.BONUS_PASS }
export const endTurn: GameEvent = { type: GameEventType.BONUS_END_TURN }
export const bonusReveal: GameEvent = { type: GameEventType.BONUS_REVEAL }
export const bonusShowTop: GameEvent = { type: GameEventType.BONUS_SHOW_TOP }
export const nextPlayer: GameEvent = { type: GameEventType.BONUS_NEXT_PLAYER }

/** A game Family A has just won (one cleared round, target 90). */
export const gameWonByA = (): GameEvent[] => {
  const config = { ...DEFAULT_CONFIG, targetScore: 90 }
  return [
    startGame(config),
    startRound(),
    showQuestion,
    reveal('q1-sandwiches'),
    faceoffWon(Team.A),
    play,
    reveal('q1-blanket'),
    reveal('q1-drinks'),
    reveal('q1-chips'),
  ]
}

/** Player 1's clock is running on question 1 (started at 1,000,000 ms). */
export const bonusP1Answering = (): GameEvent[] => [
  ...gameWonByA(),
  startBonus(),
  startClock(),
]
/** Player 1's five answers: 40 + 25 + 0 (not on the survey) + 15 + 10 = 90. */
export const bonusP1Answers = (): GameEvent[] => [
  bonusAnswer('b1-sandwiches'),
  bonusAnswer('b2-blanket'),
  bonusAnswer(null),
  bonusAnswer('b4-drinks'),
  bonusAnswer('b5-chips'),
]
/** Five reveals: the points of all five answers (the words show as they're given). */
export const bonusRevealAll = (): GameEvent[] =>
  Array.from({ length: 5 }, () => bonusReveal)
/** Player 1 has scored 90; their answers are hidden and player 2 is waiting to start. */
export const bonusP2Ready = (): GameEvent[] => [
  ...bonusP1Answering(),
  ...bonusP1Answers(),
  ...bonusRevealAll(),
  nextPlayer,
]
/** Player 2's clock is running (started at 2,000,000 ms). */
export const bonusP2Answering = (): GameEvent[] => [
  ...bonusP2Ready(),
  startClock(2_000_000),
]
/** Player 2's five answers, none a repeat: 25 + 40 + 40 + 10 + 15 = 130. */
export const bonusP2Answers = (): GameEvent[] => [
  bonusAnswer('b1-blanket'),
  bonusAnswer('b2-sandwiches'),
  bonusAnswer('b3-sandwiches'),
  bonusAnswer('b4-chips'),
  bonusAnswer('b5-drinks'),
]

/**
 * Applies events from `from`, deep-freezing every intermediate state so that any
 * test fails if the engine mutates a state it was given.
 */
export function run(
  events: GameEvent[],
  from: GameState = initialGameState,
): GameState {
  return events.reduce(
    (state, event) => applyEvent(deepFreeze(state), event),
    from,
  )
}

export function dispatchAll(...events: GameEvent[]): GameHistory {
  return events.reduce(dispatch, emptyHistory)
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) deepFreeze(child)
  }
  return value
}
