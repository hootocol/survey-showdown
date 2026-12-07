import { describe, expect, it } from 'vitest'
import { toBoardView } from './boardView'
import {
  faceoffWon,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
} from './testFixtures'
import { Team } from './types'

describe('board view', () => {
  it('never contains the text of unrevealed answers', () => {
    const view = toBoardView(
      run([startGame(), startRound(), reveal('q1-blanket')]),
    )
    const json = JSON.stringify(view)
    expect(json).toContain('Blanket')
    for (const hidden of ['Sandwiches', 'Drinks', 'Chips'])
      expect(json).not.toContain(hidden)
  })

  it('shows tiles in rank order with revealed answers filled in', () => {
    const view = toBoardView(
      run([startGame(), startRound(), reveal('q1-blanket')]),
    )
    expect(view.tiles).toEqual([
      { rank: 1, revealed: false },
      {
        rank: 2,
        revealed: true,
        text: 'Blanket',
        points: 25,
        forShowOnly: false,
      },
      { rank: 3, revealed: false },
      { rank: 4, revealed: false },
    ])
  })

  it('marks answers revealed after the round as for show only', () => {
    const view = toBoardView(
      run([
        startGame(),
        startRound(),
        reveal('q1-sandwiches'),
        faceoffWon(Team.A),
        play,
        strike(),
        strike(),
        strike(),
        strike(),
        reveal('q1-chips'),
      ]),
    )
    expect(view.tiles[3]).toEqual({
      rank: 4,
      revealed: true,
      text: 'Chips',
      points: 10,
      forShowOnly: true,
    })
    expect(view.scores).toEqual({ A: 40, B: 0 })
    expect(view.strikes).toBe(3)
  })

  it('has no tiles before the first round', () => {
    const view = toBoardView(run([startGame()]))
    expect(view.tiles).toEqual([])
    expect(view.questionText).toBeNull()
  })
})
