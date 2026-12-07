import { SURVEYED_DEFAULT } from '../surveys/samples/build'
import type { SurveyAnswer, SurveyQuestion } from '../surveys/types'
import { MAX_ANSWERS, SurveySource } from '../surveys/types'
import { MIN_POINTS, questionProblems } from '../surveys/validation'

/** A question as Claude writes it (the structured output's shape). */
export interface GeneratedQuestion {
  text: string
  answers: { text: string; points: number; aliases: string[] }[]
}

/** Two questions are the same if most of their words are (word-set overlap). */
const NEAR_DUPLICATE = 0.7

const words = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9']+/)
      .filter(Boolean),
  )
const key = (text: string) => text.trim().toLowerCase()

/** True when two question texts ask the same thing in nearly the same words. */
export function isNearDuplicate(a: string, b: string): boolean {
  const wa = words(a)
  const wb = words(b)
  const shared = [...wa].filter((w) => wb.has(w)).length
  const all = new Set([...wa, ...wb]).size
  return all > 0 && shared / all >= NEAR_DUPLICATE
}

/** Other wordings: trimmed, none blank, none repeating the answer or each other. */
function cleanAliases(answer: string, aliases: string[]): string[] {
  const seen = new Set([key(answer)])
  const kept: string[] = []
  for (const alias of aliases.map((a) => a.trim())) {
    if (alias === '' || seen.has(key(alias))) continue
    seen.add(key(alias))
    kept.push(alias)
  }
  return kept
}

/**
 * Points a board can use: whole numbers of at least MIN_POINTS, adding up to no
 * more than the people surveyed (scaled down if Claude's estimates overshoot).
 */
function fitPoints(points: number[]): number[] {
  let fitted = points.map((p) =>
    Math.max(MIN_POINTS, Math.round(Number.isFinite(p) ? p : 0)),
  )
  const total = fitted.reduce((a, b) => a + b, 0)
  if (total > SURVEYED_DEFAULT) {
    fitted = fitted.map((p) =>
      Math.max(MIN_POINTS, Math.floor((p * SURVEYED_DEFAULT) / total)),
    )
  }
  // The minimum can still push it over: take the excess a point at a time from
  // the biggest (the last of equals, so the order holds), never below the minimum.
  let excess = fitted.reduce((a, b) => a + b, 0) - SURVEYED_DEFAULT
  while (excess > 0) {
    const biggest = fitted.lastIndexOf(Math.max(...fitted))
    if (fitted[biggest] <= MIN_POINTS) break
    fitted[biggest]--
    excess--
  }
  return fitted
}

function toQuestion(
  generated: GeneratedQuestion,
  makeId: () => string,
): SurveyQuestion {
  const seen = new Set<string>()
  const answers = generated.answers
    .map((a) => ({ ...a, text: a.text.trim() }))
    .filter((a) => {
      if (a.text === '' || seen.has(key(a.text))) return false
      seen.add(key(a.text))
      return true
    })
    .sort((a, b) => b.points - a.points)
    .slice(0, MAX_ANSWERS)
  const points = fitPoints(answers.map((a) => a.points))
  return {
    id: makeId(),
    text: generated.text.trim(),
    surveyed: SURVEYED_DEFAULT,
    source: SurveySource.AI,
    answers: answers.map((a, i): SurveyAnswer => ({
      id: makeId(),
      text: a.text,
      points: points[i],
      aliases: cleanAliases(a.text, a.aliases),
    })),
  }
}

/**
 * Claude's questions, ready to play: tidied, checked like any question in the
 * editor, and without repeats of `existing` questions (or of each other).
 */
export function toQuestions(
  generated: GeneratedQuestion[],
  existing: string[],
  makeId: () => string,
): SurveyQuestion[] {
  const taken = [...existing]
  const kept: SurveyQuestion[] = []
  for (const g of generated) {
    const question = toQuestion(g, makeId)
    if (questionProblems(question).length > 0) continue
    if (taken.some((t) => isNearDuplicate(t, question.text))) continue
    taken.push(question.text)
    kept.push(question)
  }
  return kept
}
