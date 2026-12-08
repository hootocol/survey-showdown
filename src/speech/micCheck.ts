/**
 * The Mic check (PLAN Phase 9): does this room's two-mic setup let the game
 * tell the two face-off players apart? One person talks into mic 1, then into
 * mic 2. Each step measures how far below the talking mic's channel the other
 * channel stays: the separation.
 */

/** How often the levels are read, in the check and the face-off. */
export const FRAME_MS = 50

/** One moment's level on the left and right channels (0 to 1). */
export type Frame = [left: number, right: number]

/** Quieter than this on both channels is the room between words, not talking. */
export const TALKING_LEVEL = 0.02
/** A step needs this many talking frames (about 3/4 of a second) to count. */
export const MIN_TALKING_FRAMES = 15
/**
 * Quieter than this is a channel with nothing on it (a mic switched off sends
 * digital zeros), not a well-separated mic: about -80 dB.
 */
export const SILENT_LEVEL = 1e-4
/** Closer than this, both channels carry the same sound. */
export const SAME_SOUND_DB = 3
/** The other mic must be at least this far down to call who spoke first. */
export const GOOD_SEPARATION_DB = 10

export const CheckVerdict = {
  ONE_CHANNEL: 'one-channel',
  NOT_HEARD: 'not-heard',
  SAME_SOUND: 'same-sound',
  OTHER_OFF: 'other-off',
  TOO_CLOSE: 'too-close',
  GOOD: 'good',
} as const
export type CheckVerdict = (typeof CheckVerdict)[keyof typeof CheckVerdict]

/** What one step heard: the talking mic's channel, null if nobody was heard. */
export interface StepResult {
  channel: 0 | 1 | null
  separationDb: number
  /** The other channel had nothing on it: its mic was off, so no bleed was measured. */
  otherSilent: boolean
}

export interface CheckResult {
  verdict: CheckVerdict
  /** The weaker step's separation: the one that decides. */
  separationDb: number
  /** Mic 1 came in on the right channel. */
  swapped: boolean
  /** The mic (1 or 2) the verdict is about: not heard, or switched off. */
  mic: number | null
}

/** A block of samples' level: the root mean square. */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (const sample of samples) sum += sample * sample
  return Math.sqrt(sum / samples.length)
}

// Floored at SILENT_LEVEL, so a silent channel reads 60-odd dB, not infinity.
const decibels = (louder: number, quieter: number) =>
  20 *
  Math.log10(Math.max(louder, SILENT_LEVEL) / Math.max(quieter, SILENT_LEVEL))

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/** What one step heard, from the frames while that mic's person talked. */
export function measureStep(frames: Frame[]): StepResult {
  const talking = frames.filter(([l, r]) => Math.max(l, r) >= TALKING_LEVEL)
  if (talking.length < MIN_TALKING_FRAMES) {
    return { channel: null, separationDb: 0, otherSilent: false }
  }
  // Left minus right, frame by frame; the typical frame decides, so a cough
  // into the other mic doesn't.
  const leftOverRight = median(talking.map(([l, r]) => decibels(l, r)))
  return {
    channel: leftOverRight >= 0 ? 0 : 1,
    separationDb: Math.abs(leftOverRight),
    otherSilent: median(talking.map(([l, r]) => Math.min(l, r))) < SILENT_LEVEL,
  }
}

/** The verdict on both steps, given how many channels Chrome gets. */
export function judgeCheck(
  channels: number,
  [first, second]: [StepResult, StepResult],
): CheckResult {
  const separationDb = Math.min(first.separationDb, second.separationDb)
  const result = (verdict: CheckVerdict, mic: number | null = null) => ({
    verdict,
    separationDb,
    swapped: first.channel === 1,
    mic,
  })
  if (channels < 2) return result(CheckVerdict.ONE_CHANNEL)
  if (first.channel === null) return result(CheckVerdict.NOT_HEARD, 1)
  if (second.channel === null) return result(CheckVerdict.NOT_HEARD, 2)
  // Both mics on one channel: a mono receiver, or one mic recorded twice.
  if (first.channel === second.channel) return result(CheckVerdict.SAME_SOUND)
  // Mic 1's step measures mic 2's bleed, and mic 2's step mic 1's.
  if (first.otherSilent) return result(CheckVerdict.OTHER_OFF, 2)
  if (second.otherSilent) return result(CheckVerdict.OTHER_OFF, 1)
  if (separationDb < SAME_SOUND_DB) return result(CheckVerdict.SAME_SOUND)
  return result(
    separationDb >= GOOD_SEPARATION_DB
      ? CheckVerdict.GOOD
      : CheckVerdict.TOO_CLOSE,
  )
}

/** In the face-off, a player's own channel is at least this much louder. */
export const BUZZ_MARGIN_DB = 6
/** For this many frames in a row (about a tenth of a second): not a click. */
export const BUZZ_FRAMES = 2

/**
 * The two-mic face-off's buzzer: fed a frame at a time, it names the channel
 * whose player started talking first, once that channel has been clearly the
 * louder for BUZZ_FRAMES frames in a row; null until then.
 */
export function buzzDetector(): (frame: Frame) => 0 | 1 | null {
  let channel: 0 | 1 | null = null
  let frames = 0
  return ([left, right]) => {
    const talking = Math.max(left, right) >= TALKING_LEVEL
    const apart = decibels(Math.max(left, right), Math.min(left, right))
    const louder = left >= right ? 0 : 1
    if (!talking || apart < BUZZ_MARGIN_DB) {
      channel = null
      return null
    }
    frames = louder === channel ? frames + 1 : 1
    channel = louder
    return frames >= BUZZ_FRAMES ? channel : null
  }
}
