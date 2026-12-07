import type { SurveyQuestion } from '../surveys/types'
import { SurveySource } from '../surveys/types'
import { applyEvent, initialGameState } from './engine'
import type { GameHistory } from './history'
import { dispatch, emptyHistory } from './history'
import type { GameConfig, GameEvent, GameState, TeamId } from './types'
import { DEFAULT_CONFIG, GameEventType, PlayChoice } from './types'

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
export const reveal = (answerId: string): GameEvent => ({
  type: GameEventType.REVEAL,
  answerId,
})
export const strike = (): GameEvent => ({ type: GameEventType.STRIKE })
export const faceoffWon = (team: TeamId): GameEvent => ({
  type: GameEventType.FACEOFF_WON,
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
