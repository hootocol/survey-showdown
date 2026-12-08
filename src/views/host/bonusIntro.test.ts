import { describe, expect, it } from 'vitest'
import { BONUS_QUESTIONS } from '../../engine/types'
import { bonusIntro } from './bonusIntro'

const settings = { seconds: 20, target: 200 }

describe("the host's script before each bonus turn (D33)", () => {
  it('says "five questions", as many as the round has', () => {
    expect(BONUS_QUESTIONS).toBe(5)
  })

  it("is the user's own words for player 1, with the clock's seconds", () => {
    expect(bonusIntro({ ...settings, player: 0, firstPlayerPoints: 0 })).toBe(
      "I'm gonna ask you five questions. You've got 20 seconds. Try to give me the most popular answer. If you can't think of something, just say 'pass,' and if we've got time left, we'll come back to it. You ready? Let's put 20 seconds on the clock, please. The clock will start after the first question is displayed.",
    )
  })

  it("is the user's own words for player 2, with the points and seconds", () => {
    expect(
      bonusIntro({
        seconds: 25,
        target: 200,
        player: 1,
        firstPlayerPoints: 112,
      }),
    ).toBe(
      "Your partner did pretty good: 112 points. You need 88 to win. Now, I'm gonna ask you the same five questions. If you give me the same answer your partner gave, you're gonna hear a buzzer. When you hear that, I'm gonna say 'try again,' and you've got to give me another answer. You've got 25 seconds. Let's remind everybody of player 1's answers. Cover 'em up. 25 seconds on the clock, please. The clock will start after the first question is displayed.",
    )
  })

  it('praises the partner from half the goal up, and not below', () => {
    const p2 = (firstPlayerPoints: number) =>
      bonusIntro({ ...settings, player: 1, firstPlayerPoints })
    expect(p2(100)).toMatch(
      /^Your partner did pretty good: 100 points\. You need 100 to win\. Now,/,
    )
    expect(p2(99)).toMatch(
      /^Your partner had a tough round: 99 points\. You need 101 to win\. Now,/,
    )
  })

  it("doesn't ask for more when the partner already reached the goal", () => {
    expect(
      bonusIntro({ ...settings, player: 1, firstPlayerPoints: 200 }),
    ).toMatch(
      /^Your partner did pretty good: 200 points\. That's already enough to win\. Now,/,
    )
  })
})
