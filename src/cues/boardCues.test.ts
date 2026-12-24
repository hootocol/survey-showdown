import { describe, expect, it } from 'vitest'
import { toBoardView } from '../engine/boardView'
import type { GameEvent, GameState } from '../engine/types'
import { DEFAULT_CONFIG, Team } from '../engine/types'
import {
  bonusAnswer,
  bonusP1Answering,
  bonusP1Answers,
  bonusP2Answering,
  bonusP2Answers,
  bonusReveal,
  bonusRevealAll,
  bonusShowTop,
  nextPlayer,
  endTurn,
  gameWonByA,
  startBonus,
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
} from '../engine/testFixtures'
import { boardCues, Cue, wentBackwards } from './boardCues'

// Board order for makeQuestion('q1'): Sandwiches 40, Blanket 25, Drinks 15, Chips 10.
const opening: GameEvent[] = [
  startGame(),
  startRound(),
  showQuestion,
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
    // Even if that first view is a game just started: no intro mid-way in.
    expect(boardCues(null, toBoardView(run([startGame()])))).toEqual([])
  })

  it('plays the intro when a game starts', () => {
    expect(cuesFor([startGame()])).toEqual([{ type: Cue.GAME_START }])
    // Only then: not for undoing the start. The first round gets its own card.
    expect(cuesFor([startGame(), startRound()])).toEqual([
      { type: Cue.ROUND_START },
    ])
    const started = toBoardView(run([startGame()]))
    const setup = toBoardView(run([]))
    expect(boardCues(started, setup)).toEqual([])
  })

  it('treats undoing the start of a game as going back', () => {
    const started = toBoardView(run([startGame()]))
    const setup = toBoardView(run([]))
    expect(wentBackwards(started, setup)).toBe(true)
    expect(wentBackwards(setup, started)).toBe(false)
  })

  it('celebrates an answer found during the face-off', () => {
    expect(
      cuesFor([startGame(), startRound(), showQuestion, reveal('q1-blanket')]),
    ).toEqual([{ type: Cue.CORRECT }])
  })

  it('marks a face-off miss with a single strike', () => {
    expect(
      cuesFor([startGame(), startRound(), showQuestion, strike()]),
    ).toEqual([{ type: Cue.STRIKE, marks: 1 }])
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
      showQuestion,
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
      run([...roundOver, startRound(makeQuestion('q2')), showQuestion]),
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
        showQuestion,
      ]),
    )
    // Starting the next round must not cut off the round-win fanfare.
    expect(wentBackwards(roundOver, nextRound)).toBe(false)
    expect(wentBackwards(nextRound, roundOver)).toBe(true)
  })

  it('opens each new round with its title card', () => {
    const roundOver = [...opening, strike(), strike(), strike(), strike()]
    const next = [...roundOver, startRound(makeQuestion('q2'))]
    expect(cuesFor(next)).toEqual([{ type: Cue.ROUND_START }])
  })
})

describe('bonus round cues', () => {
  const p1Revealing = [...bonusP1Answering(), ...bonusP1Answers()]

  it('stays quiet when the bonus round and its clock start', () => {
    const won = gameWonByA()
    expect(cuesFor([...won, startBonus()])).toEqual([])
    expect(cuesFor(bonusP1Answering())).toEqual([])
  })

  it('flips the words up as each answer is given', () => {
    expect(
      cuesFor([...bonusP1Answering(), bonusAnswer('b1-sandwiches')]),
    ).toEqual([{ type: Cue.SHOW }])
  })

  it('chimes for points or buzzes for none as they are turned over', () => {
    expect(cuesFor([...p1Revealing, bonusReveal])).toEqual([
      { type: Cue.POINTS },
    ])
    // Question 3's answer wasn't on the survey.
    const third = [...p1Revealing, ...bonusRevealAll().slice(0, 3)]
    expect(cuesFor(third)).toEqual([{ type: Cue.NO_POINTS }])
  })

  it("stays quiet when the host hides player 1's answers", () => {
    const showing = [...p1Revealing, ...bonusRevealAll()]
    expect(cuesFor([...showing, nextPlayer])).toEqual([])
  })

  it('says "try again" when player 2 repeats an answer', () => {
    expect(
      cuesFor([...bonusP2Answering(), bonusAnswer('b1-sandwiches')]),
    ).toEqual([{ type: Cue.TRY_AGAIN }])
  })

  it("flips once as player 1's answers come back for player 2's reveal", () => {
    expect(cuesFor([...bonusP2Answering(), endTurn])).toEqual([
      { type: Cue.SHOW },
    ])
  })

  it('celebrates the moment the total reaches the target', () => {
    // 90 from player 1; player 2's 25 + 40 + 40 = 105 more reaches 195, then +10.
    const p2Revealing = [...bonusP2Answering(), ...bonusP2Answers()]
    const reveals = bonusRevealAll()
    expect(cuesFor([...p2Revealing, ...reveals.slice(0, 3)])).toEqual([
      { type: Cue.POINTS },
    ])
    expect(cuesFor([...p2Revealing, ...reveals.slice(0, 4)])).toEqual([
      { type: Cue.POINTS },
      { type: Cue.GAME_WIN },
    ])
    // Only once: the last answer, and the end of the round, just score.
    expect(cuesFor([...p2Revealing, ...reveals])).toEqual([
      { type: Cue.POINTS },
    ])
  })

  it('sounds the miss when the round ends short of the target', () => {
    const short = [...bonusP2Answering(), endTurn, ...bonusRevealAll()]
    expect(cuesFor(short)).toEqual([
      { type: Cue.SHOW },
      { type: Cue.NO_POINTS },
      { type: Cue.BONUS_MISS },
    ])
  })

  it('flips each top answer up as the host shows it', () => {
    const short = [...bonusP2Answering(), endTurn, ...bonusRevealAll()]
    expect(cuesFor([...short, bonusShowTop])).toEqual([{ type: Cue.SHOW }])
    expect(cuesFor([...short, bonusShowTop, bonusShowTop])).toEqual([
      { type: Cue.SHOW },
    ])
  })

  it('stays quiet on an undo, and knows it went back', () => {
    const forward = [...p1Revealing, bonusReveal]
    const before = toBoardView(run(forward))
    const after = toBoardView(run(p1Revealing))
    expect(boardCues(before, after)).toEqual([])
    expect(wentBackwards(before, after)).toBe(true)
    expect(wentBackwards(after, before)).toBe(false)

    const notStarted = toBoardView(run(gameWonByA()))
    const started = toBoardView(run([...gameWonByA(), startBonus()]))
    expect(wentBackwards(started, notStarted)).toBe(true)
    expect(wentBackwards(notStarted, started)).toBe(false)
  })
})
