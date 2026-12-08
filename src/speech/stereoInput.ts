import type { Frame } from './micCheck'
import { rms } from './micCheck'

/** A stereo mic input, read a frame at a time (the Mic check, PLAN Phase 9). */
export interface StereoInput {
  /** Channels Chrome gets from the input: 1 means no way to tell two mics apart. */
  channels: number
  /** The input's name, as the computer calls it. */
  label: string
  /** Each channel's level now, over the last few hundredths of a second. */
  read: () => Frame
  /** Lets go of the mic. */
  stop: () => void
}

export interface AudioInputOption {
  deviceId: string
  label: string
}

/** The browser's audio, as the Mic check uses it; tests pass their own. */
export interface StereoAudio {
  open: (deviceId: string | undefined) => Promise<StereoInput>
  list: () => Promise<AudioInputOption[]>
}

/** Samples per level reading: about 43 ms at 48 kHz. */
const WINDOW = 2048

/**
 * Opens a mic as raw stereo. Chrome's echo, noise and level processing is
 * turned off: it can mix the channels down to one, or even them out.
 */
async function open(deviceId: string | undefined): Promise<StereoInput> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      channelCount: { ideal: 2 },
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  })
  const [track] = stream.getAudioTracks()
  const context = new AudioContext()
  // Suspended, the analysers would read silence and the check say "not heard".
  await context.resume()
  const splitter = context.createChannelSplitter(2)
  context.createMediaStreamSource(stream).connect(splitter)
  const analysers = [0, 1].map((channel) => {
    const analyser = context.createAnalyser()
    analyser.fftSize = WINDOW
    splitter.connect(analyser, channel)
    return analyser
  })
  const samples = new Float32Array(WINDOW)
  const level = (analyser: AnalyserNode) => {
    analyser.getFloatTimeDomainData(samples)
    return rms(samples)
  }
  return {
    // Unreported, take two: a mono input then shows as both mics on the left.
    channels: track?.getSettings().channelCount ?? 2,
    label: track?.label ?? '',
    read: () => [level(analysers[0]), level(analysers[1])],
    stop: () => {
      for (const t of stream.getTracks()) t.stop()
      void context.close()
    },
  }
}

/** The audio inputs, named once the mic has been allowed. */
async function list(): Promise<AudioInputOption[]> {
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((d) => d.kind === 'audioinput')
    .map((d, i) => ({
      deviceId: d.deviceId,
      label: d.label || `Input ${i + 1}`,
    }))
}

export const browserAudio: StereoAudio = { open, list }
