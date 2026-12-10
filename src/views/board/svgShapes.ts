/** Small SVG geometry shared by the theme artwork (PLAN D45). */

/** Points of a five-pointed star around (cx, cy), its inner corners at `inner` × r. */
export function starPoints(cx: number, cy: number, r: number, inner = 0.4) {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r : r * inner
    const angle = (i / 10) * 2 * Math.PI - Math.PI / 2
    return `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`
  }).join(' ')
}

/** A half circle of radius r hanging down from the top centre of a 100-wide box. */
export const halfCircle = (r: number) =>
  `M${50 - r} 0 A${r} ${r} 0 0 0 ${50 + r} 0 Z`
