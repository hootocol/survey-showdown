import { describe, expect, it } from 'vitest'
import { toBoardView } from '../engine/boardView'
import type { GameEvent, GameState } from '../engine/types'
import { DEFAULT_CONFIG, Team } from '../engine/types'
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
} from '../engine/testFixtures'
import { boardCues, Cue, wentBackwards } from './boardCues'

// Board order for makeQuestion('q1'): Sandwiches 40, Blanket 25, Drinks 15, Chips 10.
const opening: GameEvent[] = [
  startGame(),
  startRound(),
  reveal('q1-sandwiches'),
  faceoffWon(Team.A),
  play,
]

/** The cues for the last event of `events`, as the board would see it. */
function cuesFor(events: GameEvent[], from?: GameState) {
  const before = run(events.slice(0, -1), from)
  const after = run(events, from)
  return boardCues(toBoardView(before), toBoardView(after))
}

describe('board cues', () => {
  it('stays quiet for the first view the board receives', () => {
    expect(boardCues(null, toBoardView(run(opening)))).toEqual([])
  })

  it('celebrates an answer found during the face-off', () => {
    expect(cuesFor([startGame(), startRound(), reveal('q1-blanket')])).toEqual([
      { type: Cue.CORRECT },
    ])
  })

  it('marks a face-off miss with a single strike', () => {
    expect(cuesFor([startGame(), startRound(), strike()])).toEqual([
      { type: Cue.STRIKE, marks: 1 },
    ])
  })

  it('shows as many marks as the family has strikes', () => {
    expect(cuesFor([...opening, strike()])).toEqual([
      { type: Cue.STRIKE, marks: 1 },
    ])
    expect(cuesFor([...opening, strike(), strike()])).toEqual([
      { type: Cue.STRIKE, marks: 2 },
    ])
  })

  it('follows the third strike with the steal', () => {
    expect(cuesFor([...opening, strike(), strike(), strike()])).toEqual([
      { type: Cue.STRIKE, marks: 3 },
      { type: Cue.STEAL },
    ])
  })

  it('treats a failed steal as a miss, then awards the round', () => {
    const steal = [...opening, strike(), strike(), strike()]
    expect(cuesFor([...steal, strike()])).toEqual([
      { type: Cue.STRIKE, marks: 1 },
      { type: Cue.ROUND_WIN },
    ])
  })

  it('celebrates a successful steal', () => {
    const steal = [...opening, strike(), strike(), strike()]
    expect(cuesFor([...steal, reveal('q1-chips')])).toEqual([
      { type: Cue.CORRECT },
      { type: Cue.ROUND_WIN },
    ])
  })

  it('awards the round when the board is cleared', () => {
    const cleared = [
      ...opening,
      reveal('q1-blanket'),
      reveal('q1-drinks'),
      reveal('q1-chips'),
    ]
    expect(cuesFor(cleared)).toEqual([
      { type: Cue.CORRECT },
      { type: Cue.ROUND_WIN },
    ])
  })

  it('plays the game win instead of the round win when the round decides it', () => {
    const config = { ...DEFAULT_CONFIG, targetScore: 50 }
    const events = [
      startGame(config),
      startRound(),
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      pass,
      reveal('q1-blanket'),
      strike(),
      strike(),
      strike(),
      strike(),
    ]
    expect(cuesFor(events)).toEqual([
      { type: Cue.STRIKE, marks: 1 },
      { type: Cue.GAME_WIN },
    ])
  })

  it('only flips answers revealed after the round, for show', () => {
    const afterSteal = [...opening, strike(), strike(), strike(), strike()]
    expect(cuesFor([...afterSteal, reveal('q1-chips')])).toEqual([
      { type: Cue.SHOW },
    ])
  })

  it('stays quiet when an action is undone', () => {
    const before = toBoardView(run([...opening, strike(), strike(), strike()]))
    const after = toBoardView(run([...opening, strike(), strike()]))
    expect(boardCues(before, after)).toEqual([])

    const awarded = toBoardView(
      run([...opening, strike(), strike(), strike(), strike()]),
    )
    const stealing = toBoardView(
      run([...opening, strike(), strike(), strike()]),
    )
    expect(boardCues(awarded, stealing)).toEqual([])
  })

  it('stays quiet when starting a round is undone', () => {
    const roundOver = [
      ...opening,
      strike(),
      strike(),
      strike(),
      strike(),
      reveal('q1-chips'),
    ]
    const nextRound = toBoardView(
      run([...roundOver, startRound(makeQuestion('q2'))]),
    )
    expect(boardCues(nextRound, toBoardView(run(roundOver)))).toEqual([])
  })

  it('treats undoing a round start as going back, but not starting one', () => {
    const roundOver = toBoardView(
      run([...opening, strike(), strike(), strike(), strike()]),
    )
    const nextRound = toBoardView(
      run([
        ...opening,
        strike(),
        strike(),
        strike(),
        strike(),
        startRound(makeQuestion('q2')),
      ]),
    )
    // Starting the next round must not cut off the round-win fanfare.
    expect(wentBackwards(roundOver, nextRound)).toBe(false)
    expect(wentBackwards(nextRound, roundOver)).toBe(true)
  })

  it('stays quiet when a new round starts', () => {
    const roundOver = [...opening, strike(), strike(), strike(), strike()]
    const next = [...roundOver, startRound(makeQuestion('q2'))]
    expect(cuesFor(next)).toEqual([])
  })
})
