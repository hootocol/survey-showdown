import { describe, expect, it } from 'vitest'
import {
  buzz,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../../engine/testFixtures'
import { Team } from '../../engine/types'
import { micMoment } from './mic'

describe('where the game is, for the mic', () => {
  it("doesn't move on when the host says who answered first: it may come mid-answer (D35)", () => {
    const opening = [startGame(), startRound(), showQuestion]
    expect(micMoment(run([...opening, buzz(Team.A)]))).toBe(
      micMoment(run(opening)),
    )
  })

  it("doesn't move on for the next family's pick after both miss (D48)", () => {
    const bothMissed = [
      startGame(),
      startRound(),
      showQuestion,
      strike(),
      strike(),
    ]
    expect(micMoment(run([...bothMissed, buzz(Team.B)]))).toBe(
      micMoment(run(bothMissed)),
    )
  })

  it('moves on for an answer or a miss', () => {
    const opening = [startGame(), startRound(), showQuestion, buzz(Team.A)]
    expect(micMoment(run([...opening, strike()]))).not.toBe(
      micMoment(run(opening)),
    )
    expect(micMoment(run([...opening, reveal('q1-chips')]))).not.toBe(
      micMoment(run(opening)),
    )
  })
})
