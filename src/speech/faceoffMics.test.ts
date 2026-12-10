import { describe, expect, it } from 'vitest'
import { Team } from '../engine/types'
import type { Frame } from './micCheck'
import type { FaceoffMics } from './faceoffMics'
import {
  faceoffMics,
  MicProblem,
  QUIET_FRAMES,
  SAME_SOUND_FRAMES,
} from './faceoffMics'

const LOUD = 0.2
const BLEED = 0.01
const left: Frame = [LOUD, BLEED]
const right: Frame = [BLEED, LOUD]
const both: Frame = [LOUD, LOUD]
const quiet: Frame = [0, 0]

/** Feeds the frames in order; the state after the last. */
function feed(frames: Frame[]): FaceoffMics {
  const next = faceoffMics([Team.A, Team.B])
  let state = next(quiet)
  for (const frame of frames) state = next(frame)
  return state
}
const times = (frame: Frame, n: number) => Array<Frame>(n).fill(frame)
const hush = times(quiet, QUIET_FRAMES)
/** Family A says its name into the right mic, at length. */
const lockA = [...hush, ...times(right, 8)]
/** Then family B into the left one. */
const lockBoth = [...lockA, ...hush, ...times(left, 8)]

describe('locking the face-off mics, one family at a time', () => {
  it('asks the first family, once the room is quiet', () => {
    expect(feed([])).toEqual({
      channels: {},
      waitingFor: Team.A,
      ready: false,
      problem: null,
      buzzed: null,
    })
    expect(feed(hush).ready).toBe(true)
  })

  it("doesn't take talk from before the room went quiet (the round's sting)", () => {
    expect(feed(times(right, 4)).channels).toEqual({})
    expect(feed([...times(both, 4), ...times(right, 4)]).channels).toEqual({})
  })

  it('locks the mic that talks to the family asked, then waits for quiet', () => {
    const state = feed(lockA)
    expect(state.channels).toEqual({ [Team.A]: 1 })
    expect(state.waitingFor).toBe(Team.B)
    // The rest of the name isn't the next family on the wrong mic.
    expect(state).toMatchObject({ ready: false, problem: null })
    expect(feed([...lockA, ...hush]).ready).toBe(true)
  })

  it('locks the second family to the other mic', () => {
    const state = feed(lockBoth)
    expect(state.channels).toEqual({ [Team.A]: 1, [Team.B]: 0 })
    expect(state.waitingFor).toBeNull()
  })

  it("won't give the second family the first family's mic", () => {
    const wrong = [...lockA, ...hush, ...times(right, 2)]
    expect(feed(wrong)).toMatchObject({
      channels: { [Team.A]: 1 },
      waitingFor: Team.B,
      problem: MicProblem.TAKEN,
    })
    // The other mic clears it.
    expect(feed([...wrong, ...times(left, 2)])).toMatchObject({
      waitingFor: null,
      problem: null,
    })
  })

  it('says so when both mics carry the same sound for a second of talking', () => {
    const talk = [...hush, ...times(both, SAME_SOUND_FRAMES - 1)]
    expect(feed(talk).problem).toBeNull()
    expect(feed([...talk, both]).problem).toBe(MicProblem.SAME_SOUND)
    expect(feed([...talk, both]).channels).toEqual({})
  })

  it("doesn't count a noisy room before the mics are listening", () => {
    expect(feed(times(both, SAME_SOUND_FRAMES * 2)).problem).toBeNull()
  })

  it('counts only one go of talking: a quiet spell starts the count again', () => {
    const half = times(both, SAME_SOUND_FRAMES / 2)
    expect(feed([...hush, ...half, ...hush, ...half]).problem).toBeNull()
  })
})

describe('the buzz-in, once both mics are locked', () => {
  it('waits for quiet first, so the end of a family name is not a buzz', () => {
    expect(feed(lockBoth).buzzed).toBeNull()
    expect(feed([...lockBoth, ...times(left, 4)]).buzzed).toBeNull()
  })

  it('then names the family whose mic talks first', () => {
    const armed = [...lockBoth, ...hush]
    expect(feed([...armed, ...times(right, 2)]).buzzed).toBe(Team.A)
    expect(feed([...armed, ...times(left, 2)]).buzzed).toBe(Team.B)
    expect(feed([...armed, left]).buzzed).toBeNull()
  })

  it('needs the whole quiet spell', () => {
    const almost = [...lockBoth, ...times(quiet, QUIET_FRAMES - 1)]
    expect(feed([...almost, ...times(right, 2)]).buzzed).toBeNull()
  })

  it('keeps the first buzz', () => {
    const armed = [...lockBoth, ...hush]
    expect(feed([...armed, ...times(right, 2), ...times(left, 4)]).buzzed).toBe(
      Team.A,
    )
  })

  it('still says so if the two mics start carrying the same sound', () => {
    const armed = [...lockBoth, ...hush]
    expect(feed([...armed, ...times(both, SAME_SOUND_FRAMES)])).toMatchObject({
      problem: MicProblem.SAME_SOUND,
      buzzed: null,
    })
  })
})
