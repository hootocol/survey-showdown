/** Visual theme for the TV board (PLAN D15). */
export const Theme = {
  CLASSIC: 'classic',
  HOLIDAY: 'holiday',
} as const
export type ThemeId = (typeof Theme)[keyof typeof Theme]

export const THEME_LABELS: Record<ThemeId, string> = {
  [Theme.CLASSIC]: 'Classic',
  [Theme.HOLIDAY]: 'Holiday',
}

export const DEFAULT_THEME: ThemeId = Theme.CLASSIC

const THEME_IDS: readonly unknown[] = Object.values(Theme)

export function isTheme(value: unknown): value is ThemeId {
  return THEME_IDS.includes(value)
}
