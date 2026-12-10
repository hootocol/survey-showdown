import type { BoardView } from '../engine/boardView'
import type { TeamId } from '../engine/types'
import type { ThemeId } from '../settings/theme'

/** The one BroadcastChannel name shared by the host console and the board window. */
export const SYNC_CHANNEL_NAME = 'survey-showdown'

/** The face-off pair locking in their mics, for the TV (D47). */
export interface MicLockView {
  /** The family asked to say its name now; null once both are locked. */
  waitingFor: TeamId | null
  locked: TeamId[]
  /** The face-off question waits until the first pair has locked in. */
  holdQuestion: boolean
}

/** Everything the TV board needs to draw itself. */
export interface BoardSnapshot {
  view: BoardView
  theme: ThemeId
  /** Set while a face-off pair's mics are on (D47). */
  mics?: MicLockView | null
}

/** What the board window tells the host about itself (D43). */
export interface BoardStatus {
  fullscreen: boolean
  soundOn: boolean
}

/** A board window that hasn't been put full screen or had its sound turned on. */
export const NEW_BOARD_STATUS: BoardStatus = {
  fullscreen: false,
  soundOn: false,
}

export const SyncMessageType = {
  BOARD_READY: 'boardReady',
  BOARD_STATE: 'boardState',
  BOARD_STATUS: 'boardStatus',
  STATUS_REQUEST: 'statusRequest',
  BOARD_CLOSED: 'boardClosed',
} as const

type SyncMessage =
  | { type: typeof SyncMessageType.BOARD_READY }
  | { type: typeof SyncMessageType.BOARD_STATE; snapshot: BoardSnapshot }
  | { type: typeof SyncMessageType.BOARD_STATUS; status: BoardStatus }
  | { type: typeof SyncMessageType.STATUS_REQUEST }
  | { type: typeof SyncMessageType.BOARD_CLOSED }

type Channel = Pick<
  BroadcastChannel,
  'postMessage' | 'addEventListener' | 'removeEventListener' | 'close'
>

export interface HostSync {
  publish(snapshot: BoardSnapshot): void
  /** Asks any open board window for its state. */
  requestStatus(): void
  close(): void
}

/**
 * Host side: pushes every change to the board, and answers a newly opened board
 * window with the latest snapshot, if one has been published. `onStatus` hears
 * the board's state as it reports it, and null when the board window closes.
 */
export function createHostSync(
  channel: Channel,
  getSnapshot: () => BoardSnapshot | null,
  onStatus: (status: BoardStatus | null) => void = () => {},
): HostSync {
  const send = (snapshot: BoardSnapshot) =>
    channel.postMessage({
      type: SyncMessageType.BOARD_STATE,
      snapshot,
    } satisfies SyncMessage)

  const onMessage = (event: MessageEvent) => {
    switch (messageType(event.data)) {
      case SyncMessageType.BOARD_READY: {
        const snapshot = getSnapshot()
        if (snapshot) send(snapshot)
        return
      }
      case SyncMessageType.BOARD_STATUS: {
        const status = (event.data as { status?: unknown }).status
        if (isBoardStatus(status)) onStatus(status)
        return
      }
      case SyncMessageType.BOARD_CLOSED:
        onStatus(null)
        // Another board window may still be open: it answers.
        requestStatus()
    }
  }
  const requestStatus = () =>
    channel.postMessage({
      type: SyncMessageType.STATUS_REQUEST,
    } satisfies SyncMessage)
  channel.addEventListener('message', onMessage)
  // A board window already open answers with its state.
  requestStatus()

  return {
    publish: send,
    requestStatus,
    close() {
      channel.removeEventListener('message', onMessage)
      channel.close()
    },
  }
}

export interface BoardSync {
  /** Tells the host the board's state (`getStatus`), e.g. after it changed. */
  sendStatus(): void
  /** Tells the host the board is gone, and stops listening. */
  close(): void
}

/**
 * Board side: announces itself and its state, then hands every snapshot it
 * receives to `onSnapshot`. The host can ask for its state at any time.
 */
export function createBoardSync(
  channel: Channel,
  onSnapshot: (snapshot: BoardSnapshot) => void,
  getStatus: () => BoardStatus = () => NEW_BOARD_STATUS,
): BoardSync {
  const sendStatus = () =>
    channel.postMessage({
      type: SyncMessageType.BOARD_STATUS,
      status: getStatus(),
    } satisfies SyncMessage)

  const onMessage = (event: MessageEvent) => {
    const data = event.data as Partial<
      Extract<SyncMessage, { snapshot: unknown }>
    >
    const type = messageType(data)
    if (type === SyncMessageType.STATUS_REQUEST) {
      sendStatus()
      return
    }
    if (type !== SyncMessageType.BOARD_STATE || !data.snapshot) return
    onSnapshot(data.snapshot)
  }
  channel.addEventListener('message', onMessage)
  channel.postMessage({
    type: SyncMessageType.BOARD_READY,
  } satisfies SyncMessage)
  sendStatus()

  let closed = false
  return {
    sendStatus: () => {
      if (!closed) sendStatus()
    },
    close() {
      // The page going away and the window unmounting both close it.
      if (closed) return
      closed = true
      channel.removeEventListener('message', onMessage)
      channel.postMessage({
        type: SyncMessageType.BOARD_CLOSED,
      } satisfies SyncMessage)
      channel.close()
    },
  }
}

function isBoardStatus(value: unknown): value is BoardStatus {
  const status = value as Partial<BoardStatus> | null
  return (
    typeof status === 'object' &&
    status !== null &&
    typeof status.fullscreen === 'boolean' &&
    typeof status.soundOn === 'boolean'
  )
}

function messageType(data: unknown): unknown {
  return typeof data === 'object' && data !== null
    ? (data as { type?: unknown }).type
    : undefined
}
