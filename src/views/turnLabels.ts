import type { TurnRoleId } from '../engine/engine'
import { TurnRole } from '../engine/engine'

/** What the host console and the board say about whose turn it is. */
export const TURN_LABELS: Record<TurnRoleId, string | null> = {
  [TurnRole.FACEOFF]: 'Face-off',
  [TurnRole.ANSWERING]: 'Answering',
  [TurnRole.DECIDING]: 'Play or pass?',
  [TurnRole.PLAYING]: 'Playing',
  [TurnRole.STEALING]: 'Steal!',
  [TurnRole.WAITING]: null,
}
