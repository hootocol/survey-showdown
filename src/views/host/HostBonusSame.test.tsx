// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { applyEvent, canApply } from '../../engine/engine'
import {
  bonusAnswer,
  bonusP1Answering,
  bonusP1Answers,
  bonusRevealAll,
  nextPlayer,
  run,
  startClock,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { quickUser } from '../../test/user'
import { HostBonus } from './HostBonus'

beforeEach(() => localStorage.clear())

/** Player 2's turn, after player 1 answered question 1 with `p1`. */
function Played({ p1 }: { p1: GameEvent }) {
  const [state, setState] = useState(() =>
    run([
      ...bonusP1Answering(),
      ...bonusP1Answers().map((event, i) => (i === 0 ? p1 : event)),
      ...bonusRevealAll(),
      nextPlayer,
      startClock(Date.now()),
    ]),
  )
  return (
    <HostBonus
      state={state}
      dispatch={(event) => {
        if (!canApply(state, event)) return false
        setState(applyEvent(state, event))
        return true
      }}
    />
  )
}

describe("the host calling player 1's off-survey answer again (D53)", () => {
  it("offers player 1's words as a try-again, and the try-again follows", async () => {
    const user = quickUser()
    render(<Played p1={bonusAnswer(null, 'Frisbee')} />)
    await user.click(
      screen.getByRole('button', {
        name: 'Same as player 1: “Frisbee”',
      }),
    )
    expect(screen.getByRole('alert')).toHaveTextContent(/try again/i)
  })

  it("isn't offered when player 1's answer was on the survey, or had no words", () => {
    const { unmount } = render(<Played p1={bonusAnswer('b1-sandwiches')} />)
    expect(screen.queryByRole('button', { name: /^Same as/ })).toBeNull()
    unmount()
    render(<Played p1={bonusAnswer(null)} />)
    expect(screen.queryByRole('button', { name: /^Same as/ })).toBeNull()
  })
})
