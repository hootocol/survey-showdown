import type { BoardStatus } from '../../sync/boardSync'
import { BoardControl, FULL_SCREEN_KEY, OPEN_BOARD } from '../board/controls'

/** What has to be ready before a game night starts (D43). */
export const ReadyCheck = {
  BOARD: 'board',
  FULLSCREEN: 'fullscreen',
  SOUND: 'sound',
  MIC: 'mic',
} as const
export type ReadyCheckId = (typeof ReadyCheck)[keyof typeof ReadyCheck]

export interface Check {
  id: ReadyCheckId
  label: string
  ok: boolean
  /** How to put it right; null once it's ready. */
  fix: string | null
  /** The game plays without it (the host clicks answers instead of the mic). */
  optional: boolean
}

export interface Readiness {
  /** The board window's own report; null while no board window is open. */
  board: BoardStatus | null
  hasKey: boolean
  /** The browser can turn speech into words (Chrome, Edge). */
  speech: boolean
}

const check = (
  id: ReadyCheckId,
  label: string,
  ok: boolean,
  fix: string,
  optional = false,
): Check => ({ id, label, ok, fix: ok ? null : fix, optional })

export function readyChecks({ board, hasKey, speech }: Readiness): Check[] {
  return [
    check(
      ReadyCheck.BOARD,
      'Board window open',
      board !== null,
      `Click ${OPEN_BOARD}, then drag it onto the TV.`,
    ),
    check(
      ReadyCheck.FULLSCREEN,
      'Board full screen',
      board?.fullscreen ?? false,
      `On the TV, click ${BoardControl.FULL_SCREEN} on the board, or press ${FULL_SCREEN_KEY.toUpperCase()}.`,
    ),
    check(
      ReadyCheck.SOUND,
      'Sound on',
      board?.soundOn ?? false,
      `Click ${BoardControl.SOUND_ON} in the board window (${BoardControl.FULL_SCREEN} turns it on too).`,
    ),
    check(
      ReadyCheck.MIC,
      'Mic ready',
      hasKey && speech,
      speech
        ? 'Add your Claude key in Settings to use the mic. Without it you click the answers.'
        : 'The mic needs Chrome or Edge. In this browser you click the answers.',
      true,
    ),
  ]
}
