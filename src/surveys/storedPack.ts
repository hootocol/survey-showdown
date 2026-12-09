/**
 * Reading question sets back from browser storage (the library, saved games), where
 * any value may be missing or malformed. Every set is made in the app.
 */
import { SURVEYED_DEFAULT } from './samples/build'
import type { SurveyAnswer, SurveyPack, SurveyQuestion } from './types'
import { SurveySource } from './types'

/** A fresh id for a set, question or answer. */
export const createId = (): string => crypto.randomUUID()

/** A set's timestamps: now, as an ISO string. */
export const now = (): string => new Date().toISOString()

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const SOURCES: readonly unknown[] = Object.values(SurveySource)

/** Thrown inside the readers; readPack turns it into a null. */
class Unreadable extends Error {}

/** A stored set keeps its ids, which games and the library refer to. */
function idFrom(value: unknown): string {
  if (isString(value) && value !== '') return value
  throw new Unreadable()
}

/**
 * An answer's points. A number too big to store (1e400) or lost on saving (null)
 * reads as 0, which the editor flags, rather than losing the set.
 */
function pointsFrom(value: unknown): number {
  if (value === null) return 0
  if (typeof value !== 'number') throw new Unreadable()
  return Number.isFinite(value) ? value : 0
}

function readAnswer(raw: unknown): SurveyAnswer {
  if (!isObject(raw) || !isString(raw.text) || !('points' in raw)) {
    throw new Unreadable()
  }
  const aliases = Array.isArray(raw.aliases) ? raw.aliases.filter(isString) : []
  return {
    id: idFrom(raw.id),
    text: raw.text,
    points: pointsFrom(raw.points),
    aliases,
  }
}

function readQuestion(raw: unknown): SurveyQuestion {
  if (!isObject(raw) || !isString(raw.text) || !Array.isArray(raw.answers)) {
    throw new Unreadable()
  }
  return {
    id: idFrom(raw.id),
    text: raw.text,
    surveyed:
      typeof raw.surveyed === 'number' &&
      Number.isFinite(raw.surveyed) &&
      raw.surveyed > 0
        ? raw.surveyed
        : SURVEYED_DEFAULT,
    source: SOURCES.includes(raw.source)
      ? (raw.source as SurveySource)
      : SurveySource.MANUAL,
    answers: raw.answers.map((a) => readAnswer(a)),
  }
}

function readQuestions(raw: unknown): SurveyQuestion[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw new Unreadable()
  return raw.map((q) => readQuestion(q))
}

function readAnyPack(raw: unknown): SurveyPack {
  if (!isObject(raw) || !isString(raw.title)) throw new Unreadable()
  const pack: SurveyPack = {
    id: idFrom(raw.id),
    title: raw.title,
    createdAt: isString(raw.createdAt)
      ? raw.createdAt
      : new Date().toISOString(),
    source: SOURCES.includes(raw.source)
      ? (raw.source as SurveySource)
      : SurveySource.MANUAL,
    questions: readQuestions(raw.questions),
    bonusQuestions: readQuestions(raw.bonusQuestions),
  }
  if (isString(raw.description)) pack.description = raw.description
  if (isString(raw.author)) pack.author = raw.author
  return pack
}

/** A set as stored in this browser, ids and all; null if it can't be read. */
export function readPack(raw: unknown): SurveyPack | null {
  try {
    return readAnyPack(raw)
  } catch (e) {
    if (e instanceof Unreadable) return null
    throw e
  }
}
