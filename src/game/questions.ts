import type { GameState } from '../engine/types'
import { BONUS_QUESTIONS } from '../engine/types'
import { easiestBonus } from '../surveys/bonusFit'
import type { SurveyPack, SurveyQuestion } from '../surveys/types'

/** The first question in the pack that hasn't been played (or isn't on the board now). */
export function nextQuestion(
  pack: SurveyPack,
  state: GameState,
): SurveyQuestion | null {
  const used = playedQuestionIds(state)
  return pack.questions.find((q) => !used.has(q.id)) ?? null
}

/**
 * The bonus round's questions: from the pack's own bonus list, or else from
 * questions not yet played in this game. Null when the pack can't supply enough.
 */
export function bonusQuestionsFor(
  pack: SurveyPack,
  state: GameState,
): SurveyQuestion[] | null {
  if ((pack.bonusQuestions?.length ?? 0) >= BONUS_QUESTIONS) {
    return easiestBonus(pack.bonusQuestions!)
  }
  const played = playedQuestionIds(state)
  const unplayed = pack.questions.filter((q) => !played.has(q.id))
  return unplayed.length >= BONUS_QUESTIONS ? easiestBonus(unplayed) : null
}

/** Questions used in this game, including the one on the board now. */
function playedQuestionIds(state: GameState): Set<string> {
  const ids = new Set(state.completedRounds.map((r) => r.questionId))
  if (state.round) ids.add(state.round.question.id)
  return ids
}
