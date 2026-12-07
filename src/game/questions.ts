import type { GameState } from '../engine/types'
import type { SurveyPack, SurveyQuestion } from '../surveys/types'

/** The first question in the pack that hasn't been played (or isn't on the board now). */
export function nextQuestion(
  pack: SurveyPack,
  state: GameState,
): SurveyQuestion | null {
  const used = new Set(state.completedRounds.map((r) => r.questionId))
  if (state.round) used.add(state.round.question.id)
  return pack.questions.find((q) => !used.has(q.id)) ?? null
}
