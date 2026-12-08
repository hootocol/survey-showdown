import type Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import type { z } from 'zod'
import { AiError, aiErrorMessage, AiMessage } from './errors'

/** The model for everything Claude does in the game (PLAN §7). */
export const CLAUDE_MODEL = 'claude-haiku-5-5'

/**
 * One request for structured output; every failure becomes an AiError. The reply
 * is parsed here, after its stop reason is checked: a refusal or a reply cut off
 * at max_tokens isn't valid JSON, and must be told apart from a reply that is.
 */
export async function ask<T>(
  claude: Anthropic,
  system: string,
  maxTokens: number,
  prompt: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const format = zodOutputFormat(schema)
  let response
  try {
    response = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      // Quick answers keep the host waiting; none of these tasks needs deep thought.
      output_config: { effort: 'low', format },
      system,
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
