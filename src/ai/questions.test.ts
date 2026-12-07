import { describe, expect, it } from 'vitest'
import { questionProblems } from '../surveys/validation'
import { SurveySource } from '../surveys/types'
import type { GeneratedQuestion } from './questions'
import { isNearDuplicate, toQuestions } from './questions'

let n = 0
const makeId = () => `id${++n}`

const answer = (text: string, points: number, aliases: string[] = []) => ({
  text,
  points,
  aliases,
})
const good = (text = 'Name a fruit'): GeneratedQuestion => ({
  text,
  answers: [
    answer('Apple', 30, ['apples']),
    answer('Banana', 25),
    answer('Orange', 20),
    answer('Grape', 10),
  ],
})
const one = (q: GeneratedQuestion) => toQuestions([q], [], makeId)[0]

describe("turning Claude's questions into survey questions", () => {
  it('gives each question and answer an id, marked as from the AI', () => {
    const q = one(good())
    expect(q.source).toBe(SurveySource.AI)
    expect(q.surveyed).toBe(100)
    const ids = [q.id, ...q.answers.map((a) => a.id)]
    expect(new Set(ids).size).toBe(5)
    expect(questionProblems(q)).toEqual([])
  })

  it('puts the most popular answer first', () => {
    const q = one({
      ...good(),
      answers: [
        answer('C', 10),
        answer('A', 40),
        answer('D', 5),
        answer('B', 20),
      ],
    })
    expect(q.answers.map((a) => a.text)).toEqual(['A', 'B', 'C', 'D'])
  })

  it('makes points whole numbers of at least 2, within the 100 surveyed', () => {
    const q = one({
      ...good(),
      answers: [
        answer('A', 60.6),
        answer('B', 40),
        answer('C', 30),
        answer('D', 0.4),
      ],
    })
    const points = q.answers.map((a) => a.points)
    for (const p of points) {
      expect(Number.isInteger(p)).toBe(true)
      expect(p).toBeGreaterThanOrEqual(2)
    }
    expect(points.reduce((a, b) => a + b)).toBeLessThanOrEqual(100)
    expect(points).toEqual([...points].sort((a, b) => b - a))
  })

  it.each([
    [[33, 33, 30, 1, 1, 1, 1, 1, 1, 1]],
    [[5000, 4990, 8, 8, 8, 8, 8, 8, 8, 8]],
  ])('keeps the order and the limits when scaling %j down', (raw) => {
    const q = one({
      text: 'Q',
      answers: raw.map((points, i) => answer(`A${i}`, points)),
    })
    const points = q.answers.map((a) => a.points)
    expect(points).toEqual([...points].sort((a, b) => b - a))
    expect(points.reduce((a, b) => a + b)).toBeLessThanOrEqual(100)
    expect(Math.min(...points)).toBeGreaterThanOrEqual(2)
    expect(q.answers[0].text).toBe('A0')
  })

  it('tidies the words: trims, drops blank and repeated answers and wordings', () => {
    const q = one({
      text: '  Name a fruit ',
      answers: [
        answer(' Apple ', 30, [' apples', 'Apple', '', 'apples']),
        answer('apple', 12),
        answer('  ', 9),
        answer('Banana', 25),
        answer('Orange', 20),
        answer('Grape', 10),
      ],
    })
    expect(q.text).toBe('Name a fruit')
    expect(q.answers.map((a) => a.text)).toEqual([
      'Apple',
      'Banana',
      'Orange',
      'Grape',
    ])
    expect(q.answers[0].aliases).toEqual(['apples'])
  })

  it('keeps at most 10 answers, the most popular', () => {
    const many = Array.from({ length: 12 }, (_, i) => answer(`A${i}`, 12 - i))
    const q = one({ text: 'Q', answers: many })
    expect(q.answers).toHaveLength(10)
    expect(q.answers.at(-1)!.text).toBe('A9')
  })

  it('leaves out a question that still is not playable', () => {
    const short = { text: 'Q', answers: [answer('A', 50), answer('B', 20)] }
    const blank = { ...good(), text: ' ' }
    expect(toQuestions([short, blank, good()], [], makeId)).toHaveLength(1)
  })

  it('leaves out repeats of questions already in the set, or in the same batch', () => {
    const got = toQuestions(
      [
        good('Name a FRUIT!'),
        good('Name a vegetable'),
        good('name a vegetable'),
      ],
      ['Name a fruit'],
      makeId,
    )
    expect(got.map((q) => q.text)).toEqual(['Name a vegetable'])
  })
})

describe('near-duplicate questions', () => {
  it.each([
    ['Name a fruit', 'name a fruit.', true],
    [
      'Name something at the beach',
      'Name something you see at the beach',
      true,
    ],
    ['Name a fruit', 'Name a vegetable', false],
    ['Name a pet', 'Name a pet a kid might want', false],
  ])('"%s" vs "%s": %s', (a, b, same) => {
    expect(isNearDuplicate(a, b)).toBe(same)
  })
})
