/**
 * Test helper: a stand-in Claude client. Like the real API, `messages.create`
 * answers with a text block (the JSON Claude wrote) and a stop reason.
 */
import type Anthropic from '@anthropic-ai/sdk'
import { vi } from 'vitest'
import type { GeneratedQuestion } from './questions'

export const fruitQuestion = (text: string): GeneratedQuestion => ({
  text,
  answers: [
    { text: 'Apple', points: 30, aliases: ['apples'] },
    { text: 'Banana', points: 25, aliases: [] },
    { text: 'Orange', points: 20, aliases: [] },
    { text: 'Grape', points: 10, aliases: [] },
    { text: 'Pear', points: 5, aliases: [] },
  ],
})

/** A reply other than finished JSON: a refusal, a cut-off answer, stray text. */
export const rawReply = (text: string, stopReason: string) => ({
  raw: { text, stopReason },
})

type Output = unknown

/**
 * Each call answers with the next output: an object (sent as JSON), a
 * `rawReply`, an Error (thrown), or a promise of one of those (to hold a reply).
 */
export function fakeClaude(...outputs: Output[]) {
  const create = vi.fn(async () => {
    const next = await outputs.shift()
    if (next instanceof Error) throw next
    const raw = (next as { raw?: { text: string; stopReason: string } })?.raw
    return {
      stop_reason: raw?.stopReason ?? 'end_turn',
      content: [{ type: 'text', text: raw?.text ?? JSON.stringify(next) }],
    }
  })
  const retrieve = vi.fn(async () => ({ id: 'model' }))
  const claude = {
    messages: { create },
    models: { retrieve },
  } as unknown as Anthropic
  /** The prompt text of call `n`. */
  const prompt = (n = 0): string =>
    (
      create.mock.calls[n] as unknown as [{ messages: { content: string }[] }]
    )[0].messages[0].content
  return { claude, create, retrieve, prompt }
}

/** A reply held until `release` is called, to act while Claude is "writing". */
export function heldReply(output: Output) {
  let release = () => {}
  const reply = new Promise<Output>((resolve) => {
    release = () => resolve(output)
  })
  return { reply, release: () => release() }
}
