import { describe, expect, it } from 'vitest'
import {
  applyEvent,
  canApply,
  initialGameState,
  isFaceoffOver,
  QUESTION_ALREADY_UP,
  SHOW_QUESTION_FIRST,
  TurnRole,
  turnRole,
} from './engine'
import {
  buzz,
  faceoffWon,
  makeQuestion,
  questionWithAnswers,
  pass,
  play,
  reveal,
  revealRest,
  run,
  showQuestion,
  startGame,
  startRound,
  strike,
} from './testFixtures'
import { toBoardView } from './boardView'
import { generalPack } from '../surveys/samples/generalPack'
import type { GameConfig, GameEvent, TeamId } from './types'
import {
  DEFAULT_CONFIG,
  GameEventType,
  GamePhase,
  GameRuleError,
  RoundPhase,
  Team,
} from './types'

/** Builds an event the type system would reject, as a corrupt save could contain. */
const malformed = (event: Record<string, unknown>) =>
  event as unknown as GameEvent

describe('rejecting malformed events', () => {
  it('rejects an unknown event type', () => {
    expect(() => run([startGame(), malformed({ type: 'bogus' })])).toThrow(
      GameRuleError,
    )
  })

  it('rejects a face-off win for a family that does not exist', () => {
    const events = [
      startGame(),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      malformed({ type: GameEventType.FACEOFF_WON, team: 'C' }),
    ]
    expect(() => run(events)).toThrow(GameRuleError)
  })

  it('rejects a play-or-pass choice that is neither', () => {
    const events = [
      startGame(),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      malformed({ type: GameEventType.CHOOSE_PLAY_OR_PASS, choice: 'banana' }),
    ]
    expect(() => run(events)).toThrow(GameRuleError)
  })

  it.each([
    ['no config', malformed({ type: GameEventType.START_GAME })],
    ['no rounds', startGame({ ...DEFAULT_CONFIG, multipliers: [] })],
    [
      'a zero multiplier',
      startGame({ ...DEFAULT_CONFIG, multipliers: [1, 0] }),
    ],
    ['a target of zero', startGame({ ...DEFAULT_CONFIG, targetScore: 0 })],
    [
      'no sudden-death multiplier',
      startGame({ ...DEFAULT_CONFIG, suddenDeathMultiplier: 0 }),
    ],
  ])('rejects a game config with %s', (_label, event) => {
    expect(() => run([event])).toThrow(GameRuleError)
  })

  it('rejects a question with fewer than 4 or more than 10 answers', () => {
    const withAnswers = questionWithAnswers
    for (const count of [0, 3, 11]) {
      expect(() =>
        run([startGame(), startRound(withAnswers(count)), showQuestion]),
      ).toThrow(/4 to 10 answers/)
    }
    for (const count of [4, 10]) {
      expect(
        run([startGame(), startRound(withAnswers(count)), showQuestion]).round,
      ).not.toBeNull()
    }
  })

  it('rejects a question with two answers sharing an id', () => {
    const q = makeQuestion()
    const dup = {
      ...q,
      answers: [...q.answers, { ...q.answers[0], text: 'Quilt' }],
    }
    expect(() => run([startGame(), startRound(dup), showQuestion])).toThrow(
      GameRuleError,
    )
  })
})

/** Round 1 started, Family A won the face-off with Sandwiches (40) and chose to play. */
const playingAsA: GameEvent[] = [
  startGame(),
  startRound(),
  showQuestion,
  reveal('q1-sandwiches'),
  faceoffWon(Team.A),
  play,
]

/** Plays one round where Family A clears the board. */
function roundClearedByA(n: number): GameEvent[] {
  const q = makeQuestion(`q${n}`)
  return [
    startRound(q),
    showQuestion,
    reveal(`q${n}-sandwiches`),
    faceoffWon(Team.A),
    play,
    reveal(`q${n}-blanket`),
    reveal(`q${n}-drinks`),
    reveal(`q${n}-chips`),
  ]
}

describe('starting a game', () => {
  it('starts with zero scores and no round', () => {
    const state = run([startGame()])
    expect(state.phase).toBe(GamePhase.IN_PROGRESS)
    expect(state.scores).toEqual({ A: 0, B: 0 })
    expect(state.round).toBeNull()
    expect(state.config).toEqual(DEFAULT_CONFIG)
  })

  it('keeps its own copy of the question set it was started with', () => {
    const pack = generalPack
    const state = run([{ ...startGame(), pack } as GameEvent])
    expect(state.pack).toEqual(pack)
    // Games saved before sets were kept with the game have none.
    expect(run([startGame()]).pack).toBeNull()
    expect(() =>
      run([malformed({ ...startGame(), pack: { title: 'no questions' } })]),
    ).toThrow(GameRuleError)
    const brokenQuestion = { ...pack, questions: [null] }
    expect(() =>
      run([malformed({ ...startGame(), pack: brokenQuestion })]),
    ).toThrow(GameRuleError)
  })

  it("keeps each family's members: up to 8 different names, or none (D34)", () => {
    const teamMembers = { A: ['Ann', 'Al'], B: [] }
    expect(
      run([startGame({ ...DEFAULT_CONFIG, teamMembers })]).config.teamMembers,
    ).toEqual(teamMembers)
    // Games saved before names existed have none.
    const older: Partial<GameConfig> = { ...DEFAULT_CONFIG }
    delete older.teamMembers
    expect(
      run([malformed({ ...startGame(), config: older })]).config.teamMembers,
    ).toEqual({ A: [], B: [] })
    const withA = (A: unknown) =>
      malformed({
        ...startGame(),
        config: { ...DEFAULT_CONFIG, teamMembers: { A, B: [] } },
      })
    for (const A of [
      Array.from({ length: 9 }, (_, i) => `P${i}`),
      [''],
      ['  '],
      [3],
      'Ann',
      ['Ann', 'Ann'],
      // The same as setup: case doesn't make a different name, nor do spaces.
      ['Ann', 'ann'],
      [' Ann'],
      ['Ann', 'Al', 3],
    ]) {
      expect(() => run([withA(A)])).toThrow(GameRuleError)
    }
    expect(() =>
      run([withA(['Ann', 'Al', 'Amy', 'Abe', 'Ada', 'Ava', 'Asa', 'Ali'])]),
    ).not.toThrow()
  })

  it('cannot start a round before the game starts', () => {
    expect(() => run([startRound(), showQuestion])).toThrow(GameRuleError)
  })

  it('cannot start the game twice', () => {
    expect(() => run([startGame(), startGame()])).toThrow(GameRuleError)
  })

  it('does not mutate the state it is given', () => {
    const before = run([startGame(), startRound(), showQuestion])
    const snapshot = structuredClone(before)
    applyEvent(before, reveal('q1-sandwiches'))
    expect(before).toEqual(snapshot)
  })
})

describe('starting a round', () => {
  it('ranks answers by points and opens with a face-off', () => {
    const round = run([startGame(), startRound(), showQuestion]).round!
    expect(round.number).toBe(1)
    expect(round.phase).toBe(RoundPhase.FACEOFF)
    expect(round.question.answers.map((a) => a.points)).toEqual([
      40, 25, 15, 10,
    ])
    expect(round.bank).toBe(0)
    expect(round.strikes).toBe(0)
  })

  it('uses the multiplier schedule for each round', () => {
    // A high target keeps the game going through all four rounds.
    let state = run([startGame({ ...DEFAULT_CONFIG, targetScore: 10_000 })])
    const multipliers: number[] = []
    for (let n = 1; n <= 4; n++) {
      state = run(roundClearedByA(n), state)
      multipliers.push(state.round!.multiplier)
    }
    expect(multipliers).toEqual([1, 1, 2, 3])
    expect(state.round!.isSuddenDeath).toBe(false)
  })

  it('cannot start a new round while the current one is being played', () => {
    expect(() =>
      run([...playingAsA, startRound(makeQuestion('q2')), showQuestion]),
    ).toThrow(GameRuleError)
  })

  it('can start the next round as soon as the bank is awarded', () => {
    const events = [
      ...playingAsA,
      strike(),
      strike(),
      strike(),
      strike(), // failed steal → A keeps the bank
      startRound(makeQuestion('q2')),
      showQuestion,
    ]
    expect(run(events).round!.number).toBe(2)
  })
})

describe('showing the question (D51)', () => {
  // As the round starts, before the host shows the question.
  const started = () => run([startGame(), startRound()])

  it('starts each round with the question kept off the TV', () => {
    expect(started().round!.questionShown).toBe(false)
    expect(toBoardView(started()).questionText).toBeNull()
  })

  it('takes no face-off answer, miss or buzz before the host shows it', () => {
    const state = started()
    const firstAnswer = state.round!.question.answers[0].id
    expect(canApply(state, buzz(Team.A))).toBe(false)
    expect(canApply(state, reveal(firstAnswer))).toBe(false)
    expect(canApply(state, strike())).toBe(false)
    expect(canApply(state, faceoffWon(Team.A))).toBe(false)
    expect(() => run([buzz(Team.A)], state)).toThrow(SHOW_QUESTION_FIRST)
  })

  it('puts the question up, and opens the face-off, when the host clicks', () => {
    const state = run([showQuestion], started())
    expect(state.round!.questionShown).toBe(true)
    expect(toBoardView(state).questionText).toBe(state.round!.question.text)
    expect(canApply(state, buzz(Team.A))).toBe(true)
  })

  it('shows it once, and only in a round', () => {
    expect(canApply(run([showQuestion], started()), showQuestion)).toBe(false)
    expect(() => run([showQuestion, showQuestion], started())).toThrow(
      QUESTION_ALREADY_UP,
    )
    expect(canApply(run([startGame()]), showQuestion)).toBe(false)
  })
})

describe('face-off', () => {
  it('banks revealed answers and counts misses separately from strikes', () => {
    const round = run([
      startGame(),
      startRound(),
      showQuestion,
      strike(),
      reveal('q1-blanket'),
    ]).round!
    expect(round.bank).toBe(25)
    expect(round.faceoffMisses).toBe(1)
    expect(round.strikes).toBe(0)
  })

  it('cannot be won until an answer is on the board', () => {
    expect(() =>
      run([startGame(), startRound(), showQuestion, faceoffWon(Team.A)]),
    ).toThrow(GameRuleError)
  })

  it('lets the winner play', () => {
    const round = run(playingAsA).round!
    expect(round.phase).toBe(RoundPhase.PLAYING)
    expect(round.faceoffWinner).toBe(Team.A)
    expect(round.controllingTeam).toBe(Team.A)
  })

  it('lets the winner pass control to the other family', () => {
    const round = run([
      startGame(),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      pass,
    ]).round!
    expect(round.controllingTeam).toBe(Team.B)
  })
})

describe('who answers first in the face-off', () => {
  const faceoff = [startGame(), startRound(), showQuestion]
  const turn = (events: GameEvent[]) => run(events).round!.faceoffTurn

  it('is nobody until the host says who answered first', () => {
    expect(turn(faceoff)).toBeNull()
    expect(turn([...faceoff, buzz(Team.A)])).toBe(Team.A)
  })

  it('goes to the other player after a miss, or an answer below the top one', () => {
    expect(turn([...faceoff, buzz(Team.A), strike()])).toBe(Team.B)
    expect(turn([...faceoff, buzz(Team.B), reveal('q1-blanket')])).toBe(Team.A)
  })

  it('is nobody once the top answer is up, or both players have answered', () => {
    expect(turn([...faceoff, buzz(Team.A), reveal('q1-sandwiches')])).toBeNull()
    const both = [...faceoff, buzz(Team.A), reveal('q1-blanket'), strike()]
    expect(turn(both)).toBeNull()
    // The face-off is over (D46); nobody can buzz in again.
    expect(() => run([...both, buzz(Team.A)])).toThrow(GameRuleError)
  })

  it('counts an answer tied with the top one as the top answer', () => {
    const tied = questionWithAnswers(4)
    tied.answers[1] = { ...tied.answers[1], points: tied.answers[0].points }
    const events = [startGame(), startRound(tied), showQuestion, buzz(Team.A)]
    expect(turn([...events, reveal('qn-a1')])).toBeNull()
    expect(turn([...events, reveal('qn-a2')])).toBe(Team.B)
  })

  it('goes back to the family that answered first when both players miss (D48)', () => {
    const bothMissed = [...faceoff, buzz(Team.A), strike(), strike()]
    expect(turn(bothMissed)).toBe(Team.A)
    // Then one player at a time, back and forth.
    expect(turn([...bothMissed, strike()])).toBe(Team.B)
    expect(turn([...bothMissed, strike(), strike()])).toBe(Team.A)
    expect(turn([...faceoff, buzz(Team.B), strike(), strike()])).toBe(Team.B)
  })

  it('takes one buzz per player pair, only in the face-off', () => {
    expect(() => run([...faceoff, buzz(Team.A), buzz(Team.B)])).toThrow(
      GameRuleError,
    )
    expect(() => run([...faceoff, strike(), buzz(Team.B)])).toThrow(
      GameRuleError,
    )
    // Once both have missed, the order is known: nobody buzzes in again.
    expect(() =>
      run([...faceoff, buzz(Team.A), strike(), strike(), buzz(Team.B)]),
    ).toThrow(GameRuleError)
    expect(() => run([...playingAsA, buzz(Team.A)])).toThrow(GameRuleError)
    expect(() =>
      run([
        ...faceoff,
        malformed({ type: GameEventType.FACEOFF_BUZZ, team: 'C' }),
      ]),
    ).toThrow(GameRuleError)
  })
})

describe('ending the face-off by itself, once who answered is known (D46)', () => {
  const faceoff = [startGame(), startRound(), showQuestion]
  const settled = (events: GameEvent[]) => {
    const round = run(events).round!
    return { phase: round.phase, winner: round.faceoffWinner }
  }
  const wonBy = (team: TeamId) => ({
    phase: RoundPhase.PLAY_OR_PASS,
    winner: team,
  })

  it('goes to the player who names the top answer', () => {
    expect(
      settled([...faceoff, buzz(Team.A), reveal('q1-sandwiches')]),
    ).toEqual(wonBy(Team.A))
    const second = [...faceoff, buzz(Team.A), reveal('q1-blanket')]
    expect(settled([...second, reveal('q1-sandwiches')])).toEqual(wonBy(Team.B))
  })

  it('goes to the higher answer once both are on the board', () => {
    expect(
      settled([
        ...faceoff,
        buzz(Team.B),
        reveal('q1-blanket'),
        reveal('q1-drinks'),
      ]),
    ).toEqual(wonBy(Team.B))
    expect(
      settled([
        ...faceoff,
        buzz(Team.B),
        reveal('q1-drinks'),
        reveal('q1-blanket'),
      ]),
    ).toEqual(wonBy(Team.A))
  })

  it('breaks a tie for the player who answered first', () => {
    const tied = questionWithAnswers(4)
    tied.answers[2] = { ...tied.answers[2], points: tied.answers[1].points }
    const events = [startGame(), startRound(tied), showQuestion, buzz(Team.A)]
    expect(settled([...events, reveal('qn-a1'), reveal('qn-a2')])).toEqual(
      wonBy(Team.A),
    )
  })

  it('goes to the only answer on the board when the other player misses', () => {
    expect(
      settled([...faceoff, buzz(Team.A), reveal('q1-chips'), strike()]),
    ).toEqual(wonBy(Team.A))
    expect(
      settled([...faceoff, buzz(Team.A), strike(), reveal('q1-chips')]),
    ).toEqual(wonBy(Team.B))
  })

  it('waits for the second answer when the first is below the top one', () => {
    expect(settled([...faceoff, buzz(Team.A), reveal('q1-blanket')])).toEqual({
      phase: RoundPhase.FACEOFF,
      winner: null,
    })
  })

  describe('after both players miss: one at a time, back and forth (D48)', () => {
    // A answered first; both missed; A's next player is up.
    const bothMissed = [...faceoff, buzz(Team.A), strike(), strike()]
    const waiting = { phase: RoundPhase.FACEOFF, winner: null }

    it('gives the other family one try to beat the first answer on the board', () => {
      const aHits = [...bothMissed, reveal('q1-chips')]
      expect(settled(aHits)).toEqual(waiting)
      expect(run(aHits).round!.faceoffTurn).toBe(Team.B)
      // A miss, or a lower answer, leaves it with the first.
      expect(settled([...aHits, strike()])).toEqual(wonBy(Team.A))
      // A higher answer wins it.
      expect(settled([...aHits, reveal('q1-blanket')])).toEqual(wonBy(Team.B))
    })

    it('gives the try to the family that missed just before, too', () => {
      // A's player misses, then B's gets one on the board: A's next tries.
      const bHits = [...bothMissed, strike(), reveal('q1-drinks')]
      expect(settled(bHits)).toEqual(waiting)
      expect(run(bHits).round!.faceoffTurn).toBe(Team.A)
      expect(settled([...bHits, reveal('q1-chips')])).toEqual(wonBy(Team.B))
      expect(settled([...bHits, reveal('q1-blanket')])).toEqual(wonBy(Team.A))
    })

    it('breaks a tie for the first answer on the board', () => {
      const tied = questionWithAnswers(4)
      tied.answers[2] = { ...tied.answers[2], points: tied.answers[1].points }
      expect(
        settled([
          startGame(),
          startRound(tied),
          showQuestion,
          buzz(Team.A),
          strike(),
          strike(),
          reveal('qn-a1'),
          reveal('qn-a2'),
        ]),
      ).toEqual(wonBy(Team.A))
    })

    it('ends at once on the top answer', () => {
      expect(settled([...bothMissed, reveal('q1-sandwiches')])).toEqual(
        wonBy(Team.A),
      )
      expect(
        settled([...bothMissed, reveal('q1-chips'), reveal('q1-sandwiches')]),
      ).toEqual(wonBy(Team.B))
    })

    it('keeps going while everyone misses, counting every miss', () => {
      const state = run([...bothMissed, strike(), strike(), strike()])
      expect(state.round!.phase).toBe(RoundPhase.FACEOFF)
      expect(state.round!.faceoffMisses).toBe(5)
      expect(state.round!.faceoffTurn).toBe(Team.B)
    })
  })

  it('gives a sudden-death round to the player who names the top answer', () => {
    const config = { ...DEFAULT_CONFIG, multipliers: [1], targetScore: 10_000 }
    const state = run([
      startGame(config),
      ...roundClearedByA(1),
      startRound(makeQuestion('q2')),
      showQuestion,
      buzz(Team.B),
      reveal('q2-sandwiches'),
    ])
    expect(state.winner).toBe(Team.B)
    expect(state.phase).toBe(GamePhase.GAME_OVER)
  })
})

describe('a face-off nobody buzzed into (D46)', () => {
  const faceoff = [startGame(), startRound(), showQuestion]
  const over = [
    [...faceoff, reveal('q1-sandwiches')],
    [...faceoff, reveal('q1-blanket'), reveal('q1-drinks')],
    [...faceoff, reveal('q1-blanket'), strike()],
    [...faceoff, strike(), reveal('q1-blanket')],
  ]

  it.each(over)(
    'takes no more answers once it is over: the host picks who won',
    (...events) => {
      const state = run(events)
      expect(state.round!.phase).toBe(RoundPhase.FACEOFF)
      expect(isFaceoffOver(state.round!)).toBe(true)
      expect(canApply(state, reveal('q1-chips'))).toBe(false)
      expect(canApply(state, strike())).toBe(false)
      expect(run([...events, faceoffWon(Team.B)]).round!.faceoffWinner).toBe(
        Team.B,
      )
    },
  )

  it('asks the host which family answers next once both have missed (D48)', () => {
    const bothMissed = run([...faceoff, strike(), strike()])
    expect(bothMissed.round!.faceoffTurn).toBeNull()
    // The order matters now: nothing is taken until the host says.
    expect(canApply(bothMissed, strike())).toBe(false)
    expect(canApply(bothMissed, reveal('q1-chips'))).toBe(false)
    const bNext = run([...faceoff, strike(), strike(), buzz(Team.B)])
    expect(bNext.round!.faceoffTurn).toBe(Team.B)
    expect(
      run([...faceoff, strike(), strike(), buzz(Team.B), strike()]).round!
        .faceoffTurn,
    ).toBe(Team.A)
  })

  it('is not over before an answer is up and the top one or both answers are in', () => {
    const notOver = [
      faceoff,
      [...faceoff, reveal('q1-blanket')],
      [...faceoff, strike()],
      [...faceoff, strike(), strike()],
    ]
    for (const events of notOver) {
      expect(isFaceoffOver(run(events).round!)).toBe(false)
    }
  })
})

describe('playing the board', () => {
  it('adds each revealed answer to the bank', () => {
    expect(run([...playingAsA, reveal('q1-drinks')]).round!.bank).toBe(55)
  })

  it('rejects an answer that is already revealed', () => {
    expect(() => run([...playingAsA, reveal('q1-sandwiches')])).toThrow(
      GameRuleError,
    )
  })

  it('rejects an answer that is not on the board', () => {
    expect(() => run([...playingAsA, reveal('nope')])).toThrow(GameRuleError)
  })

  it('awards the bank to the controlling family when the board is cleared', () => {
    const state = run([
      ...playingAsA,
      reveal('q1-blanket'),
      reveal('q1-drinks'),
      reveal('q1-chips'),
    ])
    expect(state.scores).toEqual({ A: 90, B: 0 })
    expect(state.round!.phase).toBe(RoundPhase.COMPLETE)
    expect(state.round!.awardedTo).toBe(Team.A)
    expect(state.completedRounds).toEqual([
      { number: 1, questionId: 'q1', awardedTo: Team.A, points: 90 },
    ])
  })

  it('moves to the steal after three strikes', () => {
    const round = run([...playingAsA, strike(), strike(), strike()]).round!
    expect(round.strikes).toBe(3)
    expect(round.phase).toBe(RoundPhase.STEAL)
  })

  it('does not allow strikes while choosing play or pass', () => {
    expect(() =>
      run([
        startGame(),
        startRound(),
        showQuestion,
        reveal('q1-sandwiches'),
        faceoffWon(Team.A),
        strike(),
      ]),
    ).toThrow(GameRuleError)
  })
})

describe('the steal', () => {
  const threeStrikes = [
    ...playingAsA,
    reveal('q1-blanket'),
    strike(),
    strike(),
    strike(),
  ]

  it('gives the other family the whole bank, including the stolen answer', () => {
    const state = run([...threeStrikes, reveal('q1-drinks')])
    expect(state.scores).toEqual({ A: 0, B: 80 }) // 40 + 25 + 15
    expect(state.round!.awardedTo).toBe(Team.B)
    expect(state.round!.phase).toBe(RoundPhase.REVEAL_REMAINING)
  })

  it('can exclude the stolen answer from the bank', () => {
    const config = { ...DEFAULT_CONFIG, stealAddsAnswerPoints: false }
    const state = run([
      startGame(config),
      ...threeStrikes.slice(1),
      reveal('q1-drinks'),
    ])
    expect(state.scores).toEqual({ A: 0, B: 65 })
  })

  it('gives the bank to the controlling family when the steal fails', () => {
    const state = run([...threeStrikes, strike()])
    expect(state.scores).toEqual({ A: 65, B: 0 })
    expect(state.round!.awardedTo).toBe(Team.A)
  })
})

describe('revealing the rest of the board', () => {
  const afterFailedSteal = [
    ...playingAsA,
    strike(),
    strike(),
    strike(),
    strike(),
  ]

  it('shows remaining answers without scoring them', () => {
    const state = run([...afterFailedSteal, reveal('q1-chips')])
    expect(state.scores).toEqual({ A: 40, B: 0 })
    expect(state.round!.shownIds).toEqual(['q1-chips'])
    expect(state.round!.phase).toBe(RoundPhase.REVEAL_REMAINING)
  })

  it('shows all the rest at once, in their board order, without scoring them', () => {
    const state = run([...afterFailedSteal, reveal('q1-chips'), revealRest])
    expect(state.scores).toEqual({ A: 40, B: 0 })
    expect(state.round!.shownIds).toEqual([
      'q1-chips',
      'q1-blanket',
      'q1-drinks',
    ])
    expect(state.round!.phase).toBe(RoundPhase.COMPLETE)
  })

  it('shows the rest only once the round is won and something is left', () => {
    expect(() => run([...playingAsA, revealRest])).toThrow(GameRuleError)
    expect(() => run([...afterFailedSteal, revealRest, revealRest])).toThrow(
      GameRuleError,
    )
  })

  it('completes the round once every answer is visible', () => {
    const state = run([
      ...afterFailedSteal,
      reveal('q1-chips'),
      reveal('q1-blanket'),
      reveal('q1-drinks'),
    ])
    expect(state.round!.phase).toBe(RoundPhase.COMPLETE)
  })
})

describe('multipliers and winning', () => {
  it('multiplies the bank by the round multiplier', () => {
    const config = { ...DEFAULT_CONFIG, multipliers: [2] }
    const state = run([startGame(config), ...roundClearedByA(1)])
    expect(state.scores.A).toBe(180)
  })

  it('ends the game when a family reaches the target score', () => {
    const config = { ...DEFAULT_CONFIG, targetScore: 90 }
    const state = run([startGame(config), ...roundClearedByA(1)])
    expect(state.phase).toBe(GamePhase.GAME_OVER)
    expect(state.winner).toBe(Team.A)
    expect(() =>
      run([startRound(makeQuestion('q2')), showQuestion], state),
    ).toThrow(GameRuleError)
  })

  it('still allows revealing the rest of the board after the game is won', () => {
    const config = { ...DEFAULT_CONFIG, targetScore: 40 }
    const state = run([
      startGame(config),
      ...playingAsA.slice(1),
      strike(),
      strike(),
      strike(),
    ])
    const won = run([strike(), reveal('q1-chips')], state)
    expect(won.winner).toBe(Team.A)
    expect(won.round!.shownIds).toEqual(['q1-chips'])
  })
})

describe('sudden death', () => {
  const config = { ...DEFAULT_CONFIG, multipliers: [1], targetScore: 10_000 }
  const toSuddenDeath = [
    startGame(config),
    ...roundClearedByA(1),
    startRound(makeQuestion('q2')),
    showQuestion,
  ]

  it('puts only the top answer on the board at the sudden-death multiplier', () => {
    const round = run(toSuddenDeath).round!
    expect(round.isSuddenDeath).toBe(true)
    expect(round.multiplier).toBe(3)
    expect(round.question.answers.map((a) => a.text)).toEqual(['Sandwiches'])
  })

  it('awards the round and the game to the face-off winner', () => {
    const state = run([
      ...toSuddenDeath,
      reveal('q2-sandwiches'),
      faceoffWon(Team.B),
    ])
    expect(state.scores).toEqual({ A: 90, B: 120 })
    expect(state.winner).toBe(Team.B)
    expect(state.phase).toBe(GamePhase.GAME_OVER)
  })
})

describe('the initial state', () => {
  it('has not started', () => {
    expect(initialGameState.phase).toBe(GamePhase.NOT_STARTED)
  })
})

describe('checking whether an action is allowed', () => {
  it('says yes to a legal action and no to an illegal one, without changing anything', () => {
    const state = run([startGame(), startRound(), showQuestion])
    expect(canApply(state, reveal('q1-sandwiches'))).toBe(true)
    expect(canApply(state, faceoffWon(Team.A))).toBe(false)
    expect(state.round!.revealedIds).toEqual([])
  })
})

describe('whose turn it is', () => {
  const roleOf = (events: GameEvent[], team: TeamId) => {
    const round = run(events).round!
    return turnRole(
      {
        roundPhase: round.phase,
        controllingTeam: round.controllingTeam,
        faceoffWinner: round.faceoffWinner,
        faceoffTurn: round.faceoffTurn,
      },
      team,
    )
  }
  const faceoff = [startGame(), startRound(), showQuestion]
  const deciding = [...faceoff, reveal('q1-sandwiches'), faceoffWon(Team.A)]

  it('puts both families in the face-off', () => {
    expect(roleOf(faceoff, Team.A)).toBe(TurnRole.FACEOFF)
    expect(roleOf(faceoff, Team.B)).toBe(TurnRole.FACEOFF)
  })

  it('names the face-off player answering, then the other one', () => {
    const buzzed = [...faceoff, buzz(Team.B)]
    expect(roleOf(buzzed, Team.B)).toBe(TurnRole.ANSWERING)
    expect(roleOf(buzzed, Team.A)).toBe(TurnRole.WAITING)
    expect(roleOf([...buzzed, strike()], Team.A)).toBe(TurnRole.ANSWERING)
    expect(roleOf([...buzzed, strike()], Team.B)).toBe(TurnRole.WAITING)
  })

  it('has the face-off winner decide play or pass', () => {
    expect(roleOf(deciding, Team.A)).toBe(TurnRole.DECIDING)
    expect(roleOf(deciding, Team.B)).toBe(TurnRole.WAITING)
  })

  it('names the family that plays, whether they played or were passed to', () => {
    expect(roleOf([...deciding, play], Team.A)).toBe(TurnRole.PLAYING)
    expect(roleOf([...deciding, play], Team.B)).toBe(TurnRole.WAITING)
    expect(roleOf([...deciding, pass], Team.B)).toBe(TurnRole.PLAYING)
    expect(roleOf([...deciding, pass], Team.A)).toBe(TurnRole.WAITING)
  })

  it('hands the turn to the other family for the steal', () => {
    const steal = [...deciding, play, strike(), strike(), strike()]
    expect(roleOf(steal, Team.B)).toBe(TurnRole.STEALING)
    expect(roleOf(steal, Team.A)).toBe(TurnRole.WAITING)
  })

  it('has nobody answering once the round is won', () => {
    const over = [...deciding, play, strike(), strike(), strike(), strike()]
    expect(roleOf(over, Team.A)).toBeNull()
    expect(roleOf(over, Team.B)).toBeNull()
  })
})
