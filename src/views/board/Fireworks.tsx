/**
 * Original firework bursts (PLAN D45), drawn in SVG, shared by the New Year's
 * and Independence Day stages. Each one blooms and fades on its own beat.
 * Purely decorative.
 */

export interface Burst {
  /** Centre, in % of the stage. */
  x: number
  y: number
  /** Width, in % of the stage's width. */
  size: number
  color: string
  /** Seconds into the loop at which it blooms. */
  delay: number
}

const RAYS = 14

/** A burst's rays and sparks, drawn in currentColor around (0, 0). */
export function BurstShape() {
  return (
    <>
      {Array.from({ length: RAYS }, (_, i) => {
        const angle = (i / RAYS) * 2 * Math.PI
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        return (
          <g key={i}>
            <line x1={cos * 12} y1={sin * 12} x2={cos * 34} y2={sin * 34} />
            <circle cx={cos * 41} cy={sin * 41} r="2.6" />
          </g>
        )
      })}
    </>
  )
}

export function Fireworks({ bursts }: { bursts: readonly Burst[] }) {
  return (
    <div className="fireworks">
      {bursts.map((b, i) => (
        <svg
          key={i}
          viewBox="-50 -50 100 100"
          className="firework"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `${b.size}cqw`,
            color: b.color,
            animationDelay: `${b.delay}s`,
          }}
        >
          <BurstShape />
        </svg>
      ))}
    </div>
  )
}
