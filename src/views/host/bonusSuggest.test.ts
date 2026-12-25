import { describe, expect, it } from 'vitest'
import { HeardKind } from '../../ai/heard'
import {
  bonusAnswer,
  bonusP1Answering,
  bonusP1Answers,
  bonusRevealAll,
  nextPlayer,
  run,
  startClock,
} from '../../engine/testFixtures'
import { suggestBonus } from './bonusSuggest'

// Player 1 said "Frisbee" to question 1: not on the survey.
const p1Said = bonusP1Answers().map((event, i) =>
  i === 0 ? bonusAnswer(null, 'Frisbee') : event,
)
const p2 = run([
  ...bonusP1Answering(),
  ...p1Said,
  ...bonusRevealAll(),
  nextPlayer,
  startClock(2_000_000),
]).bonus!

describe("the host's prompt for what the mic heard in the bonus round (D53)", () => {
  it("says when player 2's off-survey answer is player 1's again", () => {
    const heard = { kind: HeardKind.NONE, summary: 'Frisbees' } as const
    expect(suggestBonus(heard, p2, 'Ann').text).toBe(
      '“Frisbees”, not on the survey: the same as Ann, so they try again.',
    )
  })

  it("says when the mic matched player 1's words to a survey answer", () => {
    const answer = p2.questions[0].answers.find((a) => a.id === 'b1-blanket')!
    const heard = {
      kind: HeardKind.ANSWER,
      answer,
      summary: 'a frisbee',
    } as const
    expect(suggestBonus(heard, p2, 'Ann').text).toBe(
      '“a frisbee”, counted as Blanket: the same as Ann, so they try again.',
    )
  })

  it('says nothing of a repeat for other words', () => {
    const heard = { kind: HeardKind.NONE, summary: 'Kites' } as const
    expect(suggestBonus(heard, p2, 'Ann').text).toBe(
      '“Kites”, not on the survey.',
    )
  })
})
