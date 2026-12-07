import { describe, expect, it } from 'vitest'
import { bonusTotal, nextReveal, RevealPart } from './bonus'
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
  endTurn,
  gameWonByA,
  makeQuestion,
  questionWithAnswers,
  run,
  startBonus,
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

describe('revealing answers', () => {
  const revealing = [...p1Answering, ...p1Answers]

  it('turns over the words, then the points, one answer at a time', () => {
    const words = bonusOf([...revealing, bonusReveal()])
    expect(words.entries[0][0]).toMatchObject({
      textRevealed: true,
      pointsRevealed: false,
    })
    expect(bonusTotal(words)).toBe(0)

    const points = bonusOf([...revealing, bonusReveal(), bonusReveal()])
    expect(points.entries[0][0].pointsRevealed).toBe(true)
    expect(bonusTotal(points)).toBe(40)
    expect(points.entries[0][1].textRevealed).toBe(false)
  })

  it('shows what was said for an answer that is not on the survey', () => {
    const bonus = bonusOf([
      ...revealing,
      ...revealAll.slice(0, 4),
      bonusReveal('  Hot dogs  '),
    ])
    expect(bonus.entries[0][2]).toMatchObject({
      text: 'Hot dogs',
      textRevealed: true,
    })
  })

  it('reveals an unanswered question in one step', () => {
    const bonus = bonusOf([
      ...p1Answering,
      bonusAnswer('b1-sandwiches'),
      endTurn,
      bonusReveal(),
      bonusReveal(),
      bonusReveal(),
    ])
    expect(bonus.entries[0][1]).toMatchObject({
      textRevealed: true,
      pointsRevealed: true,
      points: 0,
    })
  })

  it("hands over to player 2 after player 1's last answer", () => {
    const bonus = bonusOf(p2Ready)
    expect(bonus.player).toBe(1)
    expect(bonus.phase).toBe(BonusPhase.READY)
    expect(bonus.current).toBe(0)
    expect(bonus.clockStartedAt).toBeNull()
    expect(bonusTotal(bonus)).toBe(90)
  })

  it('cannot reveal while the clock is running', () => {
    expect(() => run([...p1Answering, bonusReveal()])).toThrow(GameRuleError)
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

  it('tells the host what to reveal next', () => {
    const revealing = [...p1Answering, ...p1Answers]
    expect(nextReveal(bonusOf(revealing))).toEqual({
      question: 0,
      part: RevealPart.WORDS,
      needsWords: false,
    })
    expect(nextReveal(bonusOf([...revealing, bonusReveal()]))).toEqual({
      question: 0,
      part: RevealPart.POINTS,
      needsWords: false,
    })
    // Question 3's answer wasn't on the survey: the host may type what was said.
    const third = bonusOf([...revealing, ...revealAll.slice(0, 4)])
    expect(nextReveal(third)).toEqual({
      question: 2,
      part: RevealPart.WORDS,
      needsWords: true,
    })
    expect(nextReveal(bonusOf(p1Answering))).toBeNull()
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

  it('wins when the two players reach the target together', () => {
    const p2 = bonusP2Answers()
    const bonus = bonusOf([...p2Answering, ...p2, ...revealAll])
    expect(bonus.phase).toBe(BonusPhase.COMPLETE)
    expect(bonusTotal(bonus)).toBe(220)
    expect(() =>
      run([...p2Answering, ...p2, ...revealAll, bonusReveal()]),
    ).toThrow(GameRuleError)
  })
})

describe('bonus settings', () => {
  it('fills in bonus defaults for games saved before the bonus round existed', () => {
    const { bonusTarget: _t, bonusSeconds: _s, ...older } = DEFAULT_CONFIG
    const state = run([startGame(older as unknown as typeof DEFAULT_CONFIG)])
    expect(state.config.bonusTarget).toBe(200)
    expect(state.config.bonusSeconds).toEqual([20, 25])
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
