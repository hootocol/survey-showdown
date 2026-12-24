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
  | 'createWaveShaper'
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
  INTRO: 'intro',
  STING: 'sting',
  BEEP: 'beep',
} as const
export type SoundNameId = (typeof SoundName)[keyof typeof SoundName]

/** The clock's tick and time-up horn pitches (Hz). */
export const TICK_PITCH = 1800
export const TIME_UP_PITCH = 220
/** A phone buzzing in (D50): two bright blips, this and a fifth above. */
export const BUZZER_PITCH = 1175

/** How many voices make up the crowd's "oooo". */
export const CROWD_VOICES = 10

/** A short pause so the first sound never starts in the past. */
const START_DELAY = 0.03

/** A MIDI note number's pitch (Hz): 69 is A 440. */
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
/** The intro's eighth note (s): about 165 beats a minute. */
const INTRO_STEP = 0.18
const STEPS_PER_BAR = 8
/** The intro's chords, one bar each (an original I–vi–IV–V in D): root as MIDI. */
const INTRO_BARS = [
  { root: 62, third: 4 }, // D
  { root: 59, third: 3 }, // B minor
  { root: 55, third: 4 }, // G
  { root: 57, third: 4 }, // A
]
/** The lead's arpeggio over a chord, in semitones above the root's octave. */
const leadPattern = (third: number) => [0, third, 7, 12, 7, 12 + third, 12, 7]
/** The last bar's lead climbs instead, into the final chord. */
const LEAD_CLIMB = [0, 4, 7, 12, 16, 19, 22, 24]
/** Brass stabs fall on these eighths of each bar: 3 + 3 + 2, so it pushes. */
const STAB_STEPS = new Set([0, 3, 6])
/** How long the final chord rings (s). */
const INTRO_FINISH = 1.4
/** The mix runs hot into the saturator, then the compressor holds it in (user: "bolder"). */
const MASTER_VOLUME = 1.1
/** Make-up gain after the compressor: brings its held-down peaks back near full scale. */
const OUTPUT_VOLUME = 1.35
/** How hard the saturator bites: higher is grittier. */
const DRIVE = 2.2

/** A soft-clipping curve (tanh): adds grit and loudness without harsh clipping. */
function driveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    curve[i] = Math.tanh(amount * x) / Math.tanh(amount)
  }
  return curve
}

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
  // The intro tune's sources: anything that happens on the board cuts them off.
  let music: Scheduled[] = []
  let musicFrom = 0
  let composing = false
  // When the last queued sound finishes; the next batch starts after it.
  let busyUntil = 0
  const track = (node: AudioScheduledSourceNode, endAt: number) => {
    ;(composing ? music : scheduled).push({ node, endAt })
  }
  const stopAll = (sources: Scheduled[]) => {
    for (const { node } of sources) {
      try {
        node.stop(ctx.currentTime)
      } catch {
        // Already stopped: nothing to cut off.
      }
    }
  }

  // Mix → saturator → compressor → speakers. The compressor clamps quickly so the
  // louder, grittier mix punches without distorting.
  const master = ctx.createGain()
  master.gain.value = MASTER_VOLUME
  const drive = ctx.createWaveShaper()
  drive.curve = driveCurve(DRIVE)
  drive.oversample = '2x'
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -16
  compressor.knee.value = 6
  compressor.ratio.value = 8
  compressor.attack.value = 0.003
  compressor.release.value = 0.2
  const output = ctx.createGain()
  output.gain.value = OUTPUT_VOLUME
  master.connect(drive)
  drive.connect(compressor).connect(output).connect(ctx.destination)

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

  /** A kick-drum-like thump: a sine diving in pitch. Gives a hit its weight. */
  const thump = (at: number, from = 140, volume = 0.5) =>
    tone({
      wave: 'sine',
      freq: from,
      slideTo: from * 0.4,
      at,
      duration: 0.18,
      volume,
      attack: 0.004,
    })

  // ── Sounds. Each returns how long to wait before the next one starts. ──

  /** A quick filtered-noise swish as the tile turns over. */
  const flip = (at: number) => {
    const band = filter('bandpass', 700, 1.4)
    band.frequency.setValueAtTime(700, at)
    band.frequency.exponentialRampToValueAtTime(2600, at + 0.28)
    noise(at, 0.3)
      .connect(band)
      .connect(envelope(at, 0.3, 0.6, 0.04))
      .connect(master)
    thump(at + 0.04, 120, 0.45)
    return 0.15
  }

  /** A rising three-note mallet arpeggio. */
  const chime = (at: number) => {
    const notes = [1046.5, 1318.5, 1568]
    notes.forEach((freq, i) => {
      const start = at + i * 0.07
      tone({ wave: 'sine', freq, at: start, duration: 0.7, volume: 0.34 })
      // A triangle an octave down gives each note body.
      tone({
        wave: 'triangle',
        freq: freq / 2,
        at: start,
        duration: 0.5,
        volume: 0.14,
      })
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
    const low = filter('lowpass', 1300)
    low.connect(master)
    // Two detuned squares, plus a sawtooth an octave below for weight.
    for (const [wave, freq, volume] of [
      ['square', 150, 0.24],
      ['square', 156, 0.24],
      ['sawtooth', 75, 0.22],
    ] as const) {
      tone({ wave, freq, slideTo: freq * 0.7, at, duration: 0.55, volume }, low)
    }
    thump(at, 110, 0.5)
    return 0.45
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
      osc.connect(envelope(voiceStart, duration, 0.16, 0.25)).connect(vowel)
      osc.start(at)
      osc.stop(at + duration + 0.05)
      track(osc, at + duration + 0.05)
    }
    // A little breath so it sounds like people, not an organ.
    noise(at, duration)
      .connect(filter('bandpass', 420, 2))
      .connect(envelope(at, duration, 0.08, 0.3))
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
      pulse.gain.setValueAtTime(0.15, at + t + 0.08)
    }
    low.connect(pulse).connect(master)
    // Two close saws pulse over a sub note an octave down.
    for (const [freq, volume] of [
      [110, 0.2],
      [116.5, 0.2],
      [55, 0.3],
    ]) {
      tone({ wave: 'sawtooth', freq, at, duration, volume, attack: 0.3 }, low)
    }
    return 1.6
  }

  /** A round opening: a noise-and-saw riser that lands on a stabbed chord. */
  const sting = (at: number) => {
    const rise = 0.45
    const band = filter('bandpass', 400, 1.2)
    band.frequency.setValueAtTime(400, at)
    band.frequency.exponentialRampToValueAtTime(4000, at + rise)
    noise(at, rise)
      .connect(band)
      .connect(envelope(at, rise, 0.4, rise * 0.8))
      .connect(master)
    tone({
      wave: 'sawtooth',
      freq: 146.8,
      slideTo: 587.3,
      at,
      duration: rise,
      volume: 0.12,
      attack: rise * 0.7,
    })
    const hit = at + rise
    thump(hit, 140, 0.55)
    tone({ wave: 'square', freq: 73.4, at: hit, duration: 0.5, volume: 0.2 })
    const brass = filter('lowpass', 2600)
    brass.connect(master)
    // D major, stabbed.
    for (const freq of [293.7, 370, 440, 587.3]) {
      tone(
        { wave: 'sawtooth', freq, at: hit, duration: 0.45, volume: 0.1 },
        brass,
      )
    }
    return rise + 0.5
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
          volume: 0.18,
        },
        brass,
      ),
    )
    const chordAt = at + pickup.length * 0.12
    // The chord lands on a bass note and a thump.
    thump(chordAt, 130, 0.5)
    tone(
      {
        wave: 'square',
        freq: 65.4,
        at: chordAt,
        duration: 0.9,
        volume: 0.16,
        attack: 0.02,
      },
      brass,
    )
    for (const freq of [523.25, 659.25, 784, 1046.5]) {
      tone(
        {
          wave: 'sawtooth',
          freq,
          at: chordAt,
          duration: 0.9,
          volume: 0.13,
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
    thump(at, 130, 0.55)
    tone({ wave: 'sawtooth', freq: 98, at, duration: 1.4, volume: 0.18 }, brass)
    for (const freq of [784, 987.8, 1174.7, 1568]) {
      tone(
        {
          wave: 'sawtooth',
          freq,
          at,
          duration: 1.4,
          volume: 0.12,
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
        volume: 0.09,
      })
    }
    return 1.6
  }

  /** "Dn-dn": two quick, low buzzer hits. That answer's taken, give another. */
  const tryAgain = (at: number) => {
    const low = filter('lowpass', 1100)
    low.connect(master)
    for (const offset of [0, 0.15]) {
      // Two detuned squares per hit make it a buzz, not a beep; a square an
      // octave down gives it weight.
      for (const [freq, volume] of [
        [196, 0.22],
        [203, 0.22],
        [98, 0.22],
      ]) {
        tone(
          { wave: 'square', freq, at: at + offset, duration: 0.1, volume },
          low,
        )
      }
    }
    return 0.35
  }

  /** A phone buzzed in first: two quick, bright blips, rising a fifth. */
  const beep = (at: number) => {
    const band = filter('bandpass', BUZZER_PITCH * 1.25, 1.5)
    band.connect(master)
    for (const [offset, freq] of [
      [0, BUZZER_PITCH],
      [0.09, BUZZER_PITCH * 1.5],
    ]) {
      tone(
        { wave: 'square', freq, at: at + offset, duration: 0.08, volume: 0.25 },
        band,
      )
    }
    return 0.2
  }

  /** A dry woodblock click for the clock's last seconds. */
  const tick = (at: number) => {
    const band = filter('bandpass', TICK_PITCH, 6)
    band.connect(master)
    tone(
      { wave: 'triangle', freq: TICK_PITCH, at, duration: 0.05, volume: 0.5 },
      band,
    )
    return 0.05
  }

  /** Time's up: a held two-note horn, a minor second apart so it grates. */
  const timeUp = (at: number) => {
    const horn = filter('lowpass', 1600)
    horn.connect(master)
    // Two notes a minor second apart grate; the octave below gives it weight.
    for (const freq of [
      TIME_UP_PITCH,
      TIME_UP_PITCH * 1.06,
      TIME_UP_PITCH / 2,
    ]) {
      tone(
        {
          wave: 'sawtooth',
          freq,
          at,
          duration: 1.1,
          volume: 0.2,
          attack: 0.02,
        },
        horn,
      )
    }
    thump(at, 120, 0.5)
    return 1
  }

  /** Short of the target: three notes falling, the last one sagging. */
  const fall = (at: number) => {
    const notes = [392, 370, 349.2]
    notes.forEach((freq, i) => {
      const last = i === notes.length - 1
      const note = {
        at: at + i * 0.32,
        duration: last ? 0.9 : 0.3,
        slideTo: last ? freq * 0.9 : undefined,
      }
      tone({ ...note, wave: 'triangle', freq, volume: 0.3 })
      // Doubled two octaves down, so each step lands heavily.
      tone({ ...note, wave: 'sine', freq: freq / 4, volume: 0.3 })
    })
    return 1.4
  }

  /** A short burst of filtered noise: a hi-hat, snare or cymbal. */
  const hit = (
    at: number,
    duration: number,
    type: BiquadFilterType,
    freq: number,
    volume: number,
  ) => {
    noise(at, duration)
      .connect(filter(type, freq))
      .connect(envelope(at, duration, volume, 0.002))
      .connect(master)
  }

  /**
   * The game's intro: an original, electronic game-show tune. Four bars of synth
   * brass stabs over a bouncing octave bass, an arpeggiated lead and drums, then
   * one big chord with a cymbal.
   */
  const intro = (at: number) => {
    composing = true
    const brass = filter('lowpass', 2400)
    brass.connect(master)
    const bassTone = filter('lowpass', 700)
    bassTone.connect(master)
    const leadTone = filter('lowpass', 3500)
    leadTone.connect(master)

    INTRO_BARS.forEach(({ root, third }, bar) => {
      const last = bar === INTRO_BARS.length - 1
      const lead = last ? LEAD_CLIMB : leadPattern(third)
      for (let step = 0; step < STEPS_PER_BAR; step++) {
        const t = at + (bar * STEPS_PER_BAR + step) * INTRO_STEP
        const note = { at: t, duration: INTRO_STEP * 0.9 }
        // Bass: the root, jumping an octave every eighth.
        tone(
          {
            ...note,
            wave: 'sawtooth',
            freq: hz(root - (step % 2 === 0 ? 24 : 12)),
            volume: 0.2,
            attack: 0.005,
          },
          bassTone,
        )
        tone(
          {
            ...note,
            wave: 'square',
            freq: hz(root + 12 + lead[step]),
            volume: 0.07,
            attack: 0.005,
          },
          leadTone,
        )
        if (STAB_STEPS.has(step)) {
          // Brass: the chord, each note doubled slightly sharp for width.
          for (const interval of [0, third, 7]) {
            for (const detune of [1, 1.006]) {
              tone(
                {
                  at: t,
                  duration: 0.16,
                  wave: 'sawtooth',
                  freq: hz(root + interval) * detune,
                  volume: 0.06,
                  attack: 0.008,
                },
                brass,
              )
            }
          }
        }
        // Drums: a kick on every beat, snare on 2 and 4, hi-hats between.
        if (step % 2 === 0) thump(t, 130, 0.4)
        if (step % 4 === 2) hit(t, 0.12, 'bandpass', 1800, 0.35)
        if (step % 2 === 1) hit(t, 0.04, 'highpass', 7000, 0.15)
      }
    })

    // The finish: a big D major chord, the bass an octave lower, and a cymbal.
    const end = at + INTRO_BARS.length * STEPS_PER_BAR * INTRO_STEP
    const held = { at: end, duration: INTRO_FINISH, attack: 0.01 }
    for (const midi of [62, 66, 69, 74]) {
      for (const detune of [1, 1.006]) {
        tone(
          { ...held, wave: 'sawtooth', freq: hz(midi) * detune, volume: 0.07 },
          brass,
        )
      }
    }
    tone({ ...held, wave: 'square', freq: hz(86), volume: 0.06 }, leadTone)
    tone({ ...held, wave: 'sawtooth', freq: hz(38), volume: 0.25 }, bassTone)
    thump(end, 130, 0.55)
    hit(end, INTRO_FINISH, 'highpass', 5000, 0.3)
    composing = false
    return end + INTRO_FINISH - at
  }

  const sounds: Record<SoundNameId, (at: number) => number> = {
    [SoundName.INTRO]: intro,
    [SoundName.STING]: sting,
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
    [SoundName.BEEP]: beep,
  }

  const SEQUENCES: Record<BoardCue['type'], SoundNameId[]> = {
    [Cue.GAME_START]: [SoundName.INTRO],
    [Cue.ROUND_START]: [SoundName.STING],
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
    [Cue.BUZZED]: [SoundName.BEEP],
  }

  return {
    play(cues) {
      const now = ctx.currentTime
      scheduled = scheduled.filter((s) => s.endAt > now)
      // Anything new on the board cuts the intro short, rather than waiting for it.
      if (music.some((s) => s.endAt > now)) {
        stopAll(music)
        busyUntil = Math.min(busyUntil, musicFrom)
      }
      music = []
      let at = Math.max(now + START_DELAY, busyUntil)
      for (const cue of cues) {
        for (const name of SEQUENCES[cue.type]) {
          if (name === SoundName.INTRO) musicFrom = at
          onSound(name, at)
          at += sounds[name](at)
        }
      }
      busyUntil = at
    },
    stop() {
      stopAll(scheduled)
      stopAll(music)
      scheduled = []
      music = []
      busyUntil = 0
    },
  }
}
