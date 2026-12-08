import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { ask } from './ask'
import { createClaude } from './client'
import { AiError, aiErrorMessage, AiMessage } from './errors'
import type { Heard, JudgeInput } from './heard'
import { HeardKind } from './heard'

const MAX_TOKENS = 2000
/** A bonus turn is under a minute: a stalled call mustn't hold the mic for long. */
const JUDGE_LIMITS = { timeout: 15_000, maxRetries: 1 }

// These are worded for writing questions; judging says it its own way.
const WRITING_MESSAGES: ReadonlySet<string> = new Set([
  AiMessage.REFUSED,
  AiMessage.CUT_SHORT,
  AiMessage.NOTHING_USABLE,
])

// Answers by number: a number is easy to give exactly, unlike an id.
const judgementSchema = z.object({
  answerNumber: z.number(),
  passed: z.boolean(),
  summary: z.string(),
})

const SYSTEM = `You judge answers in Survey Showdown, a family party game. A player was asked a survey question and answered out loud. You get a speech-to-text transcript, which may have recognition slips (wrong words that sound alike). Decide which listed answer, if any, the player gave.

- Count it when it means the same thing: a synonym, a word the survey would group with it ("puppy" for "Dog"), a brand name for the thing, or a likely mishearing of it.
- Don't count it when it is only related, or changes the meaning.
- If the player gave more than one listed answer, choose the first one they said.
- You may also get the recognizer's other, less likely readings of the same words. If the transcript isn't a listed answer but one of those readings is, the player most likely said that answer: speech recognition often mishears short words.

Reply with:
- answerNumber: the listed answer's number, or 0 if none matches.
- passed: true only if the player passed or skipped instead of answering.
- summary: what the player answered, in 1 to 4 words as it would be written on the game board, with obvious mishearings fixed. Empty if no answer was given.`

const BONUS_NOTE = `This is the quick-fire bonus round. The transcript may start with the question read aloud, by the host or the player: that is not the player's answer, so ignore it.`

/** Claude's call on what the player said: which answer (if any), and a summary. */
export async function judgeAnswer(
  claude: Anthropic,
  { question, said, alternatives, bonus }: JudgeInput,
): Promise<Heard> {
  const answers = question.answers
  // With the other wordings the survey accepts for each.
  const list = answers
    .map((a, i) => {
      const also = a.aliases.length ? ` (also: ${a.aliases.join(', ')})` : ''
      return `${i + 1}. ${a.text}${also}`
    })
    .join('\n')
  const others = alternatives.length
    ? `\nOther things it may have been: ${alternatives.join('; ')}`
    : ''
  const output = await ask(
    claude,
    bonus ? `${SYSTEM}\n\n${BONUS_NOTE}` : SYSTEM,
    MAX_TOKENS,
    `Question: ${question.text}\n\nListed answers:\n${list}\n\nTranscript: ${said}${others}`,
    judgementSchema,
  ).catch((e: unknown) => {
    const message = aiErrorMessage(e)
    throw new AiError(
      WRITING_MESSAGES.has(message) ? AiMessage.NO_CALL : message,
    )
  })
  if (bonus && output.passed) return { kind: HeardKind.PASS }
  const answer = Number.isInteger(output.answerNumber)
    ? answers[output.answerNumber - 1]
    : undefined
  const summary = output.summary.trim()
  if (answer) {
    return {
      kind: HeardKind.ANSWER,
      answerId: answer.id,
      summary: summary || answer.text,
    }
  }
  return summary
    ? { kind: HeardKind.NONE, summary }
    : { kind: HeardKind.NOTHING }
}

/** A Judge for the host's key: imported only when the mic is used. */
export const judgeWithKey = (apiKey: string, input: JudgeInput) =>
  judgeAnswer(createClaude(apiKey, JUDGE_LIMITS), input)
