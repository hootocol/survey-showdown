import { describe, expect, it } from 'vitest'
import { BONUS_QUESTIONS } from '../engine/types'
import { buildQuestion } from './samples/build'
import { easiestBonus, isBonusShaped } from './bonusFit'

/** A question with `count` answers, the top one worth `top` points. */
const shaped = (id: string, top: number, count = 5) =>
  buildQuestion(
    id,
    `Question ${id}`,
    Array.from({ length: count }, (_, i): [string, number] => [
      `Answer ${i + 1}`,
      i === 0 ? top : 3,
    ]),
  )

describe('bonus questions people mostly agree on (D54)', () => {
  it('have few answers and a big top one', () => {
    expect(isBonusShaped(shaped('a', 40))).toBe(true)
    expect(isBonusShaped(shaped('b', 39))).toBe(false)
    expect(isBonusShaped(shaped('c', 60, 6))).toBe(false)
  })

  it('picks five, those people agree on first, then the biggest top answers, in list order', () => {
    const questions = [
      shaped('q1', 99, 8), // spread out: last, whatever its top
      shaped('q2', 41),
      shaped('q3', 60),
      shaped('q4', 41), // ties with q2: the earlier one goes
      shaped('q5', 50),
      shaped('q6', 55),
      shaped('q7', 42),
    ]
    const picked = easiestBonus(questions)
    expect(picked).toHaveLength(BONUS_QUESTIONS)
    expect(picked.map((q) => q.id)).toEqual(['q2', 'q3', 'q5', 'q6', 'q7'])
  })

  it('still fills five from spread-out questions when it must', () => {
    const questions = [1, 2, 3, 4, 5].map((n) => shaped(`q${n}`, 30, 8))
    expect(easiestBonus(questions).map((q) => q.id)).toEqual([
      'q1',
      'q2',
      'q3',
      'q4',
      'q5',
    ])
  })
})
