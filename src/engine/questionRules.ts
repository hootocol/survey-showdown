import type { SurveyQuestion } from '../surveys/types'
import { MAX_ANSWERS, MIN_ANSWERS } from '../surveys/types'
import { GameRuleError } from './types'

/** A question can be played: 4–10 answers (D16), each with its own id. */
export function assertPlayableQuestion(question: SurveyQuestion): void {
  const count = question.answers.length
  if (count < MIN_ANSWERS || count > MAX_ANSWERS) {
    throw new GameRuleError(
      `A question needs ${MIN_ANSWERS} to ${MAX_ANSWERS} answers (this one has ${count})`,
    )
  }
  if (new Set(question.answers.map((a) => a.id)).size !== count) {
    throw new GameRuleError('Each answer on a question needs its own id')
  }
}
