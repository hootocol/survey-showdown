// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserAudio } from './stereoInput'

/** Chrome's audio, faked: records what the input asks of it. */
function fakeBrowser(channelCount: number | undefined) {
  const track = {
    label: 'DJI Mic',
    stop: vi.fn(),
    getSettings: () => ({ channelCount }),
  }
  const stream = { getAudioTracks: () => [track], getTracks: () => [track] }
  const getUserMedia = vi.fn(async () => stream)
  const connections: [string, number | undefined][] = []
  const analysers: { fftSize: number; level: number }[] = []
  const context = {
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createChannelSplitter: (n: number) => ({
      n,
      connect: (to: { name: string }, output?: number) =>
        connections.push([to.name, output]),
    }),
    createMediaStreamSource: () => ({
      connect: (to: { n: number }) =>
        connections.push([`splitter${to.n}`, undefined]),
    }),
    createAnalyser: () => {
      const analyser = {
        name: `analyser${analysers.length}`,
        fftSize: 0,
        level: analysers.length === 0 ? 0.5 : 0.25,
        getFloatTimeDomainData(samples: Float32Array) {
          samples.fill(analyser.level)
        },
      }
      analysers.push(analyser)
      return analyser
    },
  }
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  vi.stubGlobal(
    'AudioContext',
    vi.fn(function AudioContext() {
      return context
    }),
  )
  return { getUserMedia, connections, context, track }
}

afterEach(() => vi.unstubAllGlobals())

describe('the stereo input (PLAN Phase 9)', () => {
  it('asks Chrome for raw stereo: its processing can mix the mics to one', async () => {
    const browser = fakeBrowser(2)
    await browserAudio.open('d1')
    expect(browser.getUserMedia).toHaveBeenCalledWith({
      audio: {
        deviceId: { exact: 'd1' },
        channelCount: { ideal: 2 },
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    })
  })

  it('reads the left and right channels apart, with the audio running', async () => {
    const browser = fakeBrowser(2)
    const input = await browserAudio.open(undefined)
    expect(browser.connections).toEqual([
      ['splitter2', undefined],
      ['analyser0', 0],
      ['analyser1', 1],
    ])
    expect(browser.context.resume).toHaveBeenCalled()
    const [left, right] = input.read()
    expect(left).toBeCloseTo(0.5)
    expect(right).toBeCloseTo(0.25)
    expect(input.channels).toBe(2)
    expect(input.label).toBe('DJI Mic')
  })

  it('reports the channels Chrome gets, taking two when it does not say', async () => {
    fakeBrowser(1)
    expect((await browserAudio.open(undefined)).channels).toBe(1)
    fakeBrowser(undefined)
    expect((await browserAudio.open(undefined)).channels).toBe(2)
  })

  it('lets go of the mic', async () => {
    const browser = fakeBrowser(2)
    const input = await browserAudio.open(undefined)
    input.stop()
    expect(browser.track.stop).toHaveBeenCalled()
    expect(browser.context.close).toHaveBeenCalled()
  })
})
