import { GAME_TITLE } from '../../app/brand'
import type { ReactNode } from 'react'
import type { ThemeId } from '../../settings/theme'
import { THEME_ART } from './themeArt'

const MARQUEE_BULBS = 40

/** Oval title marquee ringed with bulbs, topped by the theme's garland and piece. */
export function Marquee({
  theme,
  children,
}: {
  theme: ThemeId
  children?: ReactNode
}) {
  const art = THEME_ART[theme]
  return (
    <div className="marquee">
      {art && (
        <div className="marquee__topper" aria-hidden="true">
          <div className="marquee__garland" />
          <art.Topper />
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
