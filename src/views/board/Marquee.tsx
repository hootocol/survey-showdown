import { GAME_TITLE } from '../../app/brand'
import type { ReactNode } from 'react'
import { Bow, Star } from './HolidayDecor'

const MARQUEE_BULBS = 40

/** Oval title marquee ringed with bulbs. The holiday theme adds a star, bow and garland. */
export function Marquee({
  holiday,
  children,
}: {
  holiday: boolean
  children?: ReactNode
}) {
  return (
    <div className="marquee">
      {holiday && (
        <div className="marquee__topper" aria-hidden="true">
          <div className="marquee__garland" />
          <Bow />
          <Star />
        </div>
      )}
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
