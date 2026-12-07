import { SURVEYED_DEFAULT } from './samples/build'
import type { SurveyAnswer, SurveyPack, SurveyQuestion } from './types'
import { SurveySource } from './types'

/** A question set file says what it is, so other JSON isn't mistaken for one. */
const FILE_FORMAT = 'survey-showdown-question-set'
const FILE_VERSION = 1
const FILE_SUFFIX = '.survey.json'
/** Far bigger than any real set; a bigger file would only fill the browser's storage. */
export const MAX_PACK_FILE_BYTES = 1_000_000
export const PACK_FILE_TOO_BIG =
  'That file is too big to be a question set (over 1 MB).'

export class PackFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PackFileError'
  }
}

/** A fresh id for a set, question or answer. */
export const createId = (): string => crypto.randomUUID()

type MakeId = () => string

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const SOURCES: readonly unknown[] = Object.values(SurveySource)

/** Thrown inside the readers; callers turn it into a null or a PackFileError. */
class Unreadable extends Error {}

/**
 * The id to use. An imported set gets all-new ids (`makeId`): a file's own ids
 * mean nothing here and may repeat. A stored set keeps its ids, which games and
 * the library refer to, and must have them.
 */
function idFrom(value: unknown, makeId: MakeId | null): string {
  if (makeId) return makeId()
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

function readAnswer(raw: unknown, makeId: MakeId | null): SurveyAnswer {
  if (!isObject(raw) || !isString(raw.text) || !('points' in raw)) {
    throw new Unreadable()
  }
  const aliases = Array.isArray(raw.aliases) ? raw.aliases.filter(isString) : []
  return {
    id: idFrom(raw.id, makeId),
    text: raw.text,
    points: pointsFrom(raw.points),
    aliases,
  }
}

function readQuestion(raw: unknown, makeId: MakeId | null): SurveyQuestion {
  if (!isObject(raw) || !isString(raw.text) || !Array.isArray(raw.answers)) {
    throw new Unreadable()
  }
  return {
    id: idFrom(raw.id, makeId),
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
    answers: raw.answers.map((a) => readAnswer(a, makeId)),
  }
}

function readQuestions(raw: unknown, makeId: MakeId | null): SurveyQuestion[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw new Unreadable()
  return raw.map((q) => readQuestion(q, makeId))
}

function readAnyPack(raw: unknown, makeId: MakeId | null): SurveyPack {
  if (!isObject(raw) || !isString(raw.title)) throw new Unreadable()
  const pack: SurveyPack = {
    id: idFrom(raw.id, makeId),
    title: raw.title,
    createdAt: isString(raw.createdAt)
      ? raw.createdAt
      : new Date().toISOString(),
    source: SOURCES.includes(raw.source)
      ? (raw.source as SurveySource)
      : SurveySource.MANUAL,
    questions: readQuestions(raw.questions, makeId),
    bonusQuestions: readQuestions(raw.bonusQuestions, makeId),
  }
  if (isString(raw.description)) pack.description = raw.description
  if (isString(raw.author)) pack.author = raw.author
  return pack
}

/** A set as stored in this browser, ids and all; null if it can't be read. */
export function readPack(raw: unknown): SurveyPack | null {
  try {
    return readAnyPack(raw, null)
  } catch (e) {
    if (e instanceof Unreadable) return null
    throw e
  }
}

/**
 * A set from an imported file (an exported set, or a hand-written one with
 * missing ids). It always gets a new set id, so importing never replaces a set.
 */
export function readPackFile(
  text: string,
  makeId: MakeId = createId,
): SurveyPack {
  if (text.length > MAX_PACK_FILE_BYTES)
    throw new PackFileError(PACK_FILE_TOO_BIG)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new PackFileError("That file isn't readable JSON.")
  }
  const body = isObject(raw) && raw.format === FILE_FORMAT ? raw.pack : raw
  try {
    return readAnyPack(body, makeId)
  } catch (e) {
    if (e instanceof Unreadable) {
      throw new PackFileError(
        "That file isn't a question set: each question needs its words and answers, and each answer its words and points.",
      )
    }
    throw e
  }
}

/** The text of an exported set. */
export function packFileText(pack: SurveyPack): string {
  return JSON.stringify(
    { format: FILE_FORMAT, version: FILE_VERSION, pack },
    null,
    2,
  )
}

/** "Mom's Party: 2026!" → "moms-party-2026.survey.json". */
export function packFileName(pack: SurveyPack): string {
  const slug = pack.title
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'question-set'}${FILE_SUFFIX}`
}
