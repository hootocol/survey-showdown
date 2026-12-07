/** Test helper: a stand-in AudioContext that records every source it starts. */
import type { SoundContext } from './sounds'

export interface StartedSource {
  kind: 'oscillator' | 'noise'
  wave?: OscillatorType
  /** An oscillator's starting pitch (Hz). */
  freq?: number
  at: number
  /** Every time passed to stop(); the earliest is when it actually stops. */
  stops: number[]
}

/** A stand-in AudioContext that records every source started, stopped and when. */
export function fakeAudioContext(now = 10) {
  const started: StartedSource[] = []
  const lifecycle = { created: 0, closed: 0 }
  const param = () => ({
    value: 0,
    setValueAtTime(_value: number, _at?: number) {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
  })
  const node = () => ({ connect: (target: unknown) => target })
  const source = (
    kind: StartedSource['kind'],
    wave?: () => OscillatorType,
    freq?: () => number,
  ) => {
    let record: StartedSource | null = null
    return {
      start: (at: number) => {
        record = { kind, wave: wave?.(), freq: freq?.(), at, stops: [] }
        started.push(record)
      },
      stop: (at: number) => record?.stops.push(at),
    }
  }
  const ctx = {
    currentTime: now,
    sampleRate: 8000,
    destination: node(),
    createGain: () => ({ ...node(), gain: param() }),
    createBiquadFilter: () => ({
      ...node(),
      type: 'lowpass',
      frequency: param(),
      Q: param(),
    }),
    createDynamicsCompressor: () => node(),
    createOscillator: () => {
      const frequency = { ...param(), first: 0 }
      // Remember the first pitch set: the tone's starting frequency.
      frequency.setValueAtTime = (value: number) => {
        frequency.first ||= value
      }
      const osc: Record<string, unknown> & { type: OscillatorType } = {
        ...node(),
        type: 'sine',
        frequency,
      }
      return Object.assign(
        osc,
        source(
          'oscillator',
          () => osc.type,
          () => frequency.first,
        ),
      )
    },
    createBuffer: (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }),
    createBufferSource: () => ({ ...node(), buffer: null, ...source('noise') }),
  }
  return {
    ctx: ctx as unknown as SoundContext,
    started,
    lifecycle,
    /** When a source actually stops: the earliest stop() it was given. */
    stopsAt: (s: StartedSource) => Math.min(...s.stops),
    /** The same fake, shaped as a browser AudioContext class for `vi.stubGlobal`. */
    AudioContextClass: class {
      constructor() {
        lifecycle.created++
        return Object.assign(ctx, {
          state: 'running',
          resume: async () => {},
          suspend: async () => {},
          close: async () => {
            lifecycle.closed++
          },
        })
      }
    },
  }
}
