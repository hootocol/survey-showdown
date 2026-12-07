// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { toBoardView } from '../../engine/boardView'
import {
  faceoffWon,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
} from '../../engine/testFixtures'
import { DEFAULT_CONFIG, Team } from '../../engine/types'
import { Theme } from '../../settings/theme'
import { BoardScreen } from './BoardScreen'

const config = {
  ...DEFAULT_CONFIG,
  teamNames: { A: 'Smiths', B: 'Joneses' },
}

describe('board screen', () => {
  it('shows the title and waits for the host before a game is shared', () => {
    render(<BoardScreen snapshot={null} />)
    expect(screen.getByText('Survey Showdown')).toBeInTheDocument()
    expect(screen.getByText(/waiting for the host/i)).toBeInTheDocument()
  })

  it('shows hidden answers as numbers only and revealed answers in full', () => {
    const view = toBoardView(
      run([startGame(config), startRound(), reveal('q1-blanket')]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />)
    const tile = screen.getByLabelText('Answer 2: Blanket, 25 points')
    expect(tile).toHaveTextContent('Blanket')
    expect(tile).toHaveTextContent('25')
    expect(screen.queryByText('Sandwiches')).toBeNull()
    expect(screen.getByLabelText('Answer 1 hidden')).toBeInTheDocument()
  })

  it('shows family names, scores, the bank and strikes', () => {
    const view = toBoardView(
      run([
        startGame(config),
        startRound(),
        reveal('q1-sandwiches'),
        faceoffWon(Team.A),
        play,
        strike(),
        strike(),
      ]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.HOLIDAY }} />)
    expect(screen.getByText('Smiths')).toBeInTheDocument()
    expect(screen.getByText('Joneses')).toBeInTheDocument()
    expect(screen.getByLabelText('Round bank')).toHaveTextContent('40')
    expect(screen.getByLabelText('2 strikes')).toBeInTheDocument()
  })

  it('stops highlighting the playing family once the round is won', () => {
    const playing = [
      startGame(config),
      startRound(),
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
    ]
    const familyPanel = () =>
      screen.getByText('Smiths').closest('.family') as HTMLElement
    const during = render(
      <BoardScreen
        snapshot={{ view: toBoardView(run(playing)), theme: Theme.CLASSIC }}
      />,
    )
    expect(familyPanel()).toHaveClass('family--playing')
    during.unmount()

    const awarded = run([...playing, strike(), strike(), strike(), strike()])
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(awarded), theme: Theme.CLASSIC }}
      />,
    )
    expect(familyPanel()).not.toHaveClass('family--playing')
  })

  it('names the doubled round', () => {
    const doubled = { ...config, multipliers: [2] }
    const view = toBoardView(run([startGame(doubled), startRound()]))
    render(<BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />)
    expect(screen.getByText('Double points')).toBeInTheDocument()
  })
})
