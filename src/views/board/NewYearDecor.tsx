import type { Burst } from './Fireworks'
import { BurstShape, Fireworks } from './Fireworks'

/**
 * Original New Year's stage artwork (PLAN D45), drawn in SVG/CSS: midnight
 * fireworks in gold, silver and violet, swags of gold beads, confetti drifting
 * down behind the board, and champagne and party hats on a glitter floor.
 * Purely decorative.
 */

const GOLD = '#f3d27a'
const SILVER = '#dfe6f2'
const VIOLET = '#a77bff'
const ROSE = '#f29bb8'

const BURSTS: readonly Burst[] = [
  { x: 7, y: 8, size: 9, color: GOLD, delay: 0 },
  { x: 24, y: 5, size: 6, color: VIOLET, delay: 1.3 },
  { x: 40, y: 7, size: 5, color: SILVER, delay: 2.4 },
  { x: 60, y: 6, size: 5, color: ROSE, delay: 0.7 },
  { x: 76, y: 5, size: 6, color: GOLD, delay: 1.9 },
  { x: 93, y: 8, size: 9, color: VIOLET, delay: 3 },
]

/** The bead swags across the top: where each scallop starts, and how far it dips. */
const SWAGS = 4
const SWAG_TOP = 6
const SWAG_DIP = 9

const CONFETTI = 40
const CONFETTI_COLORS = [GOLD, SILVER, VIOLET, ROSE, '#7fd6ff']

export function NewYearDecor() {
  const swagWidth = 100 / SWAGS
  return (
    <div className="stage__decor new-year" aria-hidden="true">
      <div className="new-year__confetti">
        {Array.from({ length: CONFETTI }, (_, i) => (
          <span
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              animationDuration: `${9 + ((i * 7) % 6)}s`,
              animationDelay: `${-((i * 13) % 15)}s`,
              rotate: `${(i * 61) % 180}deg`,
            }}
          />
        ))}
      </div>
      <Fireworks bursts={BURSTS} />
      <svg
        className="new-year__swags"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {Array.from({ length: SWAGS }, (_, i) => {
          const x = i * swagWidth
          return (
            <path
              key={i}
              d={`M${x} ${SWAG_TOP} Q${x + swagWidth / 2} ${SWAG_TOP + 2 * SWAG_DIP} ${x + swagWidth} ${SWAG_TOP}`}
            />
          )
        })}
      </svg>
      <div className="decor-props decor-props--left">
        <Bottle />
        <Flute />
        <Flute tilt={8} />
      </div>
      <div className="decor-props decor-props--right">
        <PartyHat color={VIOLET} />
        <Flute tilt={-8} />
        <PartyHat color={GOLD} small />
      </div>
    </div>
  )
}

/** Neon champagne flute, firework and party hat outlines for the side panels. */
export function NewYearIcons() {
  return (
    <div className="panel-icons" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="neon neon--gold">
        <path d="M36 6 L64 6 C64 34 58 46 50 48 C42 46 36 34 36 6 Z" />
        <line x1="50" y1="48" x2="50" y2="86" />
        <line x1="34" y1="92" x2="66" y2="92" />
        <circle cx="47" cy="30" r="2" />
        <circle cx="53" cy="20" r="2" />
      </svg>
      <svg viewBox="-50 -50 100 100" className="neon neon--violet">
        <BurstShape />
      </svg>
      <svg viewBox="0 0 100 100" className="neon neon--silver">
        <path d="M50 8 L78 88 L22 88 Z" />
        <path d="M34 54 L66 54 M28 72 L72 72" />
        <circle cx="50" cy="8" r="5" />
      </svg>
    </div>
  )
}

/** The piece on the title marquee's bead garland: a clock at midnight. */
export function NewYearTopper() {
  return (
    <svg viewBox="-50 -50 100 100" className="topper-clock">
      <circle r="46" className="topper-clock__rim" />
      <circle r="39" className="topper-clock__face" />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          y1="-35"
          y2={i % 3 === 0 ? -27 : -31}
          transform={`rotate(${i * 30})`}
          className="topper-clock__tick"
        />
      ))}
      {/* Both hands on twelve: midnight. */}
      <line y2="-30" className="topper-clock__hand" />
      <line y2="-20" className="topper-clock__hand topper-clock__hand--hour" />
      <circle r="4" className="topper-clock__pin" />
    </svg>
  )
}

function Bottle() {
  return (
    <svg viewBox="0 0 40 120" className="bottle">
      <path
        d="M15 4 L25 4 L25 34 C25 42 36 46 36 60 L36 114 C36 117 34 118 31 118 L9 118 C6 118 4 117 4 114 L4 60 C4 46 15 42 15 34 Z"
        fill="#163b2c"
      />
      <path d="M14 2 L26 2 L26 30 C26 34 14 34 14 30 Z" fill={GOLD} />
      <rect x="7" y="70" width="26" height="22" rx="2" fill="#f4ead2" />
      <rect x="7" y="76" width="26" height="4" fill={GOLD} />
      <path d="M9 56 C9 50 12 46 15 44" className="new-year__shine" />
    </svg>
  )
}

function Flute({ tilt = 0 }: { tilt?: number }) {
  return (
    <svg viewBox="0 0 30 90" className="flute" style={{ rotate: `${tilt}deg` }}>
      <path
        d="M6 4 L24 4 C24 30 20 40 15 42 C10 40 6 30 6 4 Z"
        fill="#ffffff22"
      />
      <path
        d="M7 14 L23 14 C23 32 19 39 15 40 C11 39 7 32 7 14 Z"
        fill={GOLD}
      />
      <circle cx="13" cy="30" r="1.3" fill="#fff8" />
      <circle cx="17" cy="22" r="1.1" fill="#fff8" />
      <circle cx="14" cy="18" r="0.9" fill="#fff8" />
      <path
        d="M6 4 L24 4 C24 30 20 40 15 42 C10 40 6 30 6 4 Z M15 42 L15 82 M7 86 L23 86"
        className="flute__glass"
      />
    </svg>
  )
}

function PartyHat({
  color,
  small = false,
}: {
  color: string
  small?: boolean
}) {
  return (
    <svg
      viewBox="0 0 60 80"
      className={small ? 'party-hat party-hat--small' : 'party-hat'}
    >
      <path d="M30 10 L54 74 L6 74 Z" fill={color} />
      <path d="M22 32 L38 32 M15 52 L45 52" className="party-hat__stripe" />
      <ellipse cx="30" cy="74" rx="24" ry="4" fill="#0004" />
      <circle cx="30" cy="9" r="6" fill={SILVER} />
    </svg>
  )
}
