import { GAME_TITLE } from '../../app/brand'
import type { ReactNode } from 'react'
import type { ThemeId } from '../../settings/theme'
import { Theme } from '../../settings/theme'
import { HarvestTopper } from './HarvestDecor'
import { HolidayTopper } from './HolidayDecor'

const MARQUEE_BULBS = 40

/**
 * Oval title marquee ringed with bulbs. The holiday theme tops it with a star,
 * bow and garland; Thanksgiving, with a pumpkin on a garland.
 */
export function Marquee({
  theme,
  children,
}: {
  theme: ThemeId
  children?: ReactNode
}) {
  return (
    <div className="marquee">
      {theme === Theme.HOLIDAY && <HolidayTopper />}
      {theme === Theme.THANKSGIVING && <HarvestTopper />}
      <div className="marquee__oval">
        {Array.from({ length: MARQUEE_BULBS }, (_, i) => {
          const angle = (i / MARQUEE_BULBS) * 2 * Math.PI
          return (
            <span
              key={i}
              className="marquee__bulb"
              aria-hidden="true"
              style={{
                left: `${50 + 50 * Math.cos(angle)}%`,
                top: `${50 + 50 * Math.sin(angle)}%`,
                animationDelay: `${(i % 4) * 0.25}s`,
              }}
            />
          )
        })}
        <h1 className="marquee__title">{GAME_TITLE}</h1>
      </div>
      {children}
    </div>
  )
}
