import type { BoardView } from '../engine/boardView'
import type { ThemeId } from '../settings/theme'

/** The one BroadcastChannel name shared by the host console and the board window. */
export const SYNC_CHANNEL_NAME = 'survey-showdown'

/** Everything the TV board needs to draw itself. */
export interface BoardSnapshot {
  view: BoardView
  theme: ThemeId
}

const SyncMessageType = {
  BOARD_READY: 'boardReady',
  BOARD_STATE: 'boardState',
} as const

type SyncMessage =
  | { type: typeof SyncMessageType.BOARD_READY }
  | { type: typeof SyncMessageType.BOARD_STATE; snapshot: BoardSnapshot }

type Channel = Pick<
  BroadcastChannel,
  'postMessage' | 'addEventListener' | 'removeEventListener' | 'close'
>

export interface HostSync {
  publish(snapshot: BoardSnapshot): void
  close(): void
}

/**
 * Host side: pushes every change to the board, and answers a newly opened board
 * window with the latest snapshot, if one has been published.
 */
export function createHostSync(
  channel: Channel,
  getSnapshot: () => BoardSnapshot | null,
): HostSync {
  const send = (snapshot: BoardSnapshot) =>
    channel.postMessage({
      type: SyncMessageType.BOARD_STATE,
      snapshot,
    } satisfies SyncMessage)

  const onMessage = (event: MessageEvent) => {
    if (messageType(event.data) !== SyncMessageType.BOARD_READY) return
    const snapshot = getSnapshot()
    if (snapshot) send(snapshot)
  }
  channel.addEventListener('message', onMessage)

  return {
    publish: send,
    close() {
      channel.removeEventListener('message', onMessage)
      channel.close()
    },
  }
}

/** Board side: announces itself, then hands every snapshot it receives to `onSnapshot`. */
export function createBoardSync(
  channel: Channel,
  onSnapshot: (snapshot: BoardSnapshot) => void,
): { close(): void } {
  const onMessage = (event: MessageEvent) => {
    const data = event.data as Partial<
      Extract<SyncMessage, { snapshot: unknown }>
    >
    if (messageType(data) !== SyncMessageType.BOARD_STATE || !data.snapshot) {
      return
    }
    onSnapshot(data.snapshot)
  }
  channel.addEventListener('message', onMessage)
  channel.postMessage({
    type: SyncMessageType.BOARD_READY,
  } satisfies SyncMessage)

  return {
    close() {
      channel.removeEventListener('message', onMessage)
      channel.close()
    },
  }
}

function messageType(data: unknown): unknown {
  return typeof data === 'object' && data !== null
    ? (data as { type?: unknown }).type
    : undefined
}
