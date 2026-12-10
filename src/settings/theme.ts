/** Visual theme for the TV board (PLAN D15, D40, D45). */
export const Theme = {
  CLASSIC: 'classic',
  HOLIDAY: 'holiday',
  THANKSGIVING: 'thanksgiving',
  NEW_YEAR: 'new-year',
  INDEPENDENCE_DAY: 'independence-day',
  BEACH: 'beach',
} as const
export type ThemeId = (typeof Theme)[keyof typeof Theme]

export const THEME_LABELS: Record<ThemeId, string> = {
  [Theme.CLASSIC]: 'Classic',
  [Theme.HOLIDAY]: 'Holiday',
  [Theme.THANKSGIVING]: 'Thanksgiving',
  [Theme.NEW_YEAR]: "New Year's",
  [Theme.INDEPENDENCE_DAY]: 'Independence Day',
  [Theme.BEACH]: 'Beach',
}

export const DEFAULT_THEME: ThemeId = Theme.CLASSIC

const THEME_IDS: readonly unknown[] = Object.values(Theme)

export function isTheme(value: unknown): value is ThemeId {
  return THEME_IDS.includes(value)
}
