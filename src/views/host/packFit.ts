import type { SurveyPack } from '../../surveys/types'
import {
  MIN_PLAYABLE_QUESTIONS,
  packTitle,
  playablePack,
} from '../../surveys/validation'

/** How many of a set's questions are complete enough to play. */
export const playableCount = (pack: SurveyPack) =>
  playablePack(pack).questions.length

/**
 * Why a set can't fill a game of `rounds` rounds, or null if it can: the rounds
 * plus one sudden-death round must fit in its complete questions.
 */
export function packFitProblem(
  pack: SurveyPack,
  rounds: number,
): string | null {
  const count = playableCount(pack)
  if (count < MIN_PLAYABLE_QUESTIONS) {
    return `"${packTitle(pack)}" needs at least ${MIN_PLAYABLE_QUESTIONS} complete questions. Finish it under Question sets.`
  }
  if (rounds >= count) {
    return `This question set has ${count} complete questions, so use at most ${count - 1} rounds (one is kept for a sudden-death tie-break).`
  }
  return null
}
