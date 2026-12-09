import { describe, expect, it } from 'vitest'
import { generalPack } from '../../surveys/samples/generalPack'
import { blankPack } from '../../surveys/testPacks'
import { packFitProblem } from './packFit'

const EMPTY = { ...blankPack('2026-12-09T00:00:00Z'), title: 'Empty' }

describe('whether a question set can fill a game', () => {
  it('fits when its complete questions cover the rounds and a tie-break', () => {
    // General Fun has 8 complete questions: 7 rounds and a sudden death.
    expect(packFitProblem(generalPack, 7)).toBeNull()
  })

  it('needs a few complete questions before it can be played at all', () => {
    expect(packFitProblem(EMPTY, 1)).toBe(
      '"Empty" needs at least 2 complete questions. Finish it under Question sets.',
    )
  })

  it('keeps one question back for a sudden-death tie-break', () => {
    expect(packFitProblem(generalPack, 8)).toBe(
      'This question set has 8 complete questions, so use at most 7 rounds (one is kept for a sudden-death tie-break).',
    )
  })
})
