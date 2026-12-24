import type { Judge } from '../../ai/heard'
import type { GameState } from '../../engine/types'

/**
 * Where the game is, for the mic: a call heard at one moment is dropped at
 * another. A buzz-in, or the host's pick of who answers next, doesn't move it
 * on: it comes as the player starts the very answer being heard (D35, D48).
 */
export const micMoment = (state: GameState) =>
  JSON.stringify([
    state.phase,
    state.scores,
    state.round && {
      ...state.round,
      question: state.round.question.id,
      faceoffTurn: null,
      faceoffSteps: null,
    },
  ])

/** Saved values of the auto-accept switch (D29). */
export const AutoAccept = { ON: 'on', OFF: 'off' } as const
export type AutoAccept = (typeof AutoAccept)[keyof typeof AutoAccept]
export const isAutoAccept = (value: unknown): value is AutoAccept =>
  value === AutoAccept.ON || value === AutoAccept.OFF

/** When Claude's code, fetched on first use, can't be fetched. */
export const CLAUDE_LOAD_FAILED =
  "Claude couldn't be reached. Check the internet connection, then reload the page."

export const MicMessage = {
  LISTENING: 'Listening…',
  JUDGING: 'Claude is judging…',
  MOVED_ON: 'The game moved on, so that answer was left out.',
  NOTHING: "Claude didn't catch an answer. Listen again.",
  // A failed load stays failed until the page is reloaded.
  /** Anything else that goes wrong showing Claude's call. */
  FAILED: 'Something went wrong with the mic. Click the answer instead.',
  LOAD_FAILED: CLAUDE_LOAD_FAILED,
} as const

/** Lines of the mic log (with the speech hook's own: SpeechLog). */
export const MicLog = {
  TITLE: 'Mic log',
  NOTHING: 'Claude: no answer caught',
  RECORDED: 'Recorded',
  REFUSED: "The game didn't take it",
  LATE: 'Claude answered after the mic restarted: dropped',
  SAID_BEFORE: 'Said before the last answer was recorded: left out',
  HOST_START: 'Host started the mic',
  HOST_STOP: 'Host stopped the mic',
  claude: (call: string) => `Claude: ${call}`,
} as const

/**
 * A Judge for the host's key. The Claude code is fetched on first use, so the
 * host console loads without it.
 */
export const loadJudge =
  (apiKey: string): Judge =>
  async (input) => {
    const judge = await import('../../ai/judge').catch(() => {
      throw new Error(MicMessage.LOAD_FAILED)
    })
    return judge.judgeWithKey(apiKey, input)
  }
