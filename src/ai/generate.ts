import type Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'
import { BONUS_QUESTIONS } from '../engine/types'
import { createId } from '../surveys/storedPack'
import type { SurveyPack, SurveyQuestion } from '../surveys/types'
import { SurveySource } from '../surveys/types'
import { AiError, aiErrorMessage, AiMessage } from './errors'
import type { GeneratedQuestion } from './questions'
import { isNearDuplicate, toQuestions } from './questions'

/** The model for everything Claude does in the game (PLAN §7). */
export const CLAUDE_MODEL = 'claude-haiku-5-5'
const MAX_TOKENS = 16000
/** How many questions can be asked for at once: a set's first batch, or more. */
export const GENERATE_LIMITS = {
  SET: { min: 2, max: 15, start: 8 },
  MORE: { min: 1, max: 15, start: 3 },
} as const
type Limits = (typeof GENERATE_LIMITS)[keyof typeof GENERATE_LIMITS]

/** Why a count can't be asked for, or null when it can. */
export function countProblem(
  count: number,
  { min, max }: Limits,
  what: string,
): string | null {
  return Number.isInteger(count) && count >= min && count <= max
    ? null
    : `Ask for ${min} to ${max} ${what}.`
}

/** Spare bonus questions asked for, in case some aren't usable. */
const SPARE_BONUS = 2

const answerSchema = z.object({
  text: z.string(),
  points: z.number(),
  aliases: z.array(z.string()),
})
const questionSchema = z.object({
  text: z.string(),
  answers: z.array(answerSchema),
})
const setSchema = z.object({
  title: z.string(),
  questions: z.array(questionSchema),
  bonusQuestions: z.array(questionSchema),
})
const questionsSchema = z.object({ questions: z.array(questionSchema) })
const answersSchema = z.object({ answers: z.array(answerSchema) })

const SYSTEM = `You write survey questions for Survey Showdown, a family party game. Two families try to guess the most popular answers to questions put to 100 people, such as "Name something people take to the beach."

For each question:
- Write it short and clear, as an open prompt ("Name something...", "Tell me a...", "What do people..."). Keep everything family-friendly.
- Give the answers real people would actually say, most popular first. Use between 4 and 10 answers, and vary the count from question to question: some with 4 or 5, some with 8 to 10.
- "points" is how many of the 100 people gave that answer: a whole number, at least 2. A question's points add up to 100 or less (rarer answers aren't listed). The top answer usually has 25 to 45.
- Write each answer as it would appear on the board: one to three words.
- "aliases" are other ways a player might say the same answer: synonyms, singular or plural, everyday or brand names. Give 1 to 4, or none when there's no natural one.

Bonus questions are for the quick-fire bonus round, where a player has seconds per question: make them very short and easy to answer instantly ("Name a fruit"), each with 5 to 8 answers.

Never repeat a question the set already has, or ask the same thing in other words.`

const list = (texts: string[]) => texts.map((t) => `- ${t}`).join('\n')
const alreadyIn = (texts: string[]) =>
  texts.length === 0
    ? ''
    : `\n\nThe set already has these questions; don't repeat them:\n${list(texts)}`
const textsOf = (questions: SurveyQuestion[] | undefined) =>
  (questions ?? []).map((q) => q.text)
/** Every question a set has, main and bonus: Claude shouldn't repeat any. */
const allTexts = (pack: SurveyPack) => [
  ...textsOf(pack.questions),
  ...textsOf(pack.bonusQuestions),
]

/**
 * One request for structured output; every failure becomes an AiError. The reply
 * is parsed here, after its stop reason is checked: a refusal or a reply cut off
 * at max_tokens isn't valid JSON, and must be told apart from a reply that is.
 */
async function ask<T>(
  claude: Anthropic,
  prompt: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const format = zodOutputFormat(schema)
  let response
  try {
    response = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: MAX_TOKENS,
      // Quick answers keep the host waiting less; the questions don't need deep thought.
      output_config: { effort: 'low', format },
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    })
  } catch (e) {
    throw new AiError(aiErrorMessage(e))
  }
  if (response.stop_reason === 'refusal') throw new AiError(AiMessage.REFUSED)
  if (response.stop_reason === 'max_tokens') {
    throw new AiError(AiMessage.CUT_SHORT)
  }
  const text = response.content.find((block) => block.type === 'text')
  try {
    if (!text) throw new Error('no text')
    return format.parse(text.text) as T
  } catch {
    throw new AiError(AiMessage.NOTHING_USABLE)
  }
}

function usable(
  generated: GeneratedQuestion[],
  existing: string[],
): SurveyQuestion[] {
  const questions = toQuestions(generated, existing, createId)
  if (questions.length === 0) throw new AiError(AiMessage.NOTHING_USABLE)
  return questions
}

export interface GenerateRequest {
  /** What the set is about; blank for everyday topics. */
  topic: string
  /** How many main-round questions. */
  count: number
}

/** A new question set from Claude: its title, questions and bonus questions (D18). */
export async function generateSet(
  claude: Anthropic,
  { topic, count }: GenerateRequest,
  createdAt: string,
): Promise<SurveyPack> {
  const about = topic.trim()
  const output = await ask(
    claude,
    `Write a question set ${about ? `on this topic: ${about}` : 'on everyday topics anyone can play'}.
- A short, fun title for the set.
- ${count} questions.
- ${BONUS_QUESTIONS + SPARE_BONUS} bonus questions.`,
    setSchema,
  )
  const questions = usable(output.questions, [])
  const bonusQuestions = toQuestions(
    output.bonusQuestions,
    textsOf(questions),
    createId,
  ).slice(0, BONUS_QUESTIONS)
  const pack: SurveyPack = {
    id: createId(),
    title: output.title.trim() || about,
    createdAt,
    source: SurveySource.AI,
    questions,
    bonusQuestions,
  }
  if (about) pack.description = about
  return pack
}

const setName = (pack: SurveyPack) =>
  `the set "${pack.title}"${pack.description ? ` (about ${pack.description})` : ''}`

/** More questions for a set, none repeating what it has (D18). */
export async function generateMore(
  claude: Anthropic,
  pack: SurveyPack,
  count: number,
): Promise<SurveyQuestion[]> {
  const existing = allTexts(pack)
  const output = await ask(
    claude,
    `Write ${count} more questions for ${setName(pack)}, in the same spirit.${alreadyIn(existing)}`,
    questionsSchema,
  )
  return usable(output.questions, existing)
}

/** A fresh five bonus questions for a set (requirement 20). */
export async function generateBonus(
  claude: Anthropic,
  pack: SurveyPack,
): Promise<SurveyQuestion[]> {
  // The bonus questions being replaced count too: the new ones should be new.
  const existing = allTexts(pack)
  const output = await ask(
    claude,
    `Write ${BONUS_QUESTIONS + SPARE_BONUS} bonus questions for ${setName(pack)}.${alreadyIn(existing)}`,
    questionsSchema,
  )
  return usable(output.questions, existing).slice(0, BONUS_QUESTIONS)
}

/**
 * The host's own question, with answers by Claude (Mode B, D28). The host's
 * wording is kept; a question the set already has is refused before asking.
 */
export async function generateAnswers(
  claude: Anthropic,
  pack: SurveyPack,
  questionText: string,
): Promise<SurveyQuestion> {
  const text = questionText.trim()
  const existing = allTexts(pack)
  if (existing.some((t) => isNearDuplicate(t, text))) {
    throw new AiError(AiMessage.ALREADY_IN_SET)
  }
  const output = await ask(
    claude,
    `Write the answers for this question in ${setName(pack)}, keeping its wording:
${text}`,
    answersSchema,
  )
  return usable([{ text, answers: output.answers }], existing)[0]
}
