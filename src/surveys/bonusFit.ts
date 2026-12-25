import { BONUS_QUESTIONS } from '../engine/types'
import type { SurveyQuestion } from './types'
import { BONUS_MAX_ANSWERS, BONUS_MIN_TOP_POINTS } from './types'

const topPoints = (question: SurveyQuestion) =>
  Math.max(...question.answers.map((a) => a.points))

/**
 * A question most people answer the same way (D54): few answers and a big top
 * one, as a bonus question should be.
 */
export const isBonusShaped = (question: SurveyQuestion) =>
  question.answers.length <= BONUS_MAX_ANSWERS &&
  topPoints(question) >= BONUS_MIN_TOP_POINTS

/**
 * The five bonus questions to play (D54): those people agree on first, then
 * the biggest top answers; ties go to the earlier. Kept in the order given.
 */
export function easiestBonus(questions: SurveyQuestion[]): SurveyQuestion[] {
  // Those people agree on, whatever the others' points; then by top answer.
  const byFit = (a: SurveyQuestion, b: SurveyQuestion) =>
    Number(isBonusShaped(b)) - Number(isBonusShaped(a)) ||
    topPoints(b) - topPoints(a)
  const picked = new Set([...questions].sort(byFit).slice(0, BONUS_QUESTIONS))
  return questions.filter((q) => picked.has(q))
}
