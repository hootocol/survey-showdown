import type { BoardCue } from '../cues/boardCues'
import { Cue } from '../cues/boardCues'

/**
 * The game's sound set, synthesized with Web Audio (PLAN §9, D17). Every sound is
 * original: generated here from oscillators and noise, never a recording.
 */

/** The parts of an AudioContext the synth uses (a fake stands in for tests). */
export type SoundContext = Pick<
  BaseAudioContext,
  | 'currentTime'
  | 'sampleRate'
  | 'destination'
  | 'createGain'
  | 'createBiquadFilter'
  | 'createDynamicsCompressor'
  | 'createOscillator'
  | 'createBuffer'
  | 'createBufferSource'
>

export const SoundName = {
  FLIP: 'flip',
  CHIME: 'chime',
  BUZZ: 'buzz',
  GROAN: 'groan',
  TENSION: 'tension',
  FANFARE: 'fanfare',
  VICTORY: 'victory',
  TRY_AGAIN: 'tryAgain',
  TICK: 'tick',
  TIME_UP: 'timeUp',
  FALL: 'fall',
} as const
export type SoundNameId = (typeof SoundName)[keyof typeof SoundName]

/** The clock's tick and time-up horn pitches (Hz). */
export const TICK_PITCH = 1800
export const TIME_UP_PITCH = 220

/** How many voices make up the crowd's "oooo". */
export const CROWD_VOICES = 10

/** A short pause so the first sound never starts in the past. */
const START_DELAY = 0.03
const MASTER_VOLUME = 0.7

interface Tone {
  wave: OscillatorType
  freq: number
  at: number
  duration: number
  volume: number
  attack?: number
  /** Frequency to slide to by the end of the tone. */
  slideTo?: number
}

export interface SoundPlayer {
  /** Plays the cues one after another, after anything still playing. */
  play(cues: readonly BoardCue[]): void
  /** Cuts off everything playing or queued (used when an action is undone). */
  stop(): void
}

interface Scheduled {
  node: AudioScheduledSourceNode
  endAt: number
}

/**
 * Builds the player. `onSound` is told each sound's name and start time; the board
 * doesn't need it, but it makes the sequencing testable.
 */
export function createSoundPlayer(
  ctx: SoundContext,
  onSound: (name: SoundNameId, at: number) => void = () => {},
): SoundPlayer {
  // Every source started, until it ends, so stop() can cut them all off.
  let scheduled: Scheduled[] = []
  // When the last queued sound finishes; the next batch starts after it.
  let busyUntil = 0
  const track = (node: AudioScheduledSourceNode, endAt: number) => {
    scheduled.push({ node, endAt })
  }

  const compressor = ctx.createDynamicsCompressor()
  const master = ctx.createGain()
  master.gain.value = MASTER_VOLUME
  master.connect(compressor).connect(ctx.destination)

  const envelope = (
    at: number,
    duration: number,
    volume: number,
    attack: number,
  ) => {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    return gain
  }

  const tone = (t: Tone, out: AudioNode = master) => {
    const osc = ctx.createOscillator()
    osc.type = t.wave
    osc.frequency.setValueAtTime(t.freq, t.at)
    if (t.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(t.slideTo, t.at + t.duration)
    }
    osc
      .connect(envelope(t.at, t.duration, t.volume, t.attack ?? 0.01))
      .connect(out)
    osc.start(t.at)
    osc.stop(t.at + t.duration + 0.05)
    track(osc, t.at + t.duration + 0.05)
  }

  const filter = (type: BiquadFilterType, freq: number, q = 1) => {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    return f
  }

  const noise = (at: number, duration: number) => {
    const length = Math.ceil(ctx.sampleRate * duration)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.start(at)
    source.stop(at + duration)
    track(source, at + duration)
    return source
  }

  // ── Sounds. Each returns how long to wait before the next one starts. ──

  /** A quick filtered-noise swish as the tile turns over. */
  const flip = (at: number) => {
    const band = filter('bandpass', 700, 1.4)
    band.frequency.setValueAtTime(700, at)
    band.frequency.exponentialRampToValueAtTime(2600, at + 0.28)
    noise(at, 0.3)
      .connect(band)
      .connect(envelope(at, 0.3, 0.35, 0.05))
      .connect(master)
    return 0.15
  }

  /** A rising three-note mallet arpeggio. */
  const chime = (at: number) => {
    const notes = [1046.5, 1318.5, 1568]
    notes.forEach((freq, i) => {
      const start = at + i * 0.07
      tone({ wave: 'sine', freq, at: start, duration: 0.7, volume: 0.28 })
      tone({
        wave: 'sine',
        freq: freq * 4,
        at: start,
        duration: 0.15,
        volume: 0.05,
      })
    })
    return 0.5
  }

  /** A low, two-oscillator "bwomp" that sags as it fades. */
  const buzz = (at: number) => {
    const low = filter('lowpass', 900)
    low.connect(master)
    for (const freq of [150, 156]) {
      tone(
        {
          wave: 'square',
          freq,
          slideTo: freq * 0.7,
          at,
          duration: 0.5,
          volume: 0.16,
        },
        low,
      )
    }
    return 0.4
  }

  /**
   * The crowd's disappointed "oooo": many voices at different pitches swell,
   * rise a touch and sag, shaped into an "oo" vowel by two formant filters.
   */
  const groan = (at: number) => {
    const duration = 1.7
    const vowel = ctx.createGain()
    const low = filter('lowpass', 1400)
    vowel.connect(filter('bandpass', 330, 4)).connect(low)
    vowel.connect(filter('bandpass', 760, 5)).connect(low)
    low.connect(master)
    for (let i = 0; i < CROWD_VOICES; i++) {
      // Spread from deep to high voices; detune each a little so they don't beat.
      const base = 125 + (i * 150) / CROWD_VOICES + ((i * 37) % 11)
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(base, at)
      osc.frequency.linearRampToValueAtTime(base * 1.07, at + 0.4)
      osc.frequency.exponentialRampToValueAtTime(base * 0.78, at + duration)
      const voiceStart = at + (i % 3) * 0.04
      osc.connect(envelope(voiceStart, duration, 0.11, 0.3)).connect(vowel)
      osc.start(at)
      osc.stop(at + duration + 0.05)
      track(osc, at + duration + 0.05)
    }
    // A little breath so it sounds like people, not an organ.
    noise(at, duration)
      .connect(filter('bandpass', 420, 2))
      .connect(envelope(at, duration, 0.06, 0.3))
      .connect(master)
    return 1.5
  }

  /** Two close, low notes pulsing: someone's about to try a steal. */
  const tension = (at: number) => {
    const duration = 1.8
    const low = filter('lowpass', 650)
    const pulse = ctx.createGain()
    pulse.gain.setValueAtTime(1, at)
    for (let t = 0; t < duration; t += 0.15) {
      pulse.gain.setValueAtTime(1, at + t)
      pulse.gain.setValueAtTime(0.35, at + t + 0.08)
    }
    low.connect(pulse).connect(master)
    for (const freq of [110, 116.5]) {
      tone(
        { wave: 'sawtooth', freq, at, duration, volume: 0.14, attack: 0.4 },
        low,
      )
    }
    return 1.6
  }

  /** A short brassy pickup into a held major chord. */
  const fanfare = (at: number) => {
    const brass = filter('lowpass', 2400)
    brass.connect(master)
    const pickup = [392, 523.25, 659.25]
    pickup.forEach((freq, i) =>
      tone(
        {
          wave: 'sawtooth',
          freq,
          at: at + i * 0.12,
          duration: 0.14,
          volume: 0.12,
        },
        brass,
      ),
    )
    const chordAt = at + pickup.length * 0.12
    for (const freq of [523.25, 659.25, 784, 1046.5]) {
      tone(
        {
          wave: 'sawtooth',
          freq,
          at: chordAt,
          duration: 0.9,
          volume: 0.09,
          attack: 0.03,
        },
        brass,
      )
    }
    return 1.3
  }

  /** The game is won: the chord again, higher, with a cascade of sparkles. */
  const victory = (at: number) => {
    const brass = filter('lowpass', 3000)
    brass.connect(master)
    for (const freq of [784, 987.8, 1174.7, 1568]) {
      tone(
        {
          wave: 'sawtooth',
          freq,
          at,
          duration: 1.4,
          volume: 0.08,
          attack: 0.05,
        },
        brass,
      )
    }
    for (let i = 0; i < 8; i++) {
      const freq = 1568 * 2 ** ((i % 4) / 4 + Math.floor(i / 4))
      tone({
        wave: 'sine',
        freq,
        at: at + 0.1 + i * 0.09,
        duration: 0.3,
        volume: 0.06,
      })
    }
    return 1.6
  }

  /** "Dn-dn": two quick, low buzzer hits. That answer's taken, give another. */
  const tryAgain = (at: number) => {
    const low = filter('lowpass', 1100)
    low.connect(master)
    for (const offset of [0, 0.15]) {
      // Two slightly detuned square waves per hit make it a buzz, not a beep.
      for (const freq of [196, 203]) {
        tone(
          {
            wave: 'square',
            freq,
            at: at + offset,
            duration: 0.1,
            volume: 0.15,
          },
          low,
        )
      }
    }
    return 0.35
  }

  /** A dry woodblock click for the clock's last seconds. */
  const tick = (at: number) => {
    const band = filter('bandpass', TICK_PITCH, 6)
    band.connect(master)
    tone(
      { wave: 'triangle', freq: TICK_PITCH, at, duration: 0.05, volume: 0.3 },
      band,
    )
    return 0.05
  }

  /** Time's up: a held two-note horn, a minor second apart so it grates. */
  const timeUp = (at: number) => {
    const horn = filter('lowpass', 1600)
    horn.connect(master)
    for (const freq of [TIME_UP_PITCH, TIME_UP_PITCH * 1.06]) {
      tone(
        {
          wave: 'sawtooth',
          freq,
          at,
          duration: 1.1,
          volume: 0.13,
          attack: 0.02,
        },
        horn,
      )
    }
    return 1
  }

  /** Short of the target: three notes falling, the last one sagging. */
  const fall = (at: number) => {
    const notes = [392, 370, 349.2]
    notes.forEach((freq, i) =>
      tone({
        wave: 'triangle',
        freq,
        at: at + i * 0.32,
        duration: i === notes.length - 1 ? 0.9 : 0.3,
        volume: 0.2,
        slideTo: i === notes.length - 1 ? freq * 0.9 : undefined,
      }),
    )
    return 1.4
  }

  const sounds: Record<SoundNameId, (at: number) => number> = {
    [SoundName.FLIP]: flip,
    [SoundName.CHIME]: chime,
    [SoundName.BUZZ]: buzz,
    [SoundName.GROAN]: groan,
    [SoundName.TENSION]: tension,
    [SoundName.FANFARE]: fanfare,
    [SoundName.VICTORY]: victory,
    [SoundName.TRY_AGAIN]: tryAgain,
    [SoundName.TICK]: tick,
    [SoundName.TIME_UP]: timeUp,
    [SoundName.FALL]: fall,
  }

  const SEQUENCES: Record<BoardCue['type'], SoundNameId[]> = {
    [Cue.CORRECT]: [SoundName.FLIP, SoundName.CHIME],
    [Cue.SHOW]: [SoundName.FLIP],
    [Cue.STRIKE]: [SoundName.BUZZ, SoundName.GROAN],
    [Cue.STEAL]: [SoundName.TENSION],
    [Cue.ROUND_WIN]: [SoundName.FANFARE],
    [Cue.GAME_WIN]: [SoundName.FANFARE, SoundName.VICTORY],
    [Cue.POINTS]: [SoundName.CHIME],
    [Cue.NO_POINTS]: [SoundName.BUZZ, SoundName.GROAN],
    [Cue.TRY_AGAIN]: [SoundName.TRY_AGAIN],
    [Cue.TICK]: [SoundName.TICK],
    [Cue.TIME_UP]: [SoundName.TIME_UP],
    [Cue.BONUS_MISS]: [SoundName.FALL],
  }

  return {
    play(cues) {
      const now = ctx.currentTime
      scheduled = scheduled.filter((s) => s.endAt > now)
      let at = Math.max(now + START_DELAY, busyUntil)
      for (const cue of cues) {
        for (const name of SEQUENCES[cue.type]) {
          onSound(name, at)
          at += sounds[name](at)
        }
      }
      busyUntil = at
    },
    stop() {
      for (const { node } of scheduled) {
        try {
          node.stop(ctx.currentTime)
        } catch {
          // Already stopped: nothing to cut off.
        }
      }
      scheduled = []
      busyUntil = 0
    },
  }
}
