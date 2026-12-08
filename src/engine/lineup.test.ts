import { describe, expect, it } from 'vitest'
import { upNow } from './lineup'
import {
  faceoffWon,
  makeQuestion,
  pass,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
} from './testFixtures'
import type { GameEvent, GameState } from './types'
import { DEFAULT_CONFIG, Team } from './types'

const config = {
  ...DEFAULT_CONFIG,
  teamMembers: { A: ['Ann', 'Al', 'Amy'], B: ['Bo', 'Bea'] },
}
const at = (...events: GameEvent[]): GameState =>
  run([startGame(config), ...events])
const up = (state: GameState) => upNow(state.config, state.round)

/** A round family A wins by clearing the board straight after the face-off. */
const roundWonByA = (id: string): GameEvent[] => [
  startRound(makeQuestion(id)),
  reveal(`${id}-sandwiches`),
  faceoffWon(Team.A),
  play,
  reveal(`${id}-blanket`),
  reveal(`${id}-drinks`),
  reveal(`${id}-chips`),
]
/** Round `id`'s face-off (not round 1), won by family A on the top answer. */
const wonFaceoffIn = (id: string): GameEvent[] => [
  startRound(makeQuestion(id)),
  reveal(`${id}-sandwiches`),
  faceoffWon(Team.A),
]
/** Round 1's face-off, won by family A on the top answer. */
const wonFaceoff = [startRound(), reveal('q1-sandwiches'), faceoffWon(Team.A)]

describe("who's up (D34: the show's turn order)", () => {
  it("sends each family's next member in line to the face-off, round by round", () => {
    expect(up(at(startRound()))).toEqual({ A: 'Ann', B: 'Bo' })
    expect(
      up(at(...roundWonByA('q1'), startRound(makeQuestion('q2')))),
    ).toEqual({ A: 'Al', B: 'Bea' })
    // Each family wraps around its own line.
    expect(
      up(
        at(
          ...roundWonByA('q1'),
          ...roundWonByA('q2'),
          startRound(makeQuestion('q3')),
        ),
      ),
    ).toEqual({ A: 'Amy', B: 'Bo' })
  })

  it('has the family in control answer down the line, from the member after their face-off player', () => {
    expect(up(at(...wonFaceoff, play))).toEqual({ A: 'Al' })
    // Every answer, right or wrong, moves the turn on; the line wraps.
    expect(up(at(...wonFaceoff, play, strike()))).toEqual({ A: 'Amy' })
    expect(up(at(...wonFaceoff, play, strike(), reveal('q1-blanket')))).toEqual(
      { A: 'Ann' },
    )
  })

  it('starts a family that was passed the question after its own face-off player', () => {
    expect(up(at(...wonFaceoff, pass))).toEqual({ B: 'Bea' })
    expect(up(at(...wonFaceoff, pass, strike()))).toEqual({ B: 'Bo' })
  })

  it('has the captain give the steal answer, once the family has talked it over', () => {
    const steal = at(...wonFaceoff, play, strike(), strike(), strike())
    expect(up(steal)).toEqual({ B: 'Bo' })
    // Not the steal family's face-off player: in round 2 that was Bea.
    const round2 = [...roundWonByA('q1'), ...wonFaceoffIn('q2')]
    expect(up(at(...round2, play, strike(), strike(), strike()))).toEqual({
      B: 'Bo',
    })
  })

  it("counts from this round's face-off player, not the first in line", () => {
    const round2 = [...roundWonByA('q1'), ...wonFaceoffIn('q2')]
    // Al faced off for A in round 2, so Amy answers first.
    expect(up(at(...round2, play))).toEqual({ A: 'Amy' })
    // Bea faced off for B, so Bo answers first when A passes.
    expect(up(at(...round2, pass))).toEqual({ B: 'Bo' })
  })

  it('sends the next pair up when both face-off players miss', () => {
    const bothMissed = [startRound(), strike(), strike()]
    expect(up(at(...bothMissed))).toEqual({ A: 'Al', B: 'Bea' })
    // One miss is still the same pair: the other player gets a try.
    expect(up(at(startRound(), strike()))).toEqual({ A: 'Ann', B: 'Bo' })
    // The family that wins counts on from the pair that faced off.
    expect(
      up(at(...bothMissed, reveal('q1-sandwiches'), faceoffWon(Team.A), play)),
    ).toEqual({ A: 'Amy' })
  })

  it('has nobody up while play or pass is chosen, or once the bank is won', () => {
    expect(up(at(...wonFaceoff))).toEqual({})
    expect(up(at(...roundWonByA('q1')))).toEqual({})
    expect(up(at())).toEqual({})
  })

  it('never prompts for a family with no names', () => {
    const state = run([
      startGame({ ...DEFAULT_CONFIG, teamMembers: { A: ['Ann'], B: [] } }),
      startRound(),
    ])
    expect(up(state)).toStrictEqual({ A: 'Ann' })
  })
})
