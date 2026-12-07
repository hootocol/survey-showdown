import type { SurveyQuestion } from '../surveys/types'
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

export const RevealPart = { WORDS: 'words', POINTS: 'points' } as const
export type RevealPartId = (typeof RevealPart)[keyof typeof RevealPart]

export interface NextReveal {
  question: number
  part: RevealPartId
  /** The answer isn't on the survey, so the host may type what was said. */
  needsWords: boolean
}

/** What the next reveal turns over for the current player; null if not revealing. */
export function nextReveal(bonus: BonusState): NextReveal | null {
  if (bonus.phase !== BonusPhase.REVEALING) return null
  const own = bonus.entries[bonus.player]
  const question = own.findIndex((e) => !e.pointsRevealed)
  const entry = own[question]
  if (entry.textRevealed) {
    return { question, part: RevealPart.POINTS, needsWords: false }
  }
  return {
    question,
    part: RevealPart.WORDS,
    needsWords: isUnmatched(entry),
  }
}

const isUnmatched = (entry: BonusEntry) =>
  entry.status === BonusEntryStatus.ANSWERED && entry.answerId === null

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

/** Player 2's view of the current question: player 1's survey answer to it, if any. */
export function firstPlayersAnswerId(bonus: BonusState): string | null {
  return bonus.player > 0 ? bonus.entries[0][bonus.current].answerId : null
}

export function startBonus(
  state: GameState,
  questions: SurveyQuestion[],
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
      phase: BonusPhase.READY,
      current: 0,
      clockStartedAt: null,
      entries: Array.from({ length: BONUS_PLAYERS }, () =>
        questions.map(() => emptyEntry),
      ),
      duplicates: 0,
      tryAgain: false,
      step: 0,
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

export function answer(state: GameState, answerId: string | null): GameState {
  const bonus = requireAnswering(state)
  const question = bonus.questions[bonus.current]
  const match =
    answerId === null ? null : question.answers.find((a) => a.id === answerId)
  if (match === undefined) {
    throw new GameRuleError('That answer is not on this question')
  }

  if (match && match.id === firstPlayersAnswerId(bonus)) {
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
    text: match?.text ?? '',
    points: match?.points ?? 0,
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
 * Turns over the next thing on this player's side: an answer's words, then its
 * points. An unanswered question shows its (empty) words and 0 in one step.
 */
export function revealNext(state: GameState, text?: string): GameState {
  const bonus = requireBonus(
    state,
    BonusPhase.REVEALING,
    'Answers are revealed after the clock stops',
  )
  const { question: index, part, needsWords } = nextReveal(bonus)!
  const entry = bonus.entries[bonus.player][index]
  let revealed: BonusEntry
  if (part === RevealPart.POINTS) {
    revealed = { ...entry, pointsRevealed: true }
  } else {
    const typed = typeof text === 'string' ? text.trim() : ''
    revealed = {
      ...entry,
      text: needsWords ? typed : entry.text,
      textRevealed: true,
      // Nothing was said: the words (none) and the 0 show together.
      pointsRevealed: entry.status !== BonusEntryStatus.ANSWERED,
    }
  }
  const entries = bonus.entries.map((list, p) =>
    p === bonus.player
      ? list.map((e, i) => (i === index ? revealed : e))
      : list,
  )
  const turnDone = entries[bonus.player].every((e) => e.pointsRevealed)
  if (!turnDone) return withBonus(state, { ...bonus, entries })
  const lastPlayer = bonus.player === BONUS_PLAYERS - 1
  return withBonus(
    state,
    lastPlayer
      ? { ...bonus, entries, phase: BonusPhase.COMPLETE }
      : {
          ...bonus,
          entries,
          player: bonus.player + 1,
          phase: BonusPhase.READY,
          current: 0,
          clockStartedAt: null,
        },
  )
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
