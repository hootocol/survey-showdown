import { GOOD_SEPARATION_DB } from '../../speech/micCheck'

export { FRAME_MS } from '../../speech/micCheck'

/** How long each mic is recorded. */
export const STEP_SECONDS = 4

const db = (value: number) => Math.round(value)

/** A DOMException's name (not always an Error in every browser), or ''. */
const errorName = (error: unknown) =>
  typeof error === 'object' && error !== null && 'name' in error
    ? String(error.name)
    : ''

/** Why Chrome couldn't open the mic, by the error's name. */
const OPEN_ERRORS: Record<string, string> = {
  NotAllowedError:
    "it wasn't allowed. Click the mic icon in the address bar to allow it, then start again.",
  NotFoundError: 'no mic was found. Plug in the receiver, then start again.',
  NotReadableError:
    'another app is using it. Close that app, then start again.',
  OverconstrainedError:
    'the input picked has gone. Start again to pick another.',
  default:
    'something went wrong. Check the receiver is plugged in, then start again.',
}

export const MicCheckMessage = {
  SAME_SOUND:
    "Both mics came in on the same channel, or both channels carry the same sound. Set the receiver to stereo mode (not mono or safety track). A computer's 3.5 mm mic jack is usually mono, even with a stereo cable: connect the receiver by USB instead. Then record each mic once and check again.",
  ONE_CHANNEL:
    "Chrome gets only one channel from this input. A computer's 3.5 mm mic jack is usually mono: connect the receiver by USB instead (or through a USB audio interface with a stereo input), set it to stereo mode, pick it as the input, then check again.",
  SWAPPED:
    'Mic 1 comes in on the right channel and mic 2 on the left: fine, as long as they stay that way.',
  good: (separation: number) =>
    `Good enough: each mic picks up the other player ${db(separation)} dB quieter, so the game can tell who spoke first.`,
  ON: 'The two-mic face-off is on: it listens on both mics and lights up whoever answers first.',
  OFF_AFTER_FAIL: 'The two-mic face-off is off until a check passes.',
  tooClose: (separation: number) =>
    `Not enough separation: each mic picks up the other player only ${db(separation)} dB quieter, and the game needs ${GOOD_SEPARATION_DB}. Move the players further apart, or turn each mic away from the other player, then check again.`,
  notHeard: (mic: number) =>
    `Mic ${mic} wasn't heard. Check it's on and talk into it for the whole ${STEP_SECONDS} seconds, then record it again.`,
  otherOff: (mic: number) =>
    `Mic ${mic} was silent: keep both mics on for the whole check, since it measures how much each picks up of the other player. Then record both again.`,
  heard: (mic: number, channel: 0 | 1) =>
    `Mic ${mic}: heard, on the ${channel === 0 ? 'left' : 'right'} channel.`,
  listeningTo: (label: string, channels: number) =>
    `Hearing: ${label || 'the default mic'}, ${channels === 1 ? 'one channel only. It needs two: connect the receiver by USB, in stereo mode' : `${channels} channels`}. You won't hear anything: watch the meters.`,
  cantOpen: (error: unknown) =>
    `Chrome couldn't open the mic: ${OPEN_ERRORS[errorName(error)] ?? OPEN_ERRORS.default}`,
} as const
