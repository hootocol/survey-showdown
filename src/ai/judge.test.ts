import { describe, expect, it } from 'vitest'
import { AiError, AiMessage } from './errors'
import { fakeClaude, fruitQuestion, rawReply } from './fakeClaude'
import { HeardKind } from './heard'
import { judgeAnswer } from './judge'
import type { SurveyQuestion } from '../surveys/types'

const question: SurveyQuestion = {
  id: 'q',
  text: 'Name a fruit',
  surveyed: 100,
  source: 'ai',
  answers: fruitQuestion('Name a fruit').answers.map((a, i) => ({
    ...a,
    id: `a${i + 1}`,
  })),
}
const judge = (
  output: unknown,
  said = 'a grannie smith',
  bonus = false,
  alternatives: string[] = [],
) => {
  const fake = fakeClaude(output)
  return {
    fake,
    heard: judgeAnswer(fake.claude, { question, said, alternatives, bonus }),
  }
}

describe('Claude judging an answer', () => {
  it('names the answer it matches, with a short summary', async () => {
    const { fake, heard } = judge({
      answerNumber: 1,
      passed: false,
      summary: 'Granny Smith',
    })
    expect(await heard).toEqual({
      kind: HeardKind.ANSWER,
      answerId: 'a1',
      summary: 'Granny Smith',
    })
    // The question, every answer by number, and what was heard.
    expect(fake.prompt()).toContain('Name a fruit')
    // With the other wordings the survey accepts.
    expect(fake.prompt()).toContain('1. Apple (also: apples)')
    expect(fake.prompt()).toMatch(/^2. Banana$/m)
    expect(fake.prompt()).toContain('5. Pear')
    expect(fake.prompt()).toContain('a grannie smith')
  })

  it("gives Claude the recognizer's other guesses, when there are any", async () => {
    const output = { answerNumber: 5, passed: false, summary: 'Pears' }
    const withOthers = judge(output, 'bears', false, ['pears', 'pairs'])
    await withOthers.heard
    expect(withOthers.fake.prompt()).toContain('Transcript: bears')
    expect(withOthers.fake.prompt()).toContain(
      'Other things it may have been: pears; pairs',
    )
    const without = judge(output, 'pears')
    await without.heard
    expect(without.fake.prompt()).not.toContain('Other things')
  })

  it("uses the survey's words when the summary is blank", async () => {
    const { heard } = judge({ answerNumber: 2, passed: false, summary: ' ' })
    expect(await heard).toMatchObject({ summary: 'Banana' })
  })

  it('says not on the survey for 0, or a number not on the list', async () => {
    for (const answerNumber of [0, 6, 1.5]) {
      const { heard } = judge({ answerNumber, passed: false, summary: 'Kiwi' })
      expect(await heard).toEqual({ kind: HeardKind.NONE, summary: 'Kiwi' })
    }
  })

  it('says when no answer was caught', async () => {
    const { heard } = judge({ answerNumber: 0, passed: false, summary: '' })
    expect(await heard).toEqual({ kind: HeardKind.NOTHING })
  })

  it('hears a pass in the bonus round only', async () => {
    const pass = { answerNumber: 0, passed: true, summary: '' }
    expect(await judge(pass, 'pass', true).heard).toEqual({
      kind: HeardKind.PASS,
    })
    expect(await judge(pass, 'pass', false).heard).toEqual({
      kind: HeardKind.NOTHING,
    })
  })

  it('tells Claude to leave out the question in the bonus round', async () => {
    const { fake, heard } = judge(
      { answerNumber: 1, passed: false, summary: 'Apple' },
      'x',
      true,
    )
    await heard
    const system = (
      fake.create.mock.calls[0] as unknown as [{ system: string }]
    )[0].system
    // The player reads it off the board, and may read it out (D31).
    expect(system).toContain(
      'the question read aloud, by the host or the player',
    )
  })

  it('fails in words for the host', async () => {
    const error = await judge(rawReply('no', 'refusal')).heard.catch((e) => e)
    expect(error).toBeInstanceOf(AiError)
    // In words for judging, not for writing questions.
    expect(error.message).toBe(AiMessage.NO_CALL)
  })
})
