/** How large an answer's text is drawn on its tile; longer answers step down. */
export const TileTextSize = {
  REGULAR: 'regular',
  LONG: 'long',
  LONGEST: 'longest',
} as const
export type TileTextSizeId = (typeof TileTextSize)[keyof typeof TileTextSize]

/** Character counts past which an answer drops a size (fits two lines on a tile). */
const LONG_FROM = 16
const LONGEST_FROM = 28

export function tileTextSize(text: string): TileTextSizeId {
  if (text.length >= LONGEST_FROM) return TileTextSize.LONGEST
  if (text.length >= LONG_FROM) return TileTextSize.LONG
  return TileTextSize.REGULAR
}
