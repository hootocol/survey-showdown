/**
 * Original beach stage artwork (PLAN D45), drawn in SVG/CSS: a sunset over the
 * sea behind the board, palm trees framing the top corners, gulls, and a sand
 * floor with surf, a beach ball, a starfish, a sandcastle and a shell.
 * Purely decorative.
 */

import { starPoints } from './svgShapes'

const CORAL = '#ff6f59'
const SUN = '#ffd36b'
const AQUA = '#2fd4c4'

/** Fronds around the crown of a palm: angle (deg) and length. */
const FRONDS = [
  [-170, 46],
  [-140, 52],
  [-105, 40],
  [-60, 48],
  [-25, 54],
  [10, 46],
  [40, 36],
  [150, 38],
] as const

export function BeachDecor() {
  return (
    <div className="stage__decor beach" aria-hidden="true">
      <div className="beach__sun" />
      <svg className="beach__gulls" viewBox="0 0 100 20">
        <path d="M18 10 Q21 6 24 10 Q27 6 30 10" />
        <path d="M30 4 Q32 1.5 34 4 Q36 1.5 38 4" />
        <path d="M68 8 Q71 4 74 8 Q77 4 80 8" />
      </svg>
      <Palm className="beach__palm beach__palm--left" />
      <Palm className="beach__palm beach__palm--right" />
      <svg
        className="beach__foam"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
      >
        <path d="M0 4 Q5 0 10 4 T20 4 T30 4 T40 4 T50 4 T60 4 T70 4 T80 4 T90 4 T100 4 L100 10 L0 10 Z" />
      </svg>
      <div className="decor-props decor-props--left">
        <BeachBall className="beach-ball" />
        <Starfish />
      </div>
      <div className="decor-props decor-props--right">
        <Shell />
        <Sandcastle />
      </div>
    </div>
  )
}

/** Neon palm, sun and wave outlines for the side panels. */
export function BeachIcons() {
  return (
    <div className="panel-icons" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="neon neon--aqua">
        <path d="M56 94 C58 70 56 48 48 30" />
        <path d="M48 30 C38 18 22 18 10 28 M48 30 C40 12 54 4 66 8 M48 30 C60 18 80 22 90 34 M48 30 C30 30 22 42 20 54 M48 30 C64 32 72 44 72 56" />
      </svg>
      <svg viewBox="0 0 100 100" className="neon neon--coral">
        <circle cx="50" cy="50" r="20" />
        {Array.from({ length: 8 }, (_, i) => (
          <line
            key={i}
            x1="50"
            y1="20"
            x2="50"
            y2="8"
            transform={`rotate(${i * 45} 50 50)`}
          />
        ))}
      </svg>
      <svg viewBox="0 0 100 70" className="neon neon--white">
        <path d="M6 56 C22 56 26 30 46 22 C62 16 76 26 74 40 C72 50 60 50 58 42 C56 36 62 32 66 36" />
        <path d="M6 66 C26 60 40 66 56 62 C70 58 82 64 94 60" />
      </svg>
    </div>
  )
}

/** The piece on the title marquee's rope of shells: a beach ball. */
export function BeachTopper() {
  return <BeachBall className="topper-ball" />
}

function Palm({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 200" className={className}>
      <path d="M2 200 C10 150 24 90 46 44" className="beach__trunk" />
      <g className="beach__fronds">
        {FRONDS.map(([angle, length]) => (
          <g key={angle} transform={`translate(46 44) rotate(${angle})`}>
            <path
              d={`M0 0 Q${length * 0.45} -${length * 0.28} ${length} 6 Q${length * 0.5} -2 0 0 Z`}
              className="beach__frond"
            />
          </g>
        ))}
        <circle cx="46" cy="46" r="4" className="beach__coconut" />
        <circle cx="52" cy="47" r="4" className="beach__coconut" />
      </g>
    </svg>
  )
}

function BeachBall({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className}>
      <circle cx="50" cy="50" r="44" fill="#fff8ec" />
      <path d="M50 6 C18 20 14 80 50 94 C34 74 34 26 50 6 Z" fill={CORAL} />
      <path d="M50 6 C82 20 86 80 50 94 C66 74 66 26 50 6 Z" fill={AQUA} />
      <path d="M50 6 C44 30 44 70 50 94 C56 70 56 30 50 6 Z" fill={SUN} />
      <circle cx="50" cy="12" r="6" fill="#fff8ec" />
      <ellipse
        cx="34"
        cy="30"
        rx="7"
        ry="11"
        fill="#ffffff55"
        transform="rotate(30 34 30)"
      />
    </svg>
  )
}

function Starfish() {
  return (
    <svg viewBox="0 0 100 100" className="starfish">
      <polygon points={starPoints(50, 52, 44)} />
    </svg>
  )
}

function Shell() {
  return (
    <svg viewBox="0 0 100 80" className="shell">
      <path d="M50 76 L8 34 C20 4 80 4 92 34 Z" fill="#ffd9c7" />
      {[-36, -18, 0, 18, 36].map((dx) => (
        <path key={dx} d={`M50 76 L${50 + dx} 12`} className="shell__rib" />
      ))}
      <path d="M40 76 L60 76 L56 68 L44 68 Z" fill="#f2b49b" />
    </svg>
  )
}

function Sandcastle() {
  return (
    <svg viewBox="0 0 120 100" className="sandcastle">
      <path
        d="M10 98 L10 50 L18 50 L18 44 L26 44 L26 50 L34 50 L34 44 L42 44 L42 98 Z M78 98 L78 44 L86 44 L86 50 L94 50 L94 44 L102 44 L102 50 L110 50 L110 98 Z M36 98 L36 30 L46 30 L46 22 L56 22 L56 30 L64 30 L64 22 L74 22 L74 30 L84 30 L84 98 Z"
        fill="#e3b873"
      />
      <path d="M52 98 L52 76 C52 66 68 66 68 76 L68 98 Z" fill="#a9773d" />
      <line x1="60" y1="22" x2="60" y2="4" className="sandcastle__pole" />
      <path d="M60 4 L76 9 L60 14 Z" fill={CORAL} />
    </svg>
  )
}
