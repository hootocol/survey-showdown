import type { CSSProperties } from 'react'

/**
 * Original Thanksgiving stage artwork (PLAN D40), drawn in SVG/CSS: a garland
 * of autumn leaves with warm lights strung beneath, a harvest table for the
 * floor with pumpkins, gourds and wheat at each end. Purely decorative.
 */

/** Leaves along the garland, and how far it sags in the middle (% of height). */
const GARLAND_LEAVES = 27
const GARLAND_TOP = 22
const GARLAND_SAG = 26
const LIGHTS = 18

const LEAF_COLORS = ['#e0662a', '#b3263f', '#f2b13c', '#8a4b1f', '#c94f1c']

/** Height of the garland's curve at `x` (0 to 1 across the stage), in %. */
const sag = (x: number) => GARLAND_TOP + GARLAND_SAG * 4 * x * (1 - x)

export function HarvestDecor() {
  return (
    <div className="harvest" aria-hidden="true">
      <div className="harvest__garland">
        {/* The vine: a quadratic curve through the same points as sag(). */}
        <svg
          className="harvest__vine"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path d={`M0 ${sag(0)} Q50 ${2 * sag(0.5) - sag(0)} 100 ${sag(1)}`} />
        </svg>
        {Array.from({ length: GARLAND_LEAVES }, (_, i) => {
          const x = i / (GARLAND_LEAVES - 1)
          // Alternate maple and oak, each turned its own way along the vine.
          const Leaf = i % 3 === 1 ? OakLeaf : MapleLeaf
          return (
            <Leaf
              key={i}
              color={LEAF_COLORS[(i * 2) % LEAF_COLORS.length]}
              style={{
                left: `${x * 100}%`,
                top: `${sag(x)}%`,
                rotate: `${((i * 47) % 90) - 45}deg`,
                animationDelay: `${(i % 5) * 0.4}s`,
              }}
            />
          )
        })}
      </div>
      <div className="harvest__lights">
        {Array.from({ length: LIGHTS }, (_, i) => {
          const x = 0.06 + (i / (LIGHTS - 1)) * 0.88
          return (
            <span
              key={i}
              className="bulb bulb--amber"
              style={{
                left: `${x * 100}%`,
                top: `${sag(x) + 10}%`,
                animationDelay: `${((i * 5) % 7) * 0.3}s`,
              }}
            />
          )
        })}
      </div>
      <div className="harvest__table">
        <div className="harvest__crop harvest__crop--left">
          <Wheat />
          <Pumpkin color="#e0662a" />
          <Gourd color="#f2b13c" />
          <Pumpkin color="#c94f1c" small />
        </div>
        <div className="harvest__crop harvest__crop--right">
          <Pumpkin color="#d9a441" small />
          <Gourd color="#7f9a4a" />
          <Pumpkin color="#e0662a" />
          <Wheat />
        </div>
      </div>
    </div>
  )
}

/** Neon maple leaf, pumpkin and wheat outlines for the side panels. */
export function HarvestIcons() {
  return (
    <div className="panel-icons" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="neon neon--amber">
        <path d={MAPLE} />
        <line x1="50" y1="94" x2="50" y2="60" />
      </svg>
      <svg viewBox="0 0 100 80" className="neon neon--orange">
        <ellipse cx="50" cy="48" rx="40" ry="26" />
        <path d="M34 24 C26 36 26 60 34 72 M66 24 C74 36 74 60 66 72" />
        <path d="M48 22 C47 14 52 8 58 9" />
      </svg>
      <svg viewBox="0 0 100 100" className="neon neon--gold">
        <line x1="50" y1="96" x2="50" y2="20" />
        {[24, 38, 52, 66].map((y) => (
          <g key={y}>
            <path
              d={`M50 ${y + 8} C40 ${y + 6} 36 ${y - 2} 38 ${y - 6} C46 ${y - 4} 50 ${y} 50 ${y + 8}`}
            />
            <path
              d={`M50 ${y + 8} C60 ${y + 6} 64 ${y - 2} 62 ${y - 6} C54 ${y - 4} 50 ${y} 50 ${y + 8}`}
            />
          </g>
        ))}
        <path d="M50 20 C47 14 48 8 50 4 C52 8 53 14 50 20" />
      </svg>
    </div>
  )
}

/** The topper over the title marquee: a pumpkin on a cranberry-and-gold garland. */
export function HarvestTopper() {
  return (
    <div className="marquee__topper" aria-hidden="true">
      <div className="marquee__garland" />
      <svg viewBox="0 0 80 64" className="topper-pumpkin">
        <PumpkinShape color="#e0662a" />
      </svg>
    </div>
  )
}

const MAPLE =
  'M50 6 L58 26 L70 18 L68 38 L88 32 L80 48 L94 56 L72 62 L76 78 L56 70 L54 94 L46 94 L44 70 L24 78 L28 62 L6 56 L20 48 L12 32 L32 38 L30 18 L42 26 Z'

interface LeafProps {
  color: string
  style: CSSProperties
}

function MapleLeaf({ color, style }: LeafProps) {
  return (
    <svg viewBox="0 0 100 100" className="harvest__leaf" style={style}>
      <path d={MAPLE} fill={color} />
      <path
        d="M50 92 L50 40 M50 60 L30 46 M50 60 L70 46"
        className="harvest__vein"
      />
    </svg>
  )
}

function OakLeaf({ color, style }: LeafProps) {
  return (
    <svg viewBox="0 0 100 100" className="harvest__leaf" style={style}>
      <path
        d="M50 6 C62 14 56 24 66 28 C76 32 70 44 78 50 C84 56 72 64 74 72 C76 82 60 82 54 92 L46 92 C40 82 24 82 26 72 C28 64 16 56 22 50 C30 44 24 32 34 28 C44 24 38 14 50 6 Z"
        fill={color}
      />
      <path d="M50 92 L50 16" className="harvest__vein" />
    </svg>
  )
}

function PumpkinShape({ color }: { color: string }) {
  return (
    <>
      <ellipse cx="40" cy="40" rx="36" ry="22" fill={color} />
      <ellipse cx="26" cy="40" rx="15" ry="21" className="harvest__rib" />
      <ellipse cx="54" cy="40" rx="15" ry="21" className="harvest__rib" />
      <ellipse cx="40" cy="40" rx="7" ry="22" className="harvest__rib" />
      <path
        d="M37 19 C36 11 41 5 47 6 L46 10 C42 10 41 14 42 19 Z"
        fill="#5b3a1a"
      />
      <path d="M45 9 C54 4 60 10 56 16" className="harvest__tendril" />
    </>
  )
}

function Pumpkin({ color, small = false }: { color: string; small?: boolean }) {
  return (
    <svg
      viewBox="0 0 80 64"
      className={`pumpkin ${small ? 'pumpkin--small' : ''}`}
    >
      <PumpkinShape color={color} />
    </svg>
  )
}

function Gourd({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 50 80" className="gourd">
      <path
        d="M25 8 C30 8 31 18 30 26 C29 34 46 42 44 60 C42 76 8 76 6 60 C4 42 21 34 20 26 C19 18 20 8 25 8 Z"
        fill={color}
      />
      <path d="M25 8 C24 4 27 1 30 2" className="harvest__tendril" />
      <path d="M14 56 C18 66 30 68 36 60" className="harvest__rib" />
    </svg>
  )
}

function Wheat() {
  return (
    <svg viewBox="0 0 60 110" className="wheat">
      {[-14, -7, 0, 7, 14].map((lean) => (
        <g key={lean} transform={`rotate(${lean} 30 106)`}>
          <line x1="30" y1="106" x2="30" y2="28" className="wheat__stalk" />
          {[14, 22, 30, 38].map((y) => (
            <g key={y}>
              <ellipse
                cx="26"
                cy={y}
                rx="3"
                ry="6"
                className="wheat__grain"
                transform={`rotate(-25 26 ${y})`}
              />
              <ellipse
                cx="34"
                cy={y}
                rx="3"
                ry="6"
                className="wheat__grain"
                transform={`rotate(25 34 ${y})`}
              />
            </g>
          ))}
        </g>
      ))}
    </svg>
  )
}
