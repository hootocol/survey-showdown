import { describe, expect, it } from 'vitest'
import { generalPack } from './samples/generalPack'
import {
  MAX_PACK_FILE_BYTES,
  packFileName,
  packFileText,
  PackFileError,
  readPack,
  readPackFile,
} from './packFile'
import { SurveySource } from './types'

describe('question set files', () => {
  it('round-trips a set through its file, under a new id', () => {
    const read = readPackFile(packFileText(generalPack), () => 'new-id')
    // Everything but the ids comes back as it was.
    const withoutIds = (p: typeof generalPack) =>
      JSON.parse(JSON.stringify(p, (key, v) => (key === 'id' ? undefined : v)))
    expect(withoutIds(read)).toEqual(withoutIds(generalPack))
    expect(read.id).toBe('new-id')
  })

  it('reads a bare set, filling in what a hand-written file leaves out', () => {
    const text = JSON.stringify({
      title: 'Snacks',
      questions: [
        {
          text: 'Name a crunchy snack',
          answers: [
            { text: 'Chips', points: 40 },
            { text: 'Pretzels', points: 20, aliases: ['pretzel'] },
          ],
        },
      ],
    })
    let n = 0
    const pack = readPackFile(text, () => `id${++n}`)
    expect(pack.title).toBe('Snacks')
    expect(pack.source).toBe(SurveySource.MANUAL)
    expect(pack.bonusQuestions).toEqual([])
    const [question] = pack.questions
    expect(question.surveyed).toBe(100)
    expect(question.answers[0]).toEqual({
      id: expect.any(String),
      text: 'Chips',
      points: 40,
      aliases: [],
    })
    // Every id is set and different.
    const ids = [pack.id, question.id, ...question.answers.map((a) => a.id)]
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives every imported question and answer a new id, so repeats in a file cannot clash', () => {
    const answer = (text: string) => ({ id: 'a', text, points: 10 })
    const question = (text: string) => ({
      id: 'q',
      text,
      answers: [answer('One'), answer('Two'), answer('Three'), answer('Four')],
    })
    let n = 0
    const pack = readPackFile(
      JSON.stringify({
        title: 'T',
        questions: [question('Q1'), question('Q2')],
      }),
      () => `id${++n}`,
    )
    const ids = pack.questions.flatMap((q) => [
      q.id,
      ...q.answers.map((a) => a.id),
    ])
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('treats a number too big to store as no points yet', () => {
    const text =
      '{"title":"T","questions":[{"text":"Q","answers":[{"text":"A","points":1e400}]}]}'
    expect(readPackFile(text).questions[0].answers[0].points).toBe(0)
  })

  it('refuses a file over 1 MB', () => {
    expect(() => readPackFile(' '.repeat(MAX_PACK_FILE_BYTES + 1))).toThrow(
      'That file is too big to be a question set (over 1 MB).',
    )
  })

  it.each([
    ['not JSON', '{oops'],
    ['not a set', '[1, 2]'],
    ['no title', JSON.stringify({ questions: [] })],
    [
      'a question without answers',
      JSON.stringify({ title: 'T', questions: [{ text: 'Q' }] }),
    ],
    [
      'an answer without points',
      JSON.stringify({
        title: 'T',
        questions: [{ text: 'Q', answers: [{ text: 'A' }] }],
      }),
    ],
  ])('refuses a file that is %s', (_label, text) => {
    expect(() => readPackFile(text)).toThrow(PackFileError)
  })

  it('reads a stored set as it is, ids included', () => {
    expect(readPack(JSON.parse(JSON.stringify(generalPack)))).toEqual(
      generalPack,
    )
    expect(readPack({ title: 7 })).toBeNull()
  })

  it('keeps a stored set whose points were lost (saved as null), flagged as 0', () => {
    const stored = JSON.parse(JSON.stringify(generalPack))
    stored.questions[0].answers[0].points = null
    expect(readPack(stored)!.questions[0].answers[0].points).toBe(0)
  })

  it('names the file after the set', () => {
    expect(packFileName({ ...generalPack, title: "Mom's Party: 2026!" })).toBe(
      'moms-party-2026.survey.json',
    )
    expect(packFileName({ ...generalPack, title: '!!!' })).toBe(
      'question-set.survey.json',
    )
  })
})
