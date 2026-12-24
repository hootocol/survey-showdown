import { describe, expect, it } from 'vitest'
import { toBoardView } from './boardView'
import {
  bonusAnswer,
  startClock,
  startBonus,
  bonusQuestions,
  bonusP1Answering,
  bonusP1Answers,
  bonusP2Answering,
  bonusPass,
  bonusReveal,
  bonusRevealAll,
  bonusShowTop,
  bonusP2Answers,
  nextPlayer,
  endTurn,
  gameWonByA,
  faceoffWon,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from './testFixtures'
import type { GameEvent } from './types'
import { DEFAULT_CONFIG, Team } from './types'

describe('board view', () => {
  it('never contains the text of unrevealed answers', () => {
    const view = toBoardView(
      run([startGame(), startRound(), showQuestion, reveal('q1-blanket')]),
    )
    const json = JSON.stringify(view)
    expect(json).toContain('Blanket')
    for (const hidden of ['Sandwiches', 'Drinks', 'Chips'])
      expect(json).not.toContain(hidden)
  })

  it('shows tiles in rank order with revealed answers filled in', () => {
    const view = toBoardView(
      run([startGame(), startRound(), showQuestion, reveal('q1-blanket')]),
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
        showQuestion,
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

  it("names who's up in each family, when they gave names (D34)", () => {
    const named = startGame({
      ...DEFAULT_CONFIG,
      teamMembers: { A: ['Ann', 'Al'], B: ['Bo'] },
    })
    expect(toBoardView(run([named, startRound(), showQuestion])).up).toEqual({
      A: 'Ann',
      B: 'Bo',
    })
    expect(
      toBoardView(run([startGame(), startRound(), showQuestion])).up,
    ).toEqual({})
    expect(toBoardView(run([named])).up).toEqual({})
  })

  it('says who won the bank, and for how much, once the round is won', () => {
    const opening = [
      startGame({ ...DEFAULT_CONFIG, multipliers: [2] }),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
    ]
    expect(toBoardView(run(opening)).award).toBeNull()
    const stolen = [
      ...opening,
      strike(),
      strike(),
      strike(),
      reveal('q1-blanket'),
    ]
    expect(toBoardView(run(stolen)).award).toEqual({
      team: Team.B,
      bank: 65,
      multiplier: 2,
      points: 130,
    })
  })

  it('has no tiles before the first round', () => {
    const view = toBoardView(run([startGame()]))
    expect(view.tiles).toEqual([])
    expect(view.questionText).toBeNull()
  })
})

describe('bonus round on the board', () => {
  const p1Answering = bonusP1Answering()
  const p1Answers = bonusP1Answers()
  const p2Answering = bonusP2Answering()
  const bonusView = (events: GameEvent[]) => toBoardView(run(events)).bonus!

  it('has no bonus view before the bonus round', () => {
    expect(toBoardView(run(gameWonByA())).bonus).toBeNull()
  })

  it("shows each question's top answer once the host puts it up", () => {
    const done = [...p2Answering, ...bonusP2Answers(), ...bonusRevealAll()]
    expect(bonusView(done).top).toBeNull()
    const top = bonusView([...done, bonusShowTop, bonusShowTop]).top!
    // Every question's top answer is Sandwiches, 40.
    expect(top).toHaveLength(5)
    expect(top.slice(0, 2)).toEqual([
      { text: 'Sandwiches', points: 40 },
      { text: 'Sandwiches', points: 40 },
    ])
    expect(top.slice(2)).toEqual(
      Array.from({ length: 3 }, () => ({ text: null, points: null })),
    )
  })

  it('runs the clock for the player answering', () => {
    expect(bonusView(p1Answering).clockEndsAt).toBe(1_000_000 + 40_000)
    expect(bonusView(p2Answering).clockEndsAt).toBe(2_000_000 + 50_000)
    expect(bonusView([...p1Answering, ...p1Answers]).clockEndsAt).toBeNull()
  })

  it('names the player answering, once the family picked two (D34)', () => {
    const named = [
      startGame({
        ...DEFAULT_CONFIG,
        targetScore: 90,
        teamMembers: { A: ['Ann', 'Al', 'Amy'], B: [] },
      }),
      ...gameWonByA().slice(1),
      startBonus(bonusQuestions(), ['Amy', 'Al']),
    ]
    expect(bonusView(named).playerName).toBe('Amy')
    expect(
      bonusView([
        ...named,
        startClock(),
        endTurn,
        ...bonusRevealAll(),
        nextPlayer,
      ]).playerName,
    ).toBe('Al')
    expect(bonusView(p1Answering).playerName).toBeNull()
  })

  it('shows the question being answered while the clock runs (D31)', () => {
    expect(bonusView(p1Answering).question).toBe('Picnic question 1')
    expect(
      bonusView([...p1Answering, bonusAnswer('b1-sandwiches')]).question,
    ).toBe('Picnic question 2')
    expect(bonusView(p2Answering).question).toBe('Picnic question 1')
    // Not before the clock starts, nor once the answering is over.
    expect(bonusView(p1Answering.slice(0, -1)).question).toBeNull()
    expect(bonusView([...p1Answering, endTurn]).question).toBeNull()
  })

  it('shows answers as they are given, and points only once turned over', () => {
    const twoGiven = bonusView([
      ...p1Answering,
      bonusAnswer('b1-sandwiches'),
      bonusPass,
    ])
    expect(twoGiven.columns[0].slice(0, 3)).toEqual([
      { text: 'Sandwiches', points: null },
      { text: null, points: null },
      { text: null, points: null },
    ])
    expect(JSON.stringify(twoGiven)).not.toMatch(/Blanket|Chips|Drinks/)

    const view = bonusView([...p1Answering, ...p1Answers, bonusReveal])
    expect(view.columns[0].slice(0, 2)).toEqual([
      { text: 'Sandwiches', points: 40 },
      { text: 'Blanket', points: null },
    ])
    expect(view.total).toBe(40)
  })

  it("leaves player 1's answers up until the host hides them", () => {
    const showing = [...p1Answering, ...p1Answers, ...bonusRevealAll()]
    expect(bonusView(showing).firstPlayerCovered).toBe(false)
    expect(bonusView(showing).columns[0][0]).toEqual({
      text: 'Sandwiches',
      points: 40,
    })
    const hidden = bonusView([...showing, nextPlayer])
    expect(hidden.firstPlayerCovered).toBe(true)
    expect(JSON.stringify(hidden)).not.toContain('Sandwiches')
  })

  it("covers player 1's answers while player 2 plays, but keeps the total", () => {
    const view = bonusView(p2Answering)
    expect(view.firstPlayerCovered).toBe(true)
    expect(view.columns[0]).toEqual(Array(5).fill({ text: null, points: null }))
    expect(JSON.stringify(view)).not.toContain('Sandwiches')
    expect(view.total).toBe(90)
    expect(view.target).toBe(200)

    const revealing = bonusView([...p2Answering, endTurn])
    expect(revealing.firstPlayerCovered).toBe(false)
    expect(revealing.columns[0][0]).toEqual({ text: 'Sandwiches', points: 40 })
  })
})
