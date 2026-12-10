import { STORAGE_KEYS } from '../storage'

/**
 * The two-mic face-off, saved when a mic check passes (PLAN Phase 9): the
 * input it passed on (null: the default). Which mic is whose is settled at
 * each face-off, by the lock-in (D47).
 */
export interface TwoMics {
  deviceId: string | null
}

const isTwoMics = (value: unknown): value is TwoMics =>
  typeof value === 'object' &&
  value !== null &&
  'deviceId' in value &&
  (value.deviceId === null || typeof value.deviceId === 'string')

/** The saved setting; null (off) if none, or it can't be read. */
export function readTwoMics(storage: Pick<Storage, 'getItem'>): TwoMics | null {
  try {
    const saved: unknown = JSON.parse(
      storage.getItem(STORAGE_KEYS.TWO_MICS) ?? 'null',
    )
    return isTwoMics(saved) ? { deviceId: saved.deviceId } : null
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
