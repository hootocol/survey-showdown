import { describe, expect, it } from 'vitest'
import { upNow } from './lineup'
import {
  buzz,
  faceoffWon,
  makeQuestion,
  pass,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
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
  showQuestion,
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
  showQuestion,
  reveal(`${id}-sandwiches`),
  faceoffWon(Team.A),
]
/** Round 1's face-off, won by family A on the top answer. */
const wonFaceoff = [
  startRound(),
  showQuestion,
  reveal('q1-sandwiches'),
  faceoffWon(Team.A),
]

describe("who's up (D34: the show's turn order)", () => {
  it("sends each family's next member in line to the face-off, round by round", () => {
    expect(up(at(startRound(), showQuestion))).toEqual({ A: 'Ann', B: 'Bo' })
    expect(
      up(
        at(...roundWonByA('q1'), startRound(makeQuestion('q2')), showQuestion),
      ),
    ).toEqual({ A: 'Al', B: 'Bea' })
    // Each family wraps around its own line.
    expect(
      up(
        at(
          ...roundWonByA('q1'),
          ...roundWonByA('q2'),
          startRound(makeQuestion('q3')),
          showQuestion,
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

  it('sends one player at a time when both face-off players miss (D48)', () => {
    // Ann buzzed in first and missed; Bo missed.
    const bothMissed = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
    ]
    expect(up(at(...bothMissed))).toEqual({ A: 'Al' })
    expect(up(at(...bothMissed, strike()))).toEqual({ B: 'Bea' })
    // One miss is still the opening pair: the other player gets a try.
    expect(up(at(startRound(), showQuestion, buzz(Team.A), strike()))).toEqual({
      A: 'Ann',
      B: 'Bo',
    })
  })

  it('wraps a short family back to its first player in the face-off', () => {
    // Ann, Bo, Al, Bea and Amy all miss: B has only two, so Bo is up again.
    const longFaceoff = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
    ]
    expect(up(at(...longFaceoff, strike(), strike(), strike()))).toEqual({
      B: 'Bo',
    })
  })

  it('starts the round after the last of its own players who tried', () => {
    // Ann, Bo, Al miss; Bea gets one up; Amy misses: B wins.
    const won = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
      strike(),
      reveal('q1-chips'),
      strike(),
    ]
    expect(up(at(...won, play))).toEqual({ B: 'Bo' })
    // Passed to A, whose last try was Amy's: back round to Ann.
    expect(up(at(...won, pass))).toEqual({ A: 'Ann' })
  })

  it("starts the next round's face-off after the last of each family's players sent up, not the same ones again", () => {
    // Round 1: Ann and Bo miss, Al gets one up, Bea misses: A wins it.
    const round1 = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
      reveal('q1-chips'),
      strike(),
      play,
      strike(),
      strike(),
      strike(),
      strike(),
    ]
    // Round 2: Al and Bea already went, so Amy and Bo (B wraps round).
    expect(up(at(...round1, startRound(makeQuestion('q2'))))).toEqual({
      A: 'Amy',
      B: 'Bo',
    })
    // A round 1 whose face-off ended with the opening pair: the next in line.
    expect(
      up(at(...roundWonByA('q1'), startRound(makeQuestion('q2')))),
    ).toEqual({ A: 'Al', B: 'Bea' })
  })

  it('counts a try that beats the first answer just once', () => {
    // Ann and Bo miss; Al gets one up; Bea beats it: B wins. Passed to A,
    // whose last was Al: Amy.
    const beaten = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
      reveal('q1-chips'),
      reveal('q1-blanket'),
    ]
    expect(up(at(...beaten, pass))).toEqual({ A: 'Amy' })
  })

  it("doesn't count a challenger the host ended the face-off before", () => {
    // Al gets one up, and the host gives it to A before Bea tries.
    const ended = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
      reveal('q1-chips'),
      faceoffWon(Team.A),
    ]
    expect(up(at(...ended, pass))).toEqual({ B: 'Bea' })
  })

  it('leaves the opening pair as it was when the host ends it early', () => {
    // Ann's answer is up, and the host gives it to A before Bo answers.
    const ended = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      reveal('q1-chips'),
      faceoffWon(Team.A),
    ]
    expect(up(at(...ended, pass))).toEqual({ B: 'Bea' })
  })

  it("doesn't count a player who was never sent up", () => {
    // The opening pair: Ann's answer, then Bo's lower one. Passed to B: Bea.
    const opening = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      reveal('q1-blanket'),
      reveal('q1-chips'),
    ]
    expect(up(at(...opening, pass))).toEqual({ B: 'Bea' })
    // One at a time, Al names the top answer: Bea never stepped up.
    const top = [
      startRound(),
      showQuestion,
      buzz(Team.A),
      strike(),
      strike(),
      reveal('q1-sandwiches'),
    ]
    expect(up(at(...top, pass))).toEqual({ B: 'Bea' })
  })

  it('names both families for the host to pick from when nobody said who answered first', () => {
    const bothMissed = [startRound(), showQuestion, strike(), strike()]
    expect(up(at(...bothMissed))).toEqual({ A: 'Al', B: 'Bea' })
    expect(up(at(...bothMissed, buzz(Team.B)))).toEqual({ B: 'Bea' })
    expect(
      up(at(...bothMissed, buzz(Team.B), reveal('q1-sandwiches'), play)),
    ).toEqual({ B: 'Bo' })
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
      showQuestion,
    ])
    expect(up(state)).toStrictEqual({ A: 'Ann' })
  })
})
