import { describe, expect, it } from 'vitest'
import { buildQuestion } from './samples/build'
import type { SurveyPack, SurveyQuestion } from './types'
import { SurveySource } from './types'
import {
  packNotes,
  packProblems,
  playablePack,
  questionProblems,
} from './validation'

const good = (id = 'q1'): SurveyQuestion =>
  buildQuestion(id, 'Name a fruit', [
    ['Apple', 40],
    ['Banana', 30],
    ['Grape', 10],
    ['Pear', 5],
  ])

const withAnswers = (
  q: SurveyQuestion,
  change: (answers: SurveyQuestion['answers']) => SurveyQuestion['answers'],
) => ({ ...q, answers: change(q.answers) })

const pack = (questions: SurveyQuestion[], bonus?: SurveyQuestion[]) =>
  ({
    id: 'p',
    title: 'Fruit',
    createdAt: '2026-12-07T00:00:00Z',
    source: SurveySource.MANUAL,
    questions,
    bonusQuestions: bonus,
  }) satisfies SurveyPack

describe('question problems', () => {
  it('finds none in a valid question', () => {
    expect(questionProblems(good())).toEqual([])
  })

  it('needs question text', () => {
    expect(questionProblems({ ...good(), text: '  ' })).toContain(
      'Write the question.',
    )
  })

  it('needs 4 to 10 answers', () => {
    const three = withAnswers(good(), (a) => a.slice(0, 3))
    expect(questionProblems(three)).toContain(
      'Give it 4 to 10 answers (it has 3).',
    )
    const eleven = withAnswers(good(), (a) =>
      Array.from({ length: 11 }, (_, i) => ({
        ...a[0],
        id: `a${i}`,
        text: `A${i}`,
        points: 2,
      })),
    )
    expect(questionProblems(eleven)).toContain(
      'Give it 4 to 10 answers (it has 11).',
    )
  })

  it('needs words for every answer', () => {
    const blank = withAnswers(good(), (a) => [
      { ...a[0], text: '' },
      ...a.slice(1),
    ])
    expect(questionProblems(blank)).toContain('Answer 1 needs words.')
  })

  it('needs whole-number points of at least 2', () => {
    const low = withAnswers(good(), (a) => [
      a[0],
      { ...a[1], points: 1 },
      ...a.slice(2),
    ])
    expect(questionProblems(low)).toContain(
      'Answer 2 needs whole-number points of at least 2.',
    )
    const half = withAnswers(good(), (a) => [
      a[0],
      { ...a[1], points: 2.5 },
      ...a.slice(2),
    ])
    expect(questionProblems(half)).toHaveLength(1)
  })

  it('keeps the points within the people surveyed', () => {
    const over = withAnswers(good(), (a) => [
      { ...a[0], points: 80 },
      ...a.slice(1),
    ])
    expect(questionProblems(over)).toContain(
      'The points add up to 125, more than the 100 people surveyed.',
    )
  })

  it('says once that an answer is listed more than twice', () => {
    const thrice = withAnswers(good(), (a) => [
      a[0],
      { ...a[1], text: 'Apple' },
      { ...a[2], text: 'APPLE' },
      a[3],
    ])
    expect(
      questionProblems(thrice).filter((p) => p.includes('listed twice')),
    ).toHaveLength(1)
  })

  it('needs each answer to be different', () => {
    const twice = withAnswers(good(), (a) => [
      a[0],
      { ...a[1], text: ' apple ' },
      ...a.slice(2),
    ])
    expect(questionProblems(twice)).toContain('"apple" is listed twice.')
  })
})

describe('pack problems', () => {
  it('needs at least two playable questions to be played', () => {
    expect(packProblems(pack([good()]))).toEqual([
      'Add at least 2 complete questions to play it (it has 1).',
    ])
    expect(packProblems(pack([good('q1'), good('q2')]))).toEqual([])
  })

  it("notes what doesn't stop play: a missing title, too few bonus questions", () => {
    const ready = pack([good('q1'), good('q2')], [good('b1')])
    expect(packProblems({ ...ready, title: ' ' })).toEqual([])
    expect(packNotes({ ...ready, title: ' ' })).toEqual([
      'Give the set a title.',
      'Bonus questions are only used when there are at least 5 complete ones (it has 1).',
    ])
  })
})

describe('bonus questions with spread-out answers (D54)', () => {
  it('notes the ones that would play, so the host can make them easier', () => {
    const spread = buildQuestion('s', 'Name a fruit', [
      ['Apple', 30],
      ['Banana', 25],
      ['Grape', 15],
      ['Pear', 10],
      ['Plum', 5],
      ['Kiwi', 5],
    ])
    const five = ['b1', 'b2', 'b3', 'b4'].map((id) => good(id))
    expect(packNotes(pack([good('q1')], [...five, spread]))).toEqual([
      '1 bonus question has its answers spread out (more than 5, or a top answer under 40): the bonus goal may be out of reach.',
    ])
    expect(packNotes(pack([good('q1')], [...five, good('b5')]))).toEqual([])
    expect(
      packNotes(
        pack([good('q1')], [...five.slice(1), spread, { ...spread, id: 's2' }]),
      ),
    ).toEqual([
      '2 bonus questions have their answers spread out (more than 5, or a top answer under 40): the bonus goal may be out of reach.',
    ])
  })
})

describe('playable pack', () => {
  it('keeps only complete questions, in order', () => {
    const broken = { ...good('q2'), text: '' }
    const playable = playablePack(
      pack([good('q1'), broken, good('q3')], [broken]),
    )
    expect(playable.questions.map((q) => q.id)).toEqual(['q1', 'q3'])
    expect(playable.bonusQuestions).toEqual([])
  })
})
