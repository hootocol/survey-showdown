import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import { BONUS_QUESTIONS } from '../engine/types'
import {
  BONUS_MAX_ANSWERS,
  BONUS_MIN_TOP_POINTS,
  MIN_ANSWERS,
  SurveySource,
} from '../surveys/types'
import { AiError, AiMessage } from './errors'
import { fakeClaude, fruitQuestion, rawReply } from './fakeClaude'
import { CLAUDE_MODEL } from './ask'
import {
  generateAnswers,
  generateBonus,
  generateMore,
  generateSet,
} from './generate'

const NOW = '2026-12-07T12:00:00.000Z'
const questions = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) =>
    fruitQuestion(`${prefix} ${i + 1} topic${i}`),
  )

describe('generating a question set', () => {
  it('asks Claude Haiku for the topic and count, with bonus questions', async () => {
    const { claude, create, prompt } = fakeClaude({
      title: 'Snack Attack',
      questions: questions('Name a snack', 6),
      bonusQuestions: questions('Quick', 7),
    })
    const pack = await generateSet(claude, { topic: 'snacks', count: 6 }, NOW)
    expect(create).toHaveBeenCalledOnce()
    const params = (create.mock.calls[0] as unknown as [{ model: string }])[0]
    expect(params.model).toBe(CLAUDE_MODEL)
    expect(prompt()).toContain('snacks')
    expect(prompt()).toContain('6 questions')

    expect(pack).toMatchObject({
      title: 'Snack Attack',
      description: 'snacks',
      createdAt: NOW,
      source: SurveySource.AI,
    })
    expect(pack.questions).toHaveLength(6)
    // A few spare are asked for, in case some aren't usable; five are kept.
    expect(pack.bonusQuestions).toHaveLength(BONUS_QUESTIONS)
  })

  it('makes up a topic when none is given', async () => {
    const { claude, prompt } = fakeClaude({
      title: 'Grab Bag',
      questions: questions('Q', 2),
      bonusQuestions: [],
    })
    const pack = await generateSet(claude, { topic: '  ', count: 2 }, NOW)
    expect(prompt()).toContain('everyday')
    expect(pack.description).toBeUndefined()
  })

  it('asks for bonus questions people mostly agree on: few answers, a big top one (D54)', async () => {
    const { claude, create } = fakeClaude({
      title: 'Snack Attack',
      questions: questions('Name a snack', 6),
      bonusQuestions: questions('Quick', 7),
    })
    await generateSet(claude, { topic: 'snacks', count: 6 }, NOW)
    const { system } = (
      create.mock.calls[0] as unknown as [{ system: string }]
    )[0]
    expect(system).toContain(
      `each with ${MIN_ANSWERS} to ${BONUS_MAX_ANSWERS} answers`,
    )
    expect(system).toContain(
      `the top answer has at least ${BONUS_MIN_TOP_POINTS}`,
    )
  })

  it('keeps the five bonus questions people agree on most, wherever Claude put them (D54)', async () => {
    // The first five spread out (top 30); the two spares have big top answers.
    const big = (text: string) => {
      const q = fruitQuestion(text)
      return {
        ...q,
        answers: q.answers.map((a, i) => (i === 0 ? { ...a, points: 55 } : a)),
      }
    }
    const { claude } = fakeClaude({
      title: 'Snack Attack',
      questions: questions('Name a snack', 6),
      bonusQuestions: [
        ...questions('Quick', 5),
        big('Name a big one topic98'),
        big('Name another big one topic99'),
      ],
    })
    const pack = await generateSet(claude, { topic: 'snacks', count: 6 }, NOW)
    expect(pack.bonusQuestions!.map((q) => q.text)).toEqual([
      'Quick 1 topic0',
      'Quick 2 topic1',
      'Quick 3 topic2',
      'Name a big one topic98',
      'Name another big one topic99',
    ])
  })

  it("doesn't reuse a main question as a bonus question", async () => {
    const { claude } = fakeClaude({
      title: 'T',
      questions: [fruitQuestion('Name a fruit')],
      bonusQuestions: [
        fruitQuestion('Name a fruit'),
        fruitQuestion('Name a pet'),
      ],
    })
    const pack = await generateSet(claude, { topic: '', count: 1 }, NOW)
    expect(pack.bonusQuestions!.map((q) => q.text)).toEqual(['Name a pet'])
  })

  it('adds more questions without repeating the ones already in the set', async () => {
    const { claude, prompt } = fakeClaude({
      questions: [fruitQuestion('Name a fruit'), fruitQuestion('Name a pet')],
    })
    const pack = {
      id: 'p',
      title: 'Mine',
      createdAt: NOW,
      source: SurveySource.AI,
      questions: [{ ...(await oneQuestion('Name a fruit')) }],
      bonusQuestions: [],
    }
    const more = await generateMore(claude, pack, 2)
    expect(prompt()).toContain('Name a fruit')
    expect(prompt()).toContain('2 more questions')
    expect(more.map((q) => q.text)).toEqual(['Name a pet'])
  })

  it('keeps the fresh five people agree on most, of the seven asked for (D54)', async () => {
    const big = (text: string) => {
      const q = fruitQuestion(text)
      return {
        ...q,
        answers: q.answers.map((a, i) => (i === 0 ? { ...a, points: 55 } : a)),
      }
    }
    const { claude } = fakeClaude({
      questions: [
        ...questions('Quick', 5),
        big('Name a big one topic98'),
        big('Name another big one topic99'),
      ],
    })
    const pack = {
      id: 'p',
      title: 'Mine',
      createdAt: NOW,
      source: SurveySource.AI,
      questions: [await oneQuestion('Name a fruit')],
    }
    const bonus = await generateBonus(claude, pack)
    expect(bonus.map((q) => q.text)).toEqual([
      'Quick 1 topic0',
      'Quick 2 topic1',
      'Quick 3 topic2',
      'Name a big one topic98',
      'Name another big one topic99',
    ])
  })

  it("writes new bonus questions that don't repeat the set's questions", async () => {
    const { claude, prompt } = fakeClaude({
      questions: [fruitQuestion('Name a fruit'), ...questions('Quick', 6)],
    })
    const pack = {
      id: 'p',
      title: 'Mine',
      createdAt: NOW,
      source: SurveySource.AI,
      questions: [await oneQuestion('Name a fruit')],
      bonusQuestions: [await oneQuestion('Name a vegetable')],
    }
    const bonus = await generateBonus(claude, pack)
    expect(prompt()).toContain('Name a fruit')
    // The ones being replaced, too, so the new ones are new.
    expect(prompt()).toContain('Name a vegetable')
    expect(bonus).toHaveLength(BONUS_QUESTIONS)
    expect(bonus.map((q) => q.text)).not.toContain('Name a fruit')
  })
})

describe("answering the host's own question", () => {
  const pack = async () => ({
    id: 'p',
    title: 'Mine',
    createdAt: NOW,
    source: SurveySource.AI,
    questions: [await oneQuestion('Name a fruit')],
  })

  it("asks Claude for the answers, keeping the host's words", async () => {
    const { claude, prompt } = fakeClaude({
      answers: fruitQuestion('x').answers,
    })
    const question = await generateAnswers(
      claude,
      await pack(),
      '  Name something in a lunchbox ',
    )
    expect(prompt()).toContain('Name something in a lunchbox')
    expect(question.text).toBe('Name something in a lunchbox')
    expect(question.source).toBe(SurveySource.AI)
    expect(question.answers.map((a) => a.text)).toEqual([
      'Apple',
      'Banana',
      'Orange',
      'Grape',
      'Pear',
    ])
  })

  it('refuses a question the set already has, without asking Claude', async () => {
    const { claude, create } = fakeClaude()
    const error = await generateAnswers(
      claude,
      await pack(),
      'name a fruit!',
    ).catch((e) => e)
    expect(error).toBeInstanceOf(AiError)
    expect(error.message).toBe(AiMessage.ALREADY_IN_SET)
    expect(create).not.toHaveBeenCalled()
  })

  it('says when the answers are not usable', async () => {
    const { claude } = fakeClaude({ answers: [] })
    const error = await generateAnswers(
      claude,
      await pack(),
      'Name a pet',
    ).catch((e) => e)
    expect(error.message).toBe(AiMessage.NOTHING_USABLE)
  })
})

describe('when generating fails', () => {
  const failsWith = async (output: unknown) => {
    const { claude } = fakeClaude(output)
    return generateSet(claude, { topic: 'x', count: 2 }, NOW).catch((e) => e)
  }

  it('explains an API failure in words for the host', async () => {
    const error = await failsWith(
      Anthropic.APIError.generate(401, undefined, 'x', new Headers()),
    )
    expect(error).toBeInstanceOf(AiError)
    expect(error.message).toBe(AiMessage.BAD_KEY)
  })

  it('says when Claude declines, or is cut off', async () => {
    const refused = await failsWith(
      rawReply("I can't help with that.", 'refusal'),
    )
    expect(refused.message).toBe(AiMessage.REFUSED)
    const cut = await failsWith(rawReply('{"title":"T","quest', 'max_tokens'))
    expect(cut.message).toBe(AiMessage.CUT_SHORT)
  })

  it("says when Claude's reply isn't the shape asked for", async () => {
    const notJson = await failsWith(rawReply('Here you go!', 'end_turn'))
    expect(notJson.message).toBe(AiMessage.NOTHING_USABLE)
    const wrongShape = await failsWith({ title: 'T' })
    expect(wrongShape.message).toBe(AiMessage.NOTHING_USABLE)
  })

  it('says when none of the questions could be used', async () => {
    const error = await failsWith({
      title: 'T',
      questions: [{ text: 'Q', answers: [] }],
      bonusQuestions: [],
    })
    expect(error.message).toBe(AiMessage.NOTHING_USABLE)
  })
})

async function oneQuestion(text: string) {
  const { toQuestions } = await import('./questions')
  let n = 0
  return toQuestions([fruitQuestion(text)], [], () => `x${++n}`)[0]
}
