import type { TeamId } from '../engine/types'
import { Team } from '../engine/types'
import { STORAGE_KEYS } from '../storage'

/**
 * The two-mic face-off, saved when a mic check passes (PLAN Phase 9): the
 * input it passed on (null: the default) and whether mic 1 came in on the
 * right channel.
 */
export interface TwoMics {
  deviceId: string | null
  swapped: boolean
}

const isTwoMics = (value: unknown): value is TwoMics =>
  typeof value === 'object' &&
  value !== null &&
  'deviceId' in value &&
  'swapped' in value &&
  (value.deviceId === null || typeof value.deviceId === 'string') &&
  typeof value.swapped === 'boolean'

/** The saved setting; null (off) if none, or it can't be read. */
export function readTwoMics(storage: Pick<Storage, 'getItem'>): TwoMics | null {
  try {
    const saved: unknown = JSON.parse(
      storage.getItem(STORAGE_KEYS.TWO_MICS) ?? 'null',
    )
    return isTwoMics(saved)
      ? { deviceId: saved.deviceId, swapped: saved.swapped }
      : null
  } catch {
    return null
  }
}

export function saveTwoMics(
  storage: Pick<Storage, 'setItem'>,
  mics: TwoMics,
): void {
  storage.setItem(STORAGE_KEYS.TWO_MICS, JSON.stringify(mics))
}

export function clearTwoMics(storage: Pick<Storage, 'removeItem'>): void {
  storage.removeItem(STORAGE_KEYS.TWO_MICS)
}

/** The family a channel belongs to: mic 1 is family 1's. */
export const channelTeam = (mics: TwoMics, channel: 0 | 1): TeamId =>
  (channel === 0) !== mics.swapped ? Team.A : Team.B
