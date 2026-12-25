import { describe, expect, it } from 'vitest'
import { bonusTotal, nextReveal } from './bonus'
import {
  bonusAnswer,
  bonusP1Answering,
  bonusP1Answers,
  bonusP2Answering,
  bonusP2Answers,
  bonusP2Ready,
  bonusRevealAll,
  bonusPass,
  bonusQuestions,
  bonusReveal,
  bonusShowTop,
  endTurn,
  gameWonByA,
  makeQuestion,
  nextPlayer,
  questionWithAnswers,
  run,
  startBonus,
  startClock,
  startGame,
} from './testFixtures'
import type { GameEvent } from './types'
import {
  BonusEntryStatus,
  BonusPhase,
  DEFAULT_CONFIG,
  GameEventType,
  GamePhase,
  GameRuleError,
  Team,
} from './types'

const won = gameWonByA()
const p1Answering = bonusP1Answering()
const p1Answers = bonusP1Answers()
const revealAll = bonusRevealAll()
const p2Ready = bonusP2Ready()
const p2Answering = bonusP2Answering()

const bonusOf = (events: GameEvent[]) => run(events).bonus!

describe('starting the bonus round', () => {
  it('is played by the winning family once the game is over', () => {
    const bonus = bonusOf([...won, startBonus()])
    expect(bonus.team).toBe(Team.A)
    expect(bonus.player).toBe(0)
    expect(bonus.phase).toBe(BonusPhase.READY)
    expect(bonus.entries).toHaveLength(2)
    expect(bonus.entries[0].map((e) => e.status)).toEqual(
      Array(5).fill(BonusEntryStatus.EMPTY),
    )
    expect(bonusTotal(bonus)).toBe(0)
  })

  it('is played by two members the family picks, when it has names (D34)', () => {
    const named = [
      startGame({
        ...DEFAULT_CONFIG,
        targetScore: 90,
        teamMembers: { A: ['Ann', 'Al', 'Amy'], B: ['Bo'] },
      }),
      ...won.slice(1),
    ]
    expect(
      bonusOf([...named, startBonus(bonusQuestions(), ['Amy', 'Ann'])])
        .playerNames,
    ).toEqual(['Amy', 'Ann'])
    expect(bonusOf([...won, startBonus()]).playerNames).toBeNull()
    for (const players of [
      ['Ann', 'Ann'],
      ['Ann', 'Bo'],
      ['Ann'],
      // Three names, two of them the same: still not two players.
      ['Ann', 'Al', 'Ann'],
      ['Ann', 7],
    ]) {
      expect(() =>
        run([...named, startBonus(bonusQuestions(), players as never)]),
      ).toThrow(GameRuleError)
    }
    // A family with no names has none to pick.
    expect(() =>
      run([...won, startBonus(bonusQuestions(), ['Ann', 'Al'])]),
    ).toThrow(GameRuleError)
  })

  it('cannot start before the game is won, or twice', () => {
    expect(() => run([startGame(), startBonus()])).toThrow(GameRuleError)
    expect(() => run([...won, startBonus(), startBonus()])).toThrow(
      GameRuleError,
    )
  })

  it('needs exactly five questions, each a valid survey', () => {
    const four = bonusQuestions().slice(0, 4)
    expect(() => run([...won, startBonus(four)])).toThrow(/5 questions/)
    const bad = [...four, questionWithAnswers(3, 'b5')]
    expect(() => run([...won, startBonus(bad)])).toThrow(/4 to 10 answers/)
    const repeated = [...four, makeQuestion('b1')]
    expect(() => run([...won, startBonus(repeated)])).toThrow(GameRuleError)
  })

  it("lists each question's answers by points, highest first", () => {
    const shuffled = bonusQuestions().map((q) => ({
      ...q,
      answers: [...q.answers].reverse(),
    }))
    const bonus = bonusOf([...won, startBonus(shuffled)])
    expect(bonus.questions[0].answers.map((a) => a.points)).toEqual([
      40, 25, 15, 10,
    ])
  })

  it('keeps the game over: the bonus is a prize, not points', () => {
    const state = run([...p2Answering])
    expect(state.phase).toBe(GamePhase.GAME_OVER)
    expect(state.scores).toEqual(run(won).scores)
  })
})

describe("a player's turn", () => {
  it('takes answers only while the clock runs', () => {
    expect(() =>
      run([...won, startBonus(), bonusAnswer('b1-sandwiches')]),
    ).toThrow(GameRuleError)
    const bonus = bonusOf([...p1Answering])
    expect(bonus.phase).toBe(BonusPhase.ANSWERING)
    expect(bonus.clockStartedAt).toBe(1_000_000)
  })

  it('scores each answer from the survey and moves to the next question', () => {
    const bonus = bonusOf([
      ...p1Answering,
      bonusAnswer('b1-sandwiches'),
      bonusAnswer(null),
    ])
    expect(bonus.entries[0][0]).toMatchObject({
      status: BonusEntryStatus.ANSWERED,
      answerId: 'b1-sandwiches',
      text: 'Sandwiches',
      points: 40,
    })
    expect(bonus.entries[0][1]).toMatchObject({
      status: BonusEntryStatus.ANSWERED,
      answerId: null,
      points: 0,
    })
    expect(bonus.current).toBe(2)
  })

  it('rejects an answer from another question', () => {
    expect(() => run([...p1Answering, bonusAnswer('b2-chips')])).toThrow(
      GameRuleError,
    )
  })

  it('comes back to passed questions, then ends the turn when all are answered', () => {
    const events = [
      ...p1Answering,
      bonusPass,
      bonusAnswer('b2-blanket'),
      bonusAnswer('b3-chips'),
      bonusAnswer('b4-drinks'),
      bonusAnswer('b5-chips'),
    ]
    const back = bonusOf(events)
    expect(back.entries[0][0].status).toBe(BonusEntryStatus.PASSED)
    expect(back.current).toBe(0)
    expect(back.phase).toBe(BonusPhase.ANSWERING)

    const done = bonusOf([...events, bonusAnswer('b1-sandwiches')])
    expect(done.entries[0][0].points).toBe(40)
    expect(done.phase).toBe(BonusPhase.REVEALING)
  })

  it('stays on the last open question when it is passed again', () => {
    const events = [
      ...p1Answering,
      bonusAnswer('b1-sandwiches'),
      bonusAnswer('b2-blanket'),
      bonusAnswer('b3-chips'),
      bonusAnswer('b4-drinks'),
      bonusPass,
    ]
    expect(bonusOf(events).current).toBe(4)
  })

  it('ends early when time is up, leaving the rest unanswered', () => {
    const bonus = bonusOf([
      ...p1Answering,
      bonusAnswer('b1-sandwiches'),
      endTurn,
    ])
    expect(bonus.phase).toBe(BonusPhase.REVEALING)
    expect(bonus.entries[0][1].status).toBe(BonusEntryStatus.EMPTY)
    expect(() =>
      run([...p1Answering, endTurn, bonusAnswer('b2-blanket')]),
    ).toThrow(GameRuleError)
  })

  it('rejects a clock time that is not a number', () => {
    const bad = {
      type: GameEventType.BONUS_START_CLOCK,
      at: 'now',
    } as unknown as GameEvent
    expect(() => run([...won, startBonus(), bad])).toThrow(GameRuleError)
  })
})

describe('answers on the board as they are given', () => {
  it("shows an answer's words at once, its points only at the reveal", () => {
    const entry = bonusOf([...p1Answering, bonusAnswer('b1-sandwiches')])
      .entries[0][0]
    expect(entry).toMatchObject({
      text: 'Sandwiches',
      textRevealed: true,
      pointsRevealed: false,
    })
  })

  it('shows what was said for an answer that is not on the survey', () => {
    const bonus = bonusOf([...p1Answering, bonusAnswer(null, '  Hot dogs  ')])
    expect(bonus.entries[0][0]).toMatchObject({
      text: 'Hot dogs',
      textRevealed: true,
      points: 0,
    })
  })

  it("shows words given with the answer (the AI's summary of what was said)", () => {
    const bonus = bonusOf([
      ...p1Answering,
      bonusAnswer('b1-chips', ' potato crisps '),
    ])
    expect(bonus.entries[0][0]).toMatchObject({
      answerId: 'b1-chips',
      text: 'potato crisps',
      points: 10,
    })
    // Nothing typed: the survey's own words.
    const plain = bonusOf([...p1Answering, bonusAnswer('b1-chips', '  ')])
    expect(plain.entries[0][0].text).toBe('Chips')
  })
})

describe('revealing points', () => {
  const revealing = [...p1Answering, ...p1Answers]

  it('turns over the points one answer at a time', () => {
    const first = bonusOf([...revealing, bonusReveal])
    expect(first.entries[0][0].pointsRevealed).toBe(true)
    expect(bonusTotal(first)).toBe(40)
    expect(first.entries[0][1].pointsRevealed).toBe(false)
  })

  it('reveals an unanswered question in one step: no words, 0 points', () => {
    const bonus = bonusOf([
      ...p1Answering,
      bonusAnswer('b1-sandwiches'),
      endTurn,
      bonusReveal,
      bonusReveal,
    ])
    expect(bonus.entries[0][1]).toMatchObject({
      text: '',
      textRevealed: true,
      pointsRevealed: true,
      points: 0,
    })
  })

  it("keeps player 1's answers and points showing after their last reveal", () => {
    const bonus = bonusOf([...revealing, ...revealAll])
    expect(bonus.phase).toBe(BonusPhase.SHOWING)
    expect(bonus.player).toBe(0)
    expect(bonusTotal(bonus)).toBe(90)
  })

  it('brings player 2 in only when the host hides player 1', () => {
    const bonus = bonusOf(p2Ready)
    expect(bonus.player).toBe(1)
    expect(bonus.phase).toBe(BonusPhase.READY)
    expect(bonus.current).toBe(0)
    expect(bonus.clockStartedAt).toBeNull()
    expect(bonusTotal(bonus)).toBe(90)
    expect(() => run([...revealing, nextPlayer])).toThrow(GameRuleError)
    expect(() => run([...p2Ready, nextPlayer])).toThrow(GameRuleError)
  })

  it('cannot reveal while the clock is running', () => {
    expect(() => run([...p1Answering, bonusReveal])).toThrow(GameRuleError)
  })
})

describe("player 2's turn", () => {
  it("rejects player 1's answer with a try-again, and stays on the question", () => {
    const bonus = bonusOf([...p2Answering, bonusAnswer('b1-sandwiches')])
    expect(bonus.duplicates).toBe(1)
    expect(bonus.entries[1][0].status).toBe(BonusEntryStatus.EMPTY)
    expect(bonus.current).toBe(0)

    const next = bonusOf([
      ...p2Answering,
      bonusAnswer('b1-sandwiches'),
      bonusAnswer('b1-blanket'),
    ])
    expect(next.entries[1][0].points).toBe(25)
    expect(next.current).toBe(1)
  })

  it('flags the try-again until the next action', () => {
    const repeated = [...p2Answering, bonusAnswer('b1-sandwiches')]
    expect(bonusOf(repeated).tryAgain).toBe(true)
    expect(bonusOf([...repeated, bonusAnswer('b1-blanket')]).tryAgain).toBe(
      false,
    )
    expect(bonusOf([...repeated, bonusPass]).tryAgain).toBe(false)
  })

  it('tells the host which answer to reveal next', () => {
    const revealing = [...p1Answering, ...p1Answers]
    expect(nextReveal(bonusOf(revealing))).toBe(0)
    expect(nextReveal(bonusOf([...revealing, bonusReveal]))).toBe(1)
    expect(nextReveal(bonusOf(p1Answering))).toBeNull()
    expect(nextReveal(bonusOf([...revealing, ...revealAll]))).toBeNull()
  })

  it('accepts a second answer that is not on the survey', () => {
    // Player 1's answer to question 3 wasn't on the survey either.
    const bonus = bonusOf([
      ...p2Answering,
      bonusAnswer('b1-blanket'),
      bonusAnswer('b2-sandwiches'),
      bonusAnswer(null),
    ])
    expect(bonus.duplicates).toBe(0)
    expect(bonus.entries[1][2].status).toBe(BonusEntryStatus.ANSWERED)
  })

  describe("player 1's words said again (D53)", () => {
    /** Player 2 on question 3, after player 1 answered it with `p1`. */
    const p2On3 = (p1: GameEvent) => [
      ...bonusP1Answering(),
      ...bonusP1Answers().map((event, i) => (i === 2 ? p1 : event)),
      ...revealAll,
      nextPlayer,
      startClock(2_000_000),
      bonusAnswer('b1-blanket'),
      bonusAnswer('b2-sandwiches'),
    ]
    const expectRepeat = (events: GameEvent[]) => {
      const bonus = bonusOf(events)
      expect(bonus.duplicates).toBe(1)
      expect(bonus.tryAgain).toBe(true)
      expect(bonus.entries[1][2].status).toBe(BonusEntryStatus.EMPTY)
    }

    it('rejects an off-survey answer player 1 gave', () => {
      expectRepeat([
        ...p2On3(bonusAnswer(null, 'Frisbee')),
        bonusAnswer(null, 'a frisbee'),
      ])
      const other = bonusOf([
        ...p2On3(bonusAnswer(null, 'Frisbee')),
        bonusAnswer(null, 'Kites'),
      ])
      expect(other.duplicates).toBe(0)
      expect(other.entries[1][2].status).toBe(BonusEntryStatus.ANSWERED)
    })

    it('rejects the same words however the judge ruled on each', () => {
      // Off the survey for player 1, matched for player 2…
      expectRepeat([
        ...p2On3(bonusAnswer(null, 'Sandwiches')),
        bonusAnswer('b3-sandwiches', 'sandwiches'),
      ])
      // …and the other way round.
      expectRepeat([
        ...p2On3(bonusAnswer('b3-sandwiches', 'Sandwiches')),
        bonusAnswer(null, 'a sandwich'),
      ])
    })

    it("ignores words that aren't a string", () => {
      const event = {
        type: GameEventType.BONUS_ANSWER,
        answerId: null,
        text: 42,
      } as unknown as GameEvent
      const bonus = bonusOf([...p2On3(bonusAnswer(null, 'Frisbee')), event])
      expect(bonus.entries[1][2].status).toBe(BonusEntryStatus.ANSWERED)
    })
  })

  it('wins when the two players reach the target together', () => {
    const p2 = bonusP2Answers()
    const bonus = bonusOf([...p2Answering, ...p2, ...revealAll])
    expect(bonus.phase).toBe(BonusPhase.COMPLETE)
    expect(bonusTotal(bonus)).toBe(220)
    expect(() =>
      run([...p2Answering, ...p2, ...revealAll, bonusReveal]),
    ).toThrow(GameRuleError)
  })
})

describe('the top answers, after the bonus round', () => {
  const done = () => [...p2Answering, ...bonusP2Answers(), ...revealAll]

  it("shows each question's top answer in turn, keeping the players' answers", () => {
    expect(bonusOf(done()).topShown).toBe(0)
    const bonus = bonusOf([...done(), bonusShowTop, bonusShowTop])
    expect(bonus.topShown).toBe(2)
    expect(bonus.phase).toBe(BonusPhase.COMPLETE)
    expect(bonus.entries.flat().every((e) => e.textRevealed)).toBe(true)
    expect(bonusTotal(bonus)).toBe(220)
  })

  it('shows them only once both players are done, and only five', () => {
    expect(() => run([...p2Answering, bonusShowTop])).toThrow(GameRuleError)
    const all = Array.from({ length: 5 }, () => bonusShowTop)
    expect(bonusOf([...done(), ...all]).topShown).toBe(5)
    expect(() => run([...done(), ...all, bonusShowTop])).toThrow(GameRuleError)
  })
})

describe('bonus settings', () => {
  it('fills in bonus defaults for games saved before the bonus round existed', () => {
    const { bonusTarget: _t, bonusSeconds: _s, ...older } = DEFAULT_CONFIG
    const state = run([startGame(older as unknown as typeof DEFAULT_CONFIG)])
    expect(state.config.bonusTarget).toBe(200)
    expect(state.config.bonusSeconds).toEqual([40, 50])
  })

  it.each([
    ['a zero target', { bonusTarget: 0 }],
    ['one timer', { bonusSeconds: [20] }],
    ['a zero timer', { bonusSeconds: [20, 0] }],
  ])('rejects bonus settings with %s', (_label, change) => {
    const config = { ...DEFAULT_CONFIG, ...change } as typeof DEFAULT_CONFIG
    expect(() => run([startGame(config)])).toThrow(GameRuleError)
  })
})
