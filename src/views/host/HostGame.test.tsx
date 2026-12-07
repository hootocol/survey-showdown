// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { gameWonByA, run } from '../../engine/testFixtures'
import { HostGame } from './HostGame'

describe('host game screen', () => {
  it("can't start the bonus round when the pack has no questions left for it", () => {
    render(
      <HostGame
        state={run(gameWonByA())}
        upcoming={null}
        bonusQuestions={null}
        dispatch={() => true}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Play the bonus round' }),
    ).toBeDisabled()
    expect(screen.getByText(/five questions left/i)).toBeInTheDocument()
  })
})
