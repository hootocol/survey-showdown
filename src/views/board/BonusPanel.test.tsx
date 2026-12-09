// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { toBoardView } from '../../engine/boardView'
import {
  bonusP1Answering,
  bonusP1Answers,
  bonusP2Answering,
  bonusP2Answers,
  bonusReveal,
  bonusRevealAll,
  bonusShowTop,
  endTurn,
  run,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { Theme } from '../../settings/theme'
import { BoardScreen } from './BoardScreen'

function showBoard(events: GameEvent[], clockSeconds: number | null = null) {
  const view = toBoardView(run(events))
  render(
    <BoardScreen
      snapshot={{ view, theme: Theme.CLASSIC }}
      clockSeconds={clockSeconds}
    />,
  )
}

const cell = (player: number, question: number) =>
  screen.getByLabelText(new RegExp(`^Player ${player}, answer ${question}`))

describe('bonus round board', () => {
  it('shows the clock, the empty answer slots, the total and the goal', () => {
    showBoard(bonusP1Answering(), 17)
    expect(screen.getByLabelText('Seconds left')).toHaveTextContent('17')
    expect(cell(1, 1)).toHaveAccessibleName('Player 1, answer 1 hidden')
    expect(screen.getByLabelText('Total')).toHaveTextContent('0')
    expect(screen.getByText(/goal 200/i)).toBeInTheDocument()
    // The main round's board is gone.
    expect(screen.queryByLabelText('Round bank')).toBeNull()
  })

  it('names the player answering, when the family picked two by name (D34)', () => {
    const events = bonusP1Answering()
    const view = toBoardView(run(events))
    const named = { ...view, bonus: { ...view.bonus!, playerName: 'Amy' } }
    render(<BoardScreen snapshot={{ view: named, theme: Theme.CLASSIC }} />)
    expect(screen.getByText('Amy')).toBeInTheDocument()
    expect(screen.queryByText('Player 1')).toBeNull()
    cleanup()
    showBoard(events)
    expect(screen.getByText('Player 1')).toBeInTheDocument()
  })

  it('shows the player the question to answer', () => {
    showBoard(bonusP1Answering(), 17)
    expect(
      screen.getByRole('heading', { name: 'Picnic question 1' }),
    ).toBeInTheDocument()
    cleanup()
    showBoard([...bonusP1Answering(), endTurn])
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('shows the words as given, then the points as the host reveals them', () => {
    const answered = [...bonusP1Answering(), ...bonusP1Answers()]
    showBoard([...answered, bonusReveal])
    expect(cell(1, 1)).toHaveAccessibleName(
      'Player 1, answer 1: Sandwiches, 40 points',
    )
    expect(cell(1, 2)).toHaveAccessibleName('Player 1, answer 2: Blanket')
    expect(screen.getByLabelText('Total')).toHaveTextContent('40')
  })

  it("hides player 1's answers while player 2 plays", () => {
    showBoard(bonusP2Answering(), 25)
    expect(cell(1, 1)).toHaveAccessibleName('Player 1, answer 1 hidden')
    expect(screen.queryByText('Sandwiches')).toBeNull()
    expect(screen.getByLabelText('Total')).toHaveTextContent('90')
    expect(screen.getByText('Player 2')).toBeInTheDocument()
  })

  it('celebrates reaching the goal', () => {
    showBoard([...bonusP2Answering(), ...bonusP2Answers(), ...bonusRevealAll()])
    const total = screen.getByLabelText('Total')
    expect(total).toHaveTextContent('220')
    expect(
      within(total.closest('.bonus-board')!).getByText('Goal reached!'),
    ).toBeInTheDocument()
  })

  it("shows each question's top answer beside the players' answers", () => {
    const done = [
      ...bonusP2Answering(),
      ...bonusP2Answers(),
      ...bonusRevealAll(),
    ]
    showBoard(done)
    expect(screen.queryByLabelText(/^Top answer/)).toBeNull()
    cleanup()
    showBoard([...done, bonusShowTop])
    expect(
      screen.getByLabelText('Top answer 1: Sandwiches, 40 points'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Top answer 2 hidden')).toBeInTheDocument()
    // The players' answers and total stay up.
    expect(cell(2, 1)).toHaveAccessibleName(
      'Player 2, answer 1: Blanket, 25 points',
    )
    expect(screen.getByLabelText('Total')).toHaveTextContent('220')
  })

  it('says how far short a missed goal was', () => {
    showBoard([...bonusP2Answering(), endTurn, ...bonusRevealAll()])
    expect(screen.getByText('110 short')).toBeInTheDocument()
  })
})
