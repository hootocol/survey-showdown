import type { SurveyQuestion } from '../types'
import { SurveySource } from '../types'

/** [answer text, points, aliases?] */
export type AnswerSpec = [text: string, points: number, aliases?: string[]]

export const SURVEYED_DEFAULT = 100

/** Builds a hand-written sample question with stable ids like `holiday-3-a2`. */
export function buildQuestion(
  id: string,
  text: string,
  answers: AnswerSpec[],
): SurveyQuestion {
  return {
    id,
    text,
    surveyed: SURVEYED_DEFAULT,
    source: SurveySource.MANUAL,
    answers: answers.map(([answerText, points, aliases = []], index) => ({
      id: `${id}-a${index + 1}`,
      text: answerText,
      points,
      aliases,
    })),
  }
}
