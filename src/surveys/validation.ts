import { BONUS_QUESTIONS } from '../engine/types'
import type { SurveyAnswer, SurveyPack, SurveyQuestion } from './types'
import { easiestBonus, isBonusShaped } from './bonusFit'
import {
  BONUS_MAX_ANSWERS,
  BONUS_MIN_TOP_POINTS,
  MAX_ANSWERS,
  MIN_ANSWERS,
} from './types'

/** An answer needs at least two respondents (PLAN §6). */
export const MIN_POINTS = 2
/** A set needs this many complete questions to play: rounds plus a tie-break. */
export const MIN_PLAYABLE_QUESTIONS = 2

const sameWords = (text: string) => text.trim().toLowerCase()

/** What a set is called on screen, even before it has a title. */
export const packTitle = (pack: SurveyPack): string =>
  pack.title.trim() || 'Untitled set'

/** The points given so far (a number not yet typed counts as none). */
export const pointsTotal = (answers: SurveyAnswer[]): number =>
  answers.reduce(
    (sum, a) => sum + (Number.isFinite(a.points) ? a.points : 0),
    0,
  )

/** What stops a question being played, in words for the editor; empty when it's ready. */
export function questionProblems(question: SurveyQuestion): string[] {
  const problems: string[] = []
  const { answers } = question
  if (question.text.trim() === '') problems.push('Write the question.')
  if (answers.length < MIN_ANSWERS || answers.length > MAX_ANSWERS) {
    problems.push(
      `Give it ${MIN_ANSWERS} to ${MAX_ANSWERS} answers (it has ${answers.length}).`,
    )
  }
  const seen = new Set<string>()
  const repeated = new Set<string>()
  answers.forEach((answer, i) => {
    const n = i + 1
    const words = sameWords(answer.text)
    if (words === '') {
      problems.push(`Answer ${n} needs words.`)
    } else if (seen.has(words) && !repeated.has(words)) {
      repeated.add(words)
      problems.push(`"${words}" is listed twice.`)
    }
    seen.add(words)
    if (!Number.isInteger(answer.points) || answer.points < MIN_POINTS) {
      problems.push(
        `Answer ${n} needs whole-number points of at least ${MIN_POINTS}.`,
      )
    }
  })
  const total = pointsTotal(answers)
  if (total > question.surveyed) {
    problems.push(
      `The points add up to ${total}, more than the ${question.surveyed} people surveyed.`,
    )
  }
  return problems
}

const isComplete = (question: SurveyQuestion) =>
  questionProblems(question).length === 0

/** What stops a set being played at all; empty when it can be played. */
export function packProblems(pack: SurveyPack): string[] {
  const count = playablePack(pack).questions.length
  return count < MIN_PLAYABLE_QUESTIONS
    ? [
        `Add at least ${MIN_PLAYABLE_QUESTIONS} complete questions to play it (it has ${count}).`,
      ]
    : []
}

/** Worth fixing, but doesn't stop the set being played. */
export function packNotes(pack: SurveyPack): string[] {
  const notes: string[] = []
  if (pack.title.trim() === '') notes.push('Give the set a title.')
  const bonus = playablePack(pack).bonusQuestions!.length
  if (bonus > 0 && bonus < BONUS_QUESTIONS) {
    notes.push(
      `Bonus questions are only used when there are at least ${BONUS_QUESTIONS} complete ones (it has ${bonus}).`,
    )
  }
  // The ones that would play, when the set has its own (D54).
  const playing =
    bonus >= BONUS_QUESTIONS
      ? easiestBonus(playablePack(pack).bonusQuestions!)
      : []
  const spread = playing.filter((q) => !isBonusShaped(q)).length
  if (spread > 0) {
    notes.push(
      `${spread} bonus question${spread === 1 ? ' has its' : 's have their'} answers spread out (more than ${BONUS_MAX_ANSWERS}, or a top answer under ${BONUS_MIN_TOP_POINTS}): the bonus goal may be out of reach.`,
    )
  }
  return notes
}

/** The set as a game sees it: unfinished questions are left out. */
export function playablePack(pack: SurveyPack): SurveyPack {
  return {
    ...pack,
    questions: pack.questions.filter(isComplete),
    bonusQuestions: (pack.bonusQuestions ?? []).filter(isComplete),
  }
}
