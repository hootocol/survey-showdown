/** Every browser-storage key the app uses, in one place. */
export const STORAGE_KEYS = {
  GAME_HISTORY: 'survey-showdown:game-history',
  THEME: 'survey-showdown:theme',
  SURVEY_PACK: 'survey-showdown:survey-pack',
} as const

/** Reads a saved choice, falling back when nothing (or something invalid) is saved. */
export function readStored<T extends string>(
  storage: Pick<Storage, 'getItem'>,
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: T,
): T {
  const saved = storage.getItem(key)
  return isValid(saved) ? saved : fallback
}
