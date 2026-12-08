import { describe, expect, it } from 'vitest'
import type { Frame } from './micCheck'
import {
  CheckVerdict,
  BUZZ_FRAMES,
  BUZZ_MARGIN_DB,
  buzzDetector,
  GOOD_SEPARATION_DB,
  judgeCheck,
  SILENT_LEVEL,
  measureStep,
  rms,
} from './micCheck'

/** `count` frames with these levels on the left and right channels. */
const frames = (left: number, right: number, count = 30): Frame[] =>
  Array.from({ length: count }, () => [left, right])
/** Levels `db` apart: the louder at 0.2. */
const apart = (db: number) => 0.2 / 10 ** (db / 20)

describe('mic check (two-mic face-off, PLAN Phase 9)', () => {
  it('measures a level as the root mean square of the samples', () => {
    expect(rms(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5)
    expect(rms(new Float32Array([0, 0]))).toBe(0)
    expect(rms(new Float32Array([]))).toBe(0)
  })

  it('finds which channel the mic is on, and how far below it the other is', () => {
    const left = measureStep(frames(0.2, apart(20)))
    expect(left.channel).toBe(0)
    expect(left.separationDb).toBeCloseTo(20)
    const right = measureStep(frames(apart(15), 0.2))
    expect(right.channel).toBe(1)
    expect(right.separationDb).toBeCloseTo(15)
  })

  it('only counts frames with someone talking, not the quiet between words', () => {
    const talking = frames(0.2, apart(20))
    // Room noise, the same on both: would drag the separation toward 0 dB.
    const quiet = frames(0.001, 0.001, 200)
    expect(measureStep([...quiet, ...talking]).separationDb).toBeCloseTo(20)
  })

  it('takes the typical frame, so a cough on the other mic does not decide it', () => {
    const step = measureStep([
      ...frames(0.2, apart(20)),
      ...frames(0.01, 0.3, 3),
    ])
    expect(step.separationDb).toBeCloseTo(20)
  })

  it('heard nothing when too few frames had talking', () => {
    expect(measureStep(frames(0.001, 0.001)).channel).toBeNull()
    expect(measureStep(frames(0.2, 0.01, 5)).channel).toBeNull()
    expect(measureStep([]).channel).toBeNull()
  })

  it('passes two mics on their own channels, far enough apart', () => {
    const check = judgeCheck(2, [
      measureStep(frames(0.2, apart(GOOD_SEPARATION_DB + 2))),
      measureStep(frames(apart(GOOD_SEPARATION_DB + 6), 0.2)),
    ])
    expect(check.verdict).toBe(CheckVerdict.GOOD)
    // The weaker of the two decides.
    expect(check.separationDb).toBeCloseTo(GOOD_SEPARATION_DB + 2)
    expect(check.swapped).toBe(false)
  })

  it('still passes with the mics on swapped channels, and says so', () => {
    const check = judgeCheck(2, [
      measureStep(frames(apart(20), 0.2)),
      measureStep(frames(0.2, apart(20))),
    ])
    expect(check.verdict).toBe(CheckVerdict.GOOD)
    expect(check.swapped).toBe(true)
  })

  it('fails mics that hear each other too well', () => {
    const check = judgeCheck(2, [
      measureStep(frames(0.2, apart(GOOD_SEPARATION_DB - 1))),
      measureStep(frames(apart(20), 0.2)),
    ])
    expect(check.verdict).toBe(CheckVerdict.TOO_CLOSE)
    expect(check.separationDb).toBeCloseTo(GOOD_SEPARATION_DB - 1)
  })

  it('spots a receiver sending the same sound to both channels', () => {
    // Mono or safety-track mode: both mics land on both channels alike.
    expect(
      judgeCheck(2, [
        measureStep(frames(0.2, 0.19)),
        measureStep(frames(0.2, 0.19)),
      ]).verdict,
    ).toBe(CheckVerdict.SAME_SOUND)
    // Each mic louder on its own side, but by too little to be stereo.
    expect(
      judgeCheck(2, [
        measureStep(frames(0.2, apart(2.5))),
        measureStep(frames(apart(2.5), 0.2)),
      ]).verdict,
    ).toBe(CheckVerdict.SAME_SOUND)
    // Both mics loudest on one channel is the same problem.
    expect(
      judgeCheck(2, [
        measureStep(frames(0.2, apart(20))),
        measureStep(frames(0.2, apart(20))),
      ]).verdict,
    ).toBe(CheckVerdict.SAME_SOUND)
  })

  it('passes exactly the separation needed', () => {
    const check = judgeCheck(2, [
      measureStep(frames(0.2, apart(GOOD_SEPARATION_DB))),
      measureStep(frames(apart(30), 0.2)),
    ])
    expect(check.verdict).toBe(CheckVerdict.GOOD)
  })

  it("won't pass a check where the other mic was switched off", () => {
    // A mic that's off sends digital zeros: no bleed is measured at all.
    const step = measureStep(frames(0.2, 0))
    expect(step.otherSilent).toBe(true)
    expect(step.separationDb).toBeCloseTo(20 * Math.log10(0.2 / SILENT_LEVEL))
    expect(measureStep(frames(0.2, apart(30))).otherSilent).toBe(false)
    const talking = measureStep(frames(0.2, apart(30)))
    const right = measureStep(frames(apart(30), 0.2))
    expect(judgeCheck(2, [step, right])).toMatchObject({
      verdict: CheckVerdict.OTHER_OFF,
      mic: 2,
    })
    expect(judgeCheck(2, [talking, measureStep(frames(0, 0.2))])).toMatchObject(
      { verdict: CheckVerdict.OTHER_OFF, mic: 1 },
    )
  })

  it('says when Chrome gets only one channel, or a mic was not heard', () => {
    const good = measureStep(frames(0.2, apart(20)))
    const right = measureStep(frames(apart(20), 0.2))
    expect(judgeCheck(1, [good, right]).verdict).toBe(CheckVerdict.ONE_CHANNEL)
    const silent = measureStep([])
    expect(judgeCheck(2, [good, silent])).toMatchObject({
      verdict: CheckVerdict.NOT_HEARD,
      mic: 2,
    })
    expect(judgeCheck(2, [silent, right])).toMatchObject({
      verdict: CheckVerdict.NOT_HEARD,
      mic: 1,
    })
  })

  it('calls a buzz-in for the channel that is talking clearly louder, held for a moment', () => {
    const buzz = buzzDetector()
    const left: Frame = [0.2, apart(BUZZ_MARGIN_DB + 1)]
    // Quiet, and both channels alike: nobody yet.
    expect(buzz([0.001, 0.001])).toBeNull()
    expect(buzz([0.2, 0.2])).toBeNull()
    // A quiet sound on one mic only (a chair, a breath) isn't anyone talking.
    for (let i = 0; i < BUZZ_FRAMES * 2; i++) {
      expect(buzz([0.01, 0.0001])).toBeNull()
    }
    for (let i = 1; i < BUZZ_FRAMES; i++) expect(buzz(left)).toBeNull()
    expect(buzz(left)).toBe(0)
  })

  it('needs the frames in a row, so a click on one mic is not a buzz', () => {
    const buzz = buzzDetector()
    const right: Frame = [apart(BUZZ_MARGIN_DB + 1), 0.2]
    for (let i = 1; i < BUZZ_FRAMES; i++) buzz(right)
    expect(buzz([0.001, 0.001])).toBeNull()
    for (let i = 1; i < BUZZ_FRAMES; i++) expect(buzz(right)).toBeNull()
    expect(buzz(right)).toBe(1)
  })

  it('starts the count again when the other channel takes over', () => {
    const buzz = buzzDetector()
    const left: Frame = [0.2, apart(BUZZ_MARGIN_DB + 1)]
    const right: Frame = [apart(BUZZ_MARGIN_DB + 1), 0.2]
    for (let i = 1; i < BUZZ_FRAMES; i++) buzz(left)
    for (let i = 1; i < BUZZ_FRAMES; i++) expect(buzz(right)).toBeNull()
    expect(buzz(right)).toBe(1)
  })

  it('ignores a channel only a little louder: that could be either player', () => {
    const buzz = buzzDetector()
    for (let i = 0; i < BUZZ_FRAMES * 3; i++) {
      expect(buzz([0.2, apart(BUZZ_MARGIN_DB - 1)])).toBeNull()
    }
  })
})
