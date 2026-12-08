import type { SurveyQuestion } from '../surveys/types'

// No Claude code here: the host console imports this, and must load without the SDK.

/** What Claude made of what a player said (PLAN §7.1, D29). */
export const HeardKind = {
  /** One of the answers on the survey. */
  ANSWER: 'answer',
  /** An answer, but not one on the survey. */
  NONE: 'none',
  /** Bonus round: the player passed. */
  PASS: 'pass',
  /** No answer was caught (only the question, or nothing clear). */
  NOTHING: 'nothing',
} as const

export type Heard =
  | {
      kind: typeof HeardKind.ANSWER
      answerId: string
      /** What the player said, in a few words for the board (D24). */
      summary: string
    }
  | { kind: typeof HeardKind.NONE; summary: string }
  | { kind: typeof HeardKind.PASS }
  | { kind: typeof HeardKind.NOTHING }

export interface JudgeInput {
  question: SurveyQuestion
  /** The speech-to-text transcript. */
  said: string
  /** The recognizer's other, less likely guesses at the same words. */
  alternatives: string[]
  /** Bonus round: the host may be heard reading the question, and players can pass. */
  bonus: boolean
}

/** Claude's call on what was said. Rejects with an AiError written for the host. */
export type Judge = (input: JudgeInput) => Promise<Heard>
