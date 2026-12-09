import { describe, expect, it } from 'vitest'
import type { BoardCue } from '../cues/boardCues'
import { Cue } from '../cues/boardCues'
import { fakeAudioContext as fakeContext } from './fakeAudioContext'
import { CROWD_VOICES, createSoundPlayer, SoundName } from './sounds'

function played(cues: BoardCue[]) {
  const { ctx, started } = fakeContext()
  const log: { name: string; at: number }[] = []
  createSoundPlayer(ctx, (name, at) => log.push({ name, at })).play(cues)
  return { started, log }
}

describe('sound player', () => {
  it('follows a strike buzz with the crowd groaning "oooo"', () => {
    const { log, started } = played([{ type: Cue.STRIKE, marks: 1 }])
    expect(log.map((s) => s.name)).toEqual([SoundName.BUZZ, SoundName.GROAN])
    const [buzz, groan] = log
    expect(groan.at).toBeGreaterThan(buzz.at)
    // The groan is a crowd: many voices at once.
    const crowd = started.filter(
      (s) => s.at === groan.at && s.wave === 'sawtooth',
    )
    expect(crowd.length).toBeGreaterThanOrEqual(CROWD_VOICES)
  })

  it('flips the tile, then chimes, for a found answer', () => {
    const { log } = played([{ type: Cue.CORRECT }])
    expect(log.map((s) => s.name)).toEqual([SoundName.FLIP, SoundName.CHIME])
  })

  it('only flips for an answer shown after the round', () => {
    const { log } = played([{ type: Cue.SHOW }])
    expect(log.map((s) => s.name)).toEqual([SoundName.FLIP])
  })

  it.each([
    [Cue.POINTS, [SoundName.CHIME]],
    [Cue.NO_POINTS, [SoundName.BUZZ, SoundName.GROAN]],
    [Cue.TRY_AGAIN, [SoundName.TRY_AGAIN]],
    [Cue.TICK, [SoundName.TICK]],
    [Cue.TIME_UP, [SoundName.TIME_UP]],
    [Cue.BONUS_MISS, [SoundName.FALL]],
  ] as const)('plays the bonus round cue %s', (type, sounds) => {
    const { log, started } = played([{ type } as BoardCue])
    expect(log.map((s) => s.name)).toEqual(sounds)
    expect(started.length).toBeGreaterThan(0)
  })

  it('gives a repeated answer a quick, low "dn-dn" buzz', () => {
    const { started } = played([{ type: Cue.TRY_AGAIN }])
    const hits = [...new Set(started.map((s) => s.at))]
    expect(hits).toHaveLength(2)
    expect(hits[1] - hits[0]).toBeLessThanOrEqual(0.2)
    // Buzzer, not beep: harsh waves, low pitch.
    for (const s of started) {
      expect(['square', 'sawtooth']).toContain(s.wave)
      expect(s.freq).toBeLessThan(250)
    }
  })

  it('drives the whole mix through a saturator, then a compressor', () => {
    const { ctx, edges } = fakeContext()
    createSoundPlayer(ctx)
    // Mix → saturator → compressor → make-up gain → speakers, and no way around.
    expect(edges).toEqual([
      'gain->waveShaper',
      'waveShaper->dynamicsCompressor',
      'dynamicsCompressor->gain',
      'gain->destination',
    ])
  })

  // Every sound but the clock's tick and the points chime hits with low-end weight.
  it.each([
    Cue.CORRECT,
    Cue.SHOW,
    Cue.STRIKE,
    Cue.STEAL,
    Cue.ROUND_WIN,
    Cue.GAME_WIN,
    Cue.NO_POINTS,
    Cue.TRY_AGAIN,
    Cue.TIME_UP,
    Cue.BONUS_MISS,
    Cue.GAME_START,
    Cue.ROUND_START,
  ] as const)('gives %s a bass layer for punch', (type) => {
    const { started } = played([{ type, marks: 1 } as BoardCue])
    const bass = started.filter((s) => s.freq !== undefined && s.freq < 130)
    expect(bass.length).toBeGreaterThan(0)
  })

  it('opens a round with a rising sting that lands on a chord', () => {
    const { log, started } = played([{ type: Cue.ROUND_START }])
    expect(log.map((s) => s.name)).toEqual([SoundName.STING])
    const end = Math.max(...started.map((s) => s.at))
    // Short: the question follows it.
    expect(end - log[0].at).toBeGreaterThan(0.3)
    expect(end - log[0].at).toBeLessThan(1.5)
    // A riser (noise under a saw) first, then a chord lands all at once.
    const begin = started.filter((s) => s.at === log[0].at)
    expect(begin.map((s) => s.kind).sort()).toEqual(['noise', 'oscillator'])
    const landing = started.filter((s) => s.at > log[0].at + 0.3)
    expect(new Set(landing.map((s) => s.at)).size).toBe(1)
    expect(new Set(landing.map((s) => s.freq)).size).toBeGreaterThanOrEqual(5)
  })

  it('opens the game with an intro tune: bars of music with a big finish', () => {
    const { log, started } = played([{ type: Cue.GAME_START }])
    expect(log.map((s) => s.name)).toEqual([SoundName.INTRO])
    const end = Math.max(...started.map((s) => s.at))
    const length = end - log[0].at
    expect(length).toBeGreaterThan(5)
    expect(length).toBeLessThan(9)
    // Music, not one hit: many notes at many pitches, on a steady beat.
    expect(new Set(started.map((s) => s.freq)).size).toBeGreaterThan(12)
    expect(new Set(started.map((s) => s.at)).size).toBeGreaterThan(24)
    // Electronic: synth waves carry it.
    const waves = new Set(started.map((s) => s.wave))
    expect(waves.has('sawtooth') && waves.has('square')).toBe(true)
  })

  it('cuts the intro short for anything that happens on the board', () => {
    const { ctx, started, stopsAt } = fakeContext()
    const log: { name: string; at: number }[] = []
    const player = createSoundPlayer(ctx, (name, at) => log.push({ name, at }))
    player.play([{ type: Cue.GAME_START }])
    const intro = [...started]
    player.play([{ type: Cue.CORRECT }])
    const flip = log.find((s) => s.name === SoundName.FLIP)!
    // Straight away, not after the tune...
    expect(flip.at).toBeLessThan(log[0].at + 0.5)
    // ...and the tune stops, rather than playing under it.
    for (const s of intro) expect(stopsAt(s)).toBeLessThanOrEqual(flip.at)
  })

  it('queues a new batch after the sounds still playing', () => {
    const { ctx } = fakeContext()
    const log: { name: string; at: number }[] = []
    const player = createSoundPlayer(ctx, (name, at) => log.push({ name, at }))
    player.play([{ type: Cue.STRIKE, marks: 3 }, { type: Cue.STEAL }])
    player.play([{ type: Cue.CORRECT }])
    const tension = log.find((s) => s.name === SoundName.TENSION)!
    const flip = log.find((s) => s.name === SoundName.FLIP)!
    expect(flip.at).toBeGreaterThan(tension.at)
  })

  it('stops everything still playing or queued', () => {
    const audio = fakeContext()
    const player = createSoundPlayer(audio.ctx)
    player.play([{ type: Cue.STRIKE, marks: 3 }, { type: Cue.STEAL }])
    player.stop()
    expect(audio.started.length).toBeGreaterThan(0)
    expect(audio.started.every((s) => audio.stopsAt(s) <= 10)).toBe(true)
    // And the queue is empty again: the next sound starts right away.
    player.play([{ type: Cue.SHOW }])
    const flip = audio.started.at(-1)!
    expect(flip.at).toBeLessThan(10.1)
  })

  it('plays cues in order without talking over each other', () => {
    const { log } = played([
      { type: Cue.STRIKE, marks: 3 },
      { type: Cue.STEAL },
    ])
    const groan = log.find((s) => s.name === SoundName.GROAN)!
    const tension = log.find((s) => s.name === SoundName.TENSION)!
    expect(tension.at).toBeGreaterThan(groan.at)
  })

  it('plays the bigger fanfare for the game win', () => {
    expect(played([{ type: Cue.ROUND_WIN }]).log.map((s) => s.name)).toEqual([
      SoundName.FANFARE,
    ])
    expect(played([{ type: Cue.GAME_WIN }]).log.map((s) => s.name)).toEqual([
      SoundName.FANFARE,
      SoundName.VICTORY,
    ])
  })

  it('starts nothing in the past', () => {
    const { started } = played([
      { type: Cue.CORRECT },
      { type: Cue.STRIKE, marks: 1 },
      { type: Cue.STEAL },
      { type: Cue.GAME_WIN },
    ])
    expect(started.length).toBeGreaterThan(0)
    expect(started.every((s) => s.at >= 10)).toBe(true)
  })
})
