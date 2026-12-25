import { BONUS_QUESTIONS, DEFAULT_CONFIG } from '../../engine/types'
import {
  BONUS_MAX_ANSWERS,
  BONUS_MIN_TOP_POINTS,
  MAX_ANSWERS,
  MIN_ANSWERS,
} from '../types'
import { describe, expect, it } from 'vitest'
import { packProblems, questionProblems } from '../validation'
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
      it('passes every check the editor makes', () => {
        expect(packProblems(pack)).toEqual([])
        for (const q of [...pack.questions, ...(pack.bonusQuestions ?? [])]) {
          expect(questionProblems(q)).toEqual([])
        }
      })

      it('has bonus questions people mostly agree on, so the goal is reachable (D54)', () => {
        const bonus = pack.bonusQuestions ?? []
        expect(bonus).toHaveLength(BONUS_QUESTIONS)
        // Every top answer alone would reach the goal.
        const tops = bonus.map((q) =>
          Math.max(...q.answers.map((a) => a.points)),
        )
        expect(tops.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(
          DEFAULT_CONFIG.bonusTarget,
        )
        for (const q of bonus) {
          expect(q.answers.length, q.text).toBeLessThanOrEqual(
            BONUS_MAX_ANSWERS,
          )
          expect(
            Math.max(...q.answers.map((a) => a.points)),
            q.text,
          ).toBeGreaterThanOrEqual(BONUS_MIN_TOP_POINTS)
        }
      })

      it('has at least six questions', () => {
        expect(pack.questions.length).toBeGreaterThanOrEqual(6)
      })

      it('never asks the same question twice', () => {
        const texts = [...pack.questions, ...(pack.bonusQuestions ?? [])].map(
          (q) => q.text.toLowerCase(),
        )
        expect(new Set(texts).size).toBe(texts.length)
      })

      it('mixes board sizes, including big boards of 8 to 10 answers', () => {
        const sizes = pack.questions.map((q) => q.answers.length)
        expect(new Set(sizes).size).toBeGreaterThanOrEqual(4)
        expect(sizes.filter((n) => n >= 8).length).toBeGreaterThanOrEqual(3)
        expect(sizes).toContain(MAX_ANSWERS)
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
