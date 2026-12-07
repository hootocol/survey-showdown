import { describe, expect, it } from 'vitest'
import { TileTextSize, tileTextSize } from './tileText'

describe('tile text size', () => {
  it('keeps short answers at full size', () => {
    expect(tileTextSize('Batteries')).toBe(TileTextSize.REGULAR)
  })

  it('steps down for longer answers so they fit two lines on a tile', () => {
    expect(tileTextSize('Pens that do not work')).toBe(TileTextSize.LONG)
    expect(tileTextSize('Leftover birthday candles and a mystery key')).toBe(
      TileTextSize.LONGEST,
    )
  })
})
