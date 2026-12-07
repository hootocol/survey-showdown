import { STORAGE_KEYS } from '../storage'
import { createId, readPack } from './storedPack'
import { SURVEYED_DEFAULT } from './samples/build'
import type { SurveyAnswer, SurveyPack, SurveyQuestion } from './types'
import { MIN_ANSWERS, SurveySource } from './types'

export const NEW_PACK_TITLE = 'New question set'

/**
 * The sets you made or imported (the samples ship with the app and aren't stored).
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

export function blankPack(createdAt: string): SurveyPack {
  return {
    id: createId(),
    title: NEW_PACK_TITLE,
    createdAt,
    source: SurveySource.MANUAL,
    questions: [],
    bonusQuestions: [],
  }
}

export const blankAnswer = (): SurveyAnswer => ({
  id: createId(),
  text: '',
  points: 0,
  aliases: [],
})

export function blankQuestion(): SurveyQuestion {
  return {
    id: createId(),
    text: '',
    surveyed: SURVEYED_DEFAULT,
    source: SurveySource.MANUAL,
    answers: Array.from({ length: MIN_ANSWERS }, blankAnswer),
  }
}

/** An editable copy (of a sample, say) with its own id. */
export function duplicatePack(pack: SurveyPack, createdAt: string): SurveyPack {
  return {
    ...structuredClone(pack),
    id: createId(),
    title: `${pack.title} (copy)`,
    createdAt,
  }
}
