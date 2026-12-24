import { describe, expect, it } from 'vitest'
import { toBoardView } from '../../engine/boardView'
import {
  run,
  startGame,
  startRound,
  showQuestion,
} from '../../engine/testFixtures'
import { roundTitle } from './roundTitle'

const round1 = toBoardView(run([startGame(), startRound(), showQuestion]))

describe("a round's title card", () => {
  it('names the round, and its points when they count extra', () => {
    expect(roundTitle(round1)).toEqual({ title: 'Round 1', detail: null })
    expect(roundTitle({ ...round1, roundNumber: 3, multiplier: 2 })).toEqual({
      title: 'Round 3',
      detail: 'Double points',
    })
    expect(roundTitle({ ...round1, roundNumber: 4, multiplier: 3 })).toEqual({
      title: 'Round 4',
      detail: 'Triple points',
    })
    expect(roundTitle({ ...round1, multiplier: 5 })).toEqual({
      title: 'Round 1',
      detail: '×5 points',
    })
  })

  it('calls sudden death by name', () => {
    expect(
      roundTitle({
        ...round1,
        roundNumber: 5,
        multiplier: 3,
        isSuddenDeath: true,
      }),
    ).toEqual({ title: 'Sudden death', detail: 'Top answer only' })
  })

  it('has no card outside a round', () => {
    expect(roundTitle(toBoardView(run([startGame()])))).toBeNull()
  })
})
