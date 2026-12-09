import { describe, expect, it } from 'vitest'
import { bankAwardText } from './bankAward'

describe('the bank going to the family that won it', () => {
  it('shows the sum when the round counts extra', () => {
    expect(bankAwardText({ bank: 65, multiplier: 2, points: 130 })).toBe(
      '65 × 2 = 130',
    )
  })

  it('shows just the points on a single round', () => {
    expect(bankAwardText({ bank: 65, multiplier: 1, points: 65 })).toBe('+65')
  })
})
