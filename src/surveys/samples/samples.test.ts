import { BONUS_QUESTIONS } from '../../engine/types'
import { MAX_ANSWERS, MIN_ANSWERS } from '../types'
import { describe, expect, it } from 'vitest'
import { SAMPLE_PACKS } from './index'

describe('sample survey packs', () => {
  it('includes a general pack and a holiday pack', () => {
    expect(SAMPLE_PACKS.map((p) => p.id)).toEqual([
      'sample-general',
      'sample-holiday',
    ])
  })

  it('has pack and question ids that are unique across all packs', () => {
    const ids = SAMPLE_PACKS.flatMap((p) => [
      p.id,
      ...p.questions.map((q) => q.id),
      ...(p.bonusQuestions ?? []).map((q) => q.id),
    ])
    expect(new Set(ids).size).toBe(ids.length)
  })

  for (const pack of SAMPLE_PACKS) {
    describe(pack.title, () => {
      it('has at least six questions', () => {
        expect(pack.questions.length).toBeGreaterThanOrEqual(6)
      })

      it('never asks the same question twice', () => {
        const texts = [...pack.questions, ...(pack.bonusQuestions ?? [])].map(
          (q) => q.text.toLowerCase(),
        )
        expect(new Set(texts).size).toBe(texts.length)
      })

      it('has its own five bonus questions', () => {
        expect(pack.bonusQuestions).toHaveLength(BONUS_QUESTIONS)
      })

      for (const question of [
        ...pack.questions,
        ...(pack.bonusQuestions ?? []),
      ]) {
        it(`"${question.text}" is a valid board`, () => {
          const { answers } = question
          expect(answers.length).toBeGreaterThanOrEqual(MIN_ANSWERS)
          expect(answers.length).toBeLessThanOrEqual(MAX_ANSWERS)
          expect(new Set(answers.map((a) => a.id)).size).toBe(answers.length)
          for (const a of answers) {
            expect(a.text.trim()).not.toBe('')
            expect(Number.isInteger(a.points)).toBe(true)
            expect(a.points).toBeGreaterThanOrEqual(2)
          }
          const total = answers.reduce((sum, a) => sum + a.points, 0)
          expect(total).toBeLessThanOrEqual(question.surveyed)
        })
      }
    })
  }
})
