import type { CSSProperties } from 'react'
import type { Burst } from './Fireworks'
import { BurstShape, Fireworks } from './Fireworks'
import { halfCircle, starPoints } from './svgShapes'

/**
 * Original Independence Day stage artwork (PLAN D45), drawn in SVG/CSS: a
 * summer night with red, white and blue fireworks, pleated bunting fans and
 * swags along the top, and a gingham picnic blanket for the floor with
 * watermelon and sparklers at each end. Purely decorative.
 */

const RED = '#d7263d'
const WHITE = '#f7f3ea'
const BLUE = '#2b59c3'
const GOLD = '#ffd36b'

const BURSTS: readonly Burst[] = [
  { x: 14, y: 8, size: 7, color: RED, delay: 0 },
  { x: 38, y: 6, size: 5, color: WHITE, delay: 1.6 },
  { x: 62, y: 6, size: 5, color: '#6f9bff', delay: 0.8 },
  { x: 86, y: 8, size: 7, color: GOLD, delay: 2.4 },
]

/** Where the bunting fans hang along the top, in % of the stage's width. */
const FANS = [3, 26.5, 50, 73.5, 97]
/** How far the swags between fans dip, in % of the stage's height. */
const SWAG_DIP = 9

export function FourthDecor() {
  return (
    <div className="stage__decor fourth" aria-hidden="true">
      <Fireworks bursts={BURSTS} />
      <svg
        className="fourth__swags"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {FANS.slice(1).map((x, i) => {
          const from = FANS[i]
          const mid = (from + x) / 2
          return ['blue', 'white', 'red'].map((stripe, j) => (
            <path
              key={`${i}-${stripe}`}
              className={`fourth__swag fourth__swag--${stripe}`}
              d={`M${from} ${2 + j * 1.6} Q${mid} ${2 + j * 1.6 + 2 * SWAG_DIP} ${x} ${2 + j * 1.6}`}
            />
          ))
        })}
      </svg>
      {FANS.map((x) => (
        <BuntingFan key={x} className="fourth__fan" style={{ left: `${x}%` }} />
      ))}
      <div className="decor-props decor-props--left">
        <SparklerJar />
        <Watermelon />
      </div>
      <div className="decor-props decor-props--right">
        <Watermelon />
        <SparklerJar />
      </div>
    </div>
  )
}

/** Neon star, firework and bunting outlines for the side panels. */
export function FourthIcons() {
  return (
    <div className="panel-icons" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="neon neon--white">
        <polygon points={starPoints(50, 54, 44)} />
      </svg>
      <svg viewBox="-50 -50 100 100" className="neon neon--red">
        <BurstShape />
      </svg>
      <svg viewBox="0 -4 100 60" className="neon neon--blue">
        <path d={halfCircle(48)} />
        <path d={halfCircle(18)} />
        {[30, 60, 90, 120, 150].map((deg) => {
          const a = (deg * Math.PI) / 180
          return (
            <line
              key={deg}
              x1={50 + 18 * Math.cos(a)}
              y1={18 * Math.sin(a)}
              x2={50 + 48 * Math.cos(a)}
              y2={48 * Math.sin(a)}
            />
          )
        })}
      </svg>
    </div>
  )
}

/** The piece on the title marquee's striped garland: a star over a bunting fan. */
export function FourthTopper() {
  return (
    <>
      <BuntingFan className="topper-fan" />
      <svg viewBox="0 0 100 100" className="topper-star topper-star--fourth">
        <polygon points={starPoints(50, 54, 46)} />
      </svg>
    </>
  )
}

/** A pleated half-rosette: blue centre with a star, red and white bands. */
function BuntingFan({
  className,
  style,
}: {
  className: string
  style?: CSSProperties
}) {
  const bands = [
    [50, RED],
    [41, WHITE],
    [32, RED],
    [23, WHITE],
    [18, BLUE],
  ] as const
  return (
    <svg viewBox="0 0 100 52" className={className} style={style}>
      {bands.map(([r, fill]) => (
        <path key={r} d={halfCircle(r)} fill={fill} />
      ))}
      {Array.from({ length: 11 }, (_, i) => {
        const a = ((i + 1) / 12) * Math.PI
        return (
          <line
            key={i}
            x1={50 + 18 * Math.cos(a)}
            y1={18 * Math.sin(a)}
            x2={50 + 50 * Math.cos(a)}
            y2={50 * Math.sin(a)}
            className="fourth__pleat"
          />
        )
      })}
      <polygon points={starPoints(50, 10, 6)} fill={WHITE} />
      <rect width="100" height="2.5" fill="#1d2b55" />
    </svg>
  )
}

function Watermelon() {
  return (
    <svg viewBox="0 -2 100 52" className="watermelon">
      <path d={halfCircle(48)} fill="#2f8f46" />
      <path d={halfCircle(43)} fill="#d9f2c4" />
      <path d={halfCircle(39)} fill="#f2475f" />
      {[
        [32, 12],
        [50, 18],
        [68, 12],
        [41, 27],
        [59, 27],
      ].map(([cx, cy]) => (
        <ellipse
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          rx="2"
          ry="3.2"
          fill="#2a1414"
        />
      ))}
    </svg>
  )
}

/** A jar of three sparklers, each fizzing at the tip. */
function SparklerJar() {
  return (
    <svg viewBox="0 0 60 120" className="sparklers">
      {[-16, 0, 16].map((lean, i) => (
        <g key={lean} transform={`rotate(${lean} 30 104)`}>
          <line x1="30" y1="104" x2="30" y2="26" className="sparklers__wire" />
          <g
            className="sparklers__spark"
            style={{ animationDelay: `${i * 0.25}s` }}
          >
            <g transform="translate(30 22) scale(0.3)">
              <BurstShape />
            </g>
          </g>
        </g>
      ))}
      <path d="M14 78 L46 78 L44 116 L16 116 Z" className="sparklers__jar" />
      <rect
        x="12"
        y="74"
        width="36"
        height="6"
        rx="2"
        className="sparklers__lid"
      />
    </svg>
  )
}
