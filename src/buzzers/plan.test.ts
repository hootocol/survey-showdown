import { describe, expect, it } from 'vitest'
import { buzzersWanted, roomAction, acceptsBuzz, type RoomView } from './plan'
import {
  buzz,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../engine/testFixtures'
import { Team } from '../engine/types'

const room = (over: Partial<RoomView> = {}): RoomView => ({
  armed: null,
  live: false,
  winner: null,
  ...over,
})

describe('when the phone buzzers are on (D50)', () => {
  it('are on for the opening pair as the question goes up, named by round and question', () => {
    expect(
      buzzersWanted(run([startGame(), startRound(), showQuestion])),
    ).toEqual({
      faceoff: '1:q1',
      live: true,
      turn: null,
    })
  })

  it('stay with the opening pair once it is known who went first, but not live', () => {
    expect(
      buzzersWanted(
        run([startGame(), startRound(), showQuestion, buzz(Team.A)]),
      ),
    ).toEqual({ faceoff: '1:q1', live: false, turn: Team.A })
  })

  it('are off after both opening players miss, and before and after the face-off', () => {
    expect(
      buzzersWanted(
        run([
          startGame(),
          startRound(),
          showQuestion,
          buzz(Team.A),
          strike(),
          strike(),
        ]),
      ).faceoff,
    ).toBeNull()
    expect(buzzersWanted(run([startGame()])).faceoff).toBeNull()
    // An answer up with nobody said to be first: still the opening pair.
    expect(
      buzzersWanted(
        run([startGame(), startRound(), showQuestion, reveal('q1-blanket')]),
      ).faceoff,
    ).toBe('1:q1')
  })
})

describe('what the host tells the room', () => {
  const live = { faceoff: '1:q1', live: true, turn: null }
  const known = { faceoff: '1:q1', live: false, turn: Team.A }
  const off = { faceoff: null, live: false, turn: null }

  it('turns the buttons on for a new face-off', () => {
    expect(roomAction(live, room(), null, 1)).toEqual({
      t: 'arm',
      id: '1:q1:1',
    })
    // Last round's face-off, still showing who won it.
    expect(
      roomAction(live, room({ armed: '0:q0:4', winner: 'B' }), null, 5),
    ).toEqual({ t: 'arm', id: '1:q1:5' })
  })

  it('leaves them alone while they are on, or while the room catches up', () => {
    expect(
      roomAction(live, room({ armed: '1:q1:1', live: true }), '1:q1:1', 2),
    ).toBeNull()
    expect(roomAction(live, room(), '1:q1:1', 2)).toBeNull()
  })

  it('turns them on afresh when an undo takes back the phone that won', () => {
    expect(
      roomAction(live, room({ armed: '1:q1:1', winner: 'A' }), '1:q1:1', 2),
    ).toEqual({ t: 'arm', id: '1:q1:2' })
  })

  it('keeps who got there first up on the phones while the pair answers', () => {
    expect(
      roomAction(known, room({ armed: '1:q1:1', winner: 'A' }), '1:q1:1', 2),
    ).toBeNull()
  })

  it('turns them off when the host clicks who was first instead (the fallback)', () => {
    expect(
      roomAction(known, room({ armed: '1:q1:1', live: true }), '1:q1:1', 2),
    ).toEqual({ t: 'disarm' })
    // The host picked the other family than the phone that pressed.
    expect(
      roomAction(
        { ...known, turn: Team.B },
        room({ armed: '1:q1:1', winner: 'A' }),
        '1:q1:1',
        2,
      ),
    ).toEqual({ t: 'disarm' })
  })

  it('turns them off once the opening pair is done, and says nothing when already off', () => {
    expect(
      roomAction(off, room({ armed: '1:q1:1', winner: 'A' }), '1:q1:1', 2),
    ).toEqual({ t: 'disarm' })
    expect(roomAction(off, room(), null, 2)).toBeNull()
  })
})

describe('a press that reaches the host', () => {
  const state = run([startGame(), startRound(), showQuestion])

  it("enters who answers first when it's for this face-off", () => {
    expect(acceptsBuzz(state, { family: 'B', id: '1:q1:3' })).toEqual({
      type: 'faceoffBuzz',
      team: Team.B,
    })
  })

  it("is dropped when it's for another face-off, or the host already said", () => {
    expect(acceptsBuzz(state, { family: 'B', id: '2:q2:3' })).toBeNull()
    expect(
      acceptsBuzz(
        run([startGame(), startRound(), showQuestion, buzz(Team.A)]),
        {
          family: 'B',
          id: '1:q1:3',
        },
      ),
    ).toBeNull()
  })
})
