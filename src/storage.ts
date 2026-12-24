/** Every browser-storage key the app uses, in one place. */
export const STORAGE_KEYS = {
  GAME_HISTORY: 'survey-showdown:game-history',
  THEME: 'survey-showdown:theme',
  SURVEY_PACK: 'survey-showdown:survey-pack',
  SURVEY_LIBRARY: 'survey-showdown:survey-library',
  /** What the library held when some of it couldn't be read, kept for recovery. */
  SURVEY_LIBRARY_BACKUP: 'survey-showdown:survey-library-backup',
  /** The host's own Anthropic API key: kept in this browser only, never committed (PLAN §7.4). */
  ANTHROPIC_API_KEY: 'survey-showdown:anthropic-api-key',
  /** Whether Claude's call on a heard answer is accepted without a click (D29). */
  AUTO_ACCEPT: 'survey-showdown:auto-accept',
  /** This host browser's phone-buzzer room and the key that runs it (D50). */
  BUZZER_ROOM: 'survey-showdown:buzzer-room',
  /** On a phone: which family it buzzes for, per room (D50). */
  BUZZER_FAMILY: 'survey-showdown:buzzer-family',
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
