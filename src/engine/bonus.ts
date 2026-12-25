import { sameAnswer } from './sameAnswer'
import type { SurveyAnswer, SurveyQuestion } from '../surveys/types'
import { assertPlayableQuestion } from './questionRules'
import type { BonusEntry, BonusState, GameConfig, GameState } from './types'
import {
  BONUS_PLAYERS,
  BONUS_QUESTIONS,
  BonusEntryStatus,
  BonusPhase,
  GamePhase,
  GameRuleError,
} from './types'

const emptyEntry: BonusEntry = {
  status: BonusEntryStatus.EMPTY,
  answerId: null,
  text: '',
  points: 0,
  textRevealed: false,
  pointsRevealed: false,
}

/** Which of this player's answers has its points turned over next; null if none. */
export function nextReveal(bonus: BonusState): number | null {
  if (bonus.phase !== BonusPhase.REVEALING) return null
  const index = bonus.entries[bonus.player].findIndex((e) => !e.pointsRevealed)
  return index === -1 ? null : index
}

/** Points turned over so far, both players together. */
export function bonusTotal(bonus: BonusState): number {
  return bonus.entries
    .flat()
    .reduce((sum, e) => sum + (e.pointsRevealed ? e.points : 0), 0)
}

/** When the running clock reaches zero (ms since epoch); null when it isn't running. */
export function bonusClockEndsAt(
  bonus: BonusState,
  config: GameConfig,
): number | null {
  if (bonus.phase !== BonusPhase.ANSWERING || bonus.clockStartedAt === null) {
    return null
  }
  return bonus.clockStartedAt + config.bonusSeconds[bonus.player] * 1000
}

/**
 * Player 2 said what player 1 said to this question: the same survey answer,
 * or the same words, on the survey or off it (D53). Then they try again.
 */
export function repeatsFirstPlayer(
  bonus: BonusState,
  answerId: string | null,
  text?: unknown,
): boolean {
  if (bonus.player === 0) return false
  const first = bonus.entries[0][bonus.current]
  if (first.status !== BonusEntryStatus.ANSWERED) return false
  if (answerId !== null && answerId === first.answerId) return true
  // The same words, however the judge ruled on each turn.
  return typeof text === 'string' && sameAnswer(text, first.text)
}

/** Player 2's view of the current question: player 1's survey answer to it, if any. */
export function firstPlayersAnswerId(bonus: BonusState): string | null {
  return bonus.player > 0 ? bonus.entries[0][bonus.current].answerId : null
}

export function startBonus(
  state: GameState,
  questions: SurveyQuestion[],
  /** The two members playing, picked from the family's names (D34). */
  players?: [string, string],
): GameState {
  if (state.phase !== GamePhase.GAME_OVER || state.winner === null) {
    throw new GameRuleError('The bonus round is played after a family wins')
  }
  if (state.bonus)
    throw new GameRuleError('The bonus round has already started')
  if (!Array.isArray(questions) || questions.length !== BONUS_QUESTIONS) {
    throw new GameRuleError(
      `The bonus round needs ${BONUS_QUESTIONS} questions`,
    )
  }
  questions.forEach(assertPlayableQuestion)
  if (new Set(questions.map((q) => q.id)).size !== questions.length) {
    throw new GameRuleError('Each bonus question must be different')
  }
  const members = state.config.teamMembers[state.winner]
  if (
    players !== undefined &&
    !(
      Array.isArray(players) &&
      players.length === BONUS_PLAYERS &&
      players.every((p) => members.includes(p)) &&
      new Set(players).size === BONUS_PLAYERS
    )
  ) {
    throw new GameRuleError('Pick two different members of the family')
  }
  // Highest points first, as on a main-round board (stable for ties).
  const ranked = questions.map((q) => ({
    ...q,
    answers: [...q.answers].sort((a, b) => b.points - a.points),
  }))
  return {
    ...state,
    bonus: {
      team: state.winner,
      questions: ranked,
      player: 0,
      playerNames: players ?? null,
      phase: BonusPhase.READY,
      current: 0,
      clockStartedAt: null,
      entries: Array.from({ length: BONUS_PLAYERS }, () =>
        questions.map(() => emptyEntry),
      ),
      duplicates: 0,
      tryAgain: false,
      step: 0,
      topShown: 0,
    },
  }
}

export function startClock(state: GameState, at: number): GameState {
  const bonus = requireBonus(state, BonusPhase.READY, 'The clock is not ready')
  if (typeof at !== 'number' || !Number.isFinite(at)) {
    throw new GameRuleError('The clock needs a start time')
  }
  return withBonus(state, {
    ...bonus,
    phase: BonusPhase.ANSWERING,
    clockStartedAt: at,
    current: 0,
  })
}

/**
 * Records the player's answer; its words show on the board at once (D22), its
 * points wait for the reveal. `text` is a short summary of what the player said,
 * from the AI when it's listening (D24); the host's own picks have none.
 */
export function answer(
  state: GameState,
  answerId: string | null,
  text?: string,
): GameState {
  const bonus = requireAnswering(state)
  const question = bonus.questions[bonus.current]
  const match =
    answerId === null ? null : question.answers.find((a) => a.id === answerId)
  if (match === undefined) {
    throw new GameRuleError('That answer is not on this question')
  }

  if (repeatsFirstPlayer(bonus, match?.id ?? null, text)) {
    // Same as player 1's answer: "try again", nothing recorded.
    return withBonus(
      state,
      { ...bonus, duplicates: bonus.duplicates + 1 },
      true,
    )
  }

  const entries = setEntry(bonus, {
    ...emptyEntry,
    status: BonusEntryStatus.ANSWERED,
    answerId: match?.id ?? null,
    // The AI's summary of what was said, when it's listening (D24); else the survey's.
    text: (typeof text === 'string' ? text.trim() : '') || match?.text || '',
    points: match?.points ?? 0,
    textRevealed: true,
  })
  const next = nextOpenQuestion(entries[bonus.player], bonus.current)
  return withBonus(
    state,
    next === null
      ? { ...bonus, entries, phase: BonusPhase.REVEALING }
      : { ...bonus, entries, current: next },
  )
}

export function pass(state: GameState): GameState {
  const bonus = requireAnswering(state)
  const entries = setEntry(bonus, {
    ...emptyEntry,
    status: BonusEntryStatus.PASSED,
  })
  // With nothing else open, stay on this question.
  const next =
    nextOpenQuestion(entries[bonus.player], bonus.current) ?? bonus.current
  return withBonus(state, { ...bonus, entries, current: next })
}

export function endTurn(state: GameState): GameState {
  const bonus = requireAnswering(state)
  return withBonus(state, { ...bonus, phase: BonusPhase.REVEALING })
}

/**
 * Turns over the points of this player's next answer. An unanswered question
 * shows its (empty) words and 0 together. After player 1's last answer their
 * column stays up until the host hides it (`nextPlayer`).
 */
export function revealNext(state: GameState): GameState {
  const bonus = requireBonus(
    state,
    BonusPhase.REVEALING,
    'Answers are revealed after the clock stops',
  )
  const index = nextReveal(bonus)!
  const entries = bonus.entries.map((list, p) =>
    p === bonus.player
      ? list.map((e, i) =>
          i === index ? { ...e, textRevealed: true, pointsRevealed: true } : e,
        )
      : list,
  )
  const turnDone = entries[bonus.player].every((e) => e.pointsRevealed)
  if (!turnDone) return withBonus(state, { ...bonus, entries })
  const lastPlayer = bonus.player === BONUS_PLAYERS - 1
  return withBonus(state, {
    ...bonus,
    entries,
    phase: lastPlayer ? BonusPhase.COMPLETE : BonusPhase.SHOWING,
  })
}

/**
 * After the bonus round, the next question's top answer goes up beside the
 * players' answers (which stay).
 */
export function showTop(state: GameState): GameState {
  const bonus = requireBonus(
    state,
    BonusPhase.COMPLETE,
    'The top answers are shown once both players are done',
  )
  if (bonus.topShown >= bonus.questions.length) {
    throw new GameRuleError('Every top answer is already showing')
  }
  return withBonus(state, { ...bonus, topShown: bonus.topShown + 1 })
}

/** The answer most people gave to `question`. */
export const topAnswer = (question: SurveyQuestion): SurveyAnswer =>
  question.answers.reduce((top, a) => (a.points > top.points ? a : top))

/** Hides player 1's answers on the board and gets player 2's clock ready. */
export function nextPlayer(state: GameState): GameState {
  const bonus = requireBonus(
    state,
    BonusPhase.SHOWING,
    "Player 1's answers must all be turned over first",
  )
  return withBonus(state, {
    ...bonus,
    player: bonus.player + 1,
    phase: BonusPhase.READY,
    current: 0,
    clockStartedAt: null,
  })
}

/** The next question after `from` (wrapping round) not yet answered; null if none. */
function nextOpenQuestion(entries: BonusEntry[], from: number): number | null {
  for (let step = 1; step <= entries.length; step++) {
    const i = (from + step) % entries.length
    if (entries[i].status !== BonusEntryStatus.ANSWERED) return i
  }
  return null
}

function setEntry(bonus: BonusState, entry: BonusEntry): BonusEntry[][] {
  return bonus.entries.map((list, p) =>
    p === bonus.player
      ? list.map((e, i) => (i === bonus.current ? entry : e))
      : list,
  )
}

function requireAnswering(state: GameState): BonusState {
  return requireBonus(
    state,
    BonusPhase.ANSWERING,
    'Answers are taken while the clock is running',
  )
}

function requireBonus(
  state: GameState,
  phase: BonusPhase,
  message: string,
): BonusState {
  if (!state.bonus || state.bonus.phase !== phase) {
    throw new GameRuleError(message)
  }
  return state.bonus
}

/**
 * Every accepted bonus event moves `step` on, so the board can spot an undo, and
 * clears the try-again flag unless this event is the repeat.
 */
function withBonus(
  state: GameState,
  bonus: BonusState,
  tryAgain = false,
): GameState {
  return { ...state, bonus: { ...bonus, tryAgain, step: bonus.step + 1 } }
}
