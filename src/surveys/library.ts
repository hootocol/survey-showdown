import { STORAGE_KEYS } from '../storage'
import { createId, readPack } from './storedPack'
import type { SurveyAnswer, SurveyPack } from './types'

/**
 * Your own sets: made by Claude, or copied from a sample (samples aren't stored).
 * Sets that can't be read are skipped; if any are, the stored text is first copied
 * to a backup key, since the next save would otherwise overwrite it for good.
 */
export function loadLibrary(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
): SurveyPack[] {
  const text = storage.getItem(STORAGE_KEYS.SURVEY_LIBRARY)
  if (text === null) return []
  let packs: SurveyPack[] = []
  let lossless = false
  try {
    const raw: unknown = JSON.parse(text)
    if (Array.isArray(raw)) {
      packs = raw.map(readPack).filter((p): p is SurveyPack => p !== null)
      lossless = packs.length === raw.length
    }
  } catch {
    // Unreadable as a whole: back it up below.
  }
  if (!lossless) {
    try {
      storage.setItem(STORAGE_KEYS.SURVEY_LIBRARY_BACKUP, text)
    } catch {
      // Nowhere to keep a backup; the readable sets still load.
    }
  }
  return packs
}

/** Saves the library; throws if the browser refuses (full or blocked storage). */
export function saveLibrary(
  storage: Pick<Storage, 'setItem'>,
  packs: SurveyPack[],
): void {
  storage.setItem(STORAGE_KEYS.SURVEY_LIBRARY, JSON.stringify(packs))
}

export const blankAnswer = (): SurveyAnswer => ({
  id: createId(),
  text: '',
  points: 0,
  aliases: [],
})

/** An editable copy (of a sample, say) with its own id. */
export function duplicatePack(pack: SurveyPack, createdAt: string): SurveyPack {
  return {
    ...structuredClone(pack),
    id: createId(),
    title: `${pack.title} (copy)`,
    createdAt,
  }
}
