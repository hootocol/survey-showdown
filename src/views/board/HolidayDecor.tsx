/**
 * Original holiday stage artwork (PLAN D15), drawn in SVG/CSS: twinkling bulb wall,
 * neon arcs, garland, presents and ornaments. Purely decorative.
 */

const BULB_ROWS = 3
const BULBS_PER_ROW = 22
const BULB_COLORS = ['red', 'green', 'blue'] as const

const PRESENTS = [
  { box: '#1f7a3a', ribbon: '#f2c14e' },
  { box: '#c8102e', ribbon: '#f5f5f5' },
  { box: '#f28aa0', ribbon: '#c8102e' },
] as const

export function HolidayDecor() {
  return (
    <div className="holiday" aria-hidden="true">
      <div className="holiday__arc holiday__arc--red" />
      <div className="holiday__arc holiday__arc--teal" />
      <div className="holiday__bulbs">
        {Array.from({ length: BULB_ROWS * BULBS_PER_ROW }, (_, i) => (
          <span
            key={i}
            className={`bulb bulb--${BULB_COLORS[(i + Math.floor(i / BULBS_PER_ROW)) % BULB_COLORS.length]}`}
            style={{ animationDelay: `${((i * 7) % 11) * 0.18}s` }}
          />
        ))}
      </div>
      <div className="holiday__garland" />
      <div className="holiday__gifts holiday__gifts--left">
        {PRESENTS.map((p, i) => (
          <Present key={i} {...p} />
        ))}
        <Ornament color="#d62839" />
        <Ornament color="#e0b74a" />
      </div>
      <div className="holiday__gifts holiday__gifts--right">
        <Ornament color="#2b9348" />
        <Ornament color="#d62839" />
        {[...PRESENTS].reverse().map((p, i) => (
          <Present key={i} {...p} />
        ))}
      </div>
    </div>
  )
}

/** Neon holly, snowflake and gift outlines for the side panels. */
export function PanelIcons() {
  return (
    <div className="panel-icons" aria-hidden="true">
      <svg viewBox="0 0 100 80" className="neon neon--green">
        <g transform="rotate(-30 50 48)">
          <path d="M50 48 L46 40 L38 42 L36 34 L28 34 L28 26 L20 24 L24 16 Q40 14 50 48 Z" />
          <line x1="50" y1="48" x2="26" y2="20" />
        </g>
        <g transform="rotate(30 50 48)">
          <path d="M50 48 L54 40 L62 42 L64 34 L72 34 L72 26 L80 24 L76 16 Q60 14 50 48 Z" />
          <line x1="50" y1="48" x2="74" y2="20" />
        </g>
        <circle cx="44" cy="54" r="7" className="neon--berry" />
        <circle cx="56" cy="54" r="7" className="neon--berry" />
        <circle cx="50" cy="64" r="7" className="neon--berry" />
      </svg>
      <svg viewBox="0 0 100 100" className="neon neon--white">
        {[0, 60, 120].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            <line x1="50" y1="8" x2="50" y2="92" />
            <polyline points="40,18 50,28 60,18" />
            <polyline points="40,82 50,72 60,82" />
          </g>
        ))}
      </svg>
      <svg viewBox="0 0 100 100" className="neon neon--pink">
        <rect x="18" y="42" width="64" height="48" />
        <rect x="12" y="30" width="76" height="14" />
        <line x1="50" y1="30" x2="50" y2="90" />
        <path d="M50 30 C35 10 22 22 38 30 M50 30 C65 10 78 22 62 30" />
      </svg>
    </div>
  )
}

/** The topper over the title marquee: a star and bow on a garland. */
export function HolidayTopper() {
  return (
    <div className="marquee__topper" aria-hidden="true">
      <div className="marquee__garland" />
      <Bow />
      <Star />
    </div>
  )
}

function Star() {
  return (
    <svg viewBox="0 0 100 100" className="topper-star">
      <polygon points="50,4 61,37 96,37 68,58 78,92 50,72 22,92 32,58 4,37 39,37" />
    </svg>
  )
}

function Bow() {
  return (
    <svg viewBox="0 0 120 70" className="topper-bow">
      <path d="M60 30 C40 0 5 5 10 30 C15 50 45 40 60 30 Z" />
      <path d="M60 30 C80 0 115 5 110 30 C105 50 75 40 60 30 Z" />
      <path d="M55 32 L35 68 L48 62 L52 70 L60 36 Z" />
      <path d="M65 32 L85 68 L72 62 L68 70 L60 36 Z" />
      <circle cx="60" cy="31" r="8" />
    </svg>
  )
}

function Present({ box, ribbon }: { box: string; ribbon: string }) {
  return (
    <svg viewBox="0 0 60 60" className="present">
      <rect x="4" y="18" width="52" height="40" fill={box} />
      <rect x="2" y="12" width="56" height="10" fill={box} />
      <rect x="26" y="12" width="8" height="46" fill={ribbon} />
      <path
        d="M30 12 C20 0 10 6 22 12 M30 12 C40 0 50 6 38 12"
        stroke={ribbon}
        strokeWidth="4"
        fill="none"
      />
    </svg>
  )
}

function Ornament({ color }: { color: string }) {
  return (
    <span
      className="ornament"
      style={{
        background: `radial-gradient(circle at 35% 30%, #fff 0 8%, ${color} 30%, #000 110%)`,
      }}
    />
  )
}
