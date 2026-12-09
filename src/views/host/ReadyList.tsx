import type { Check } from './readiness'

/** Not a heading: the console's headings belong to the game (D36). */
const TITLE_ID = 'ready-title'

/** Before the first round: what's ready on the TV, and how to fix the rest (D43). */
export function ReadyList({ checks }: { checks: Check[] }) {
  return (
    <section className="ready" aria-labelledby={TITLE_ID}>
      <p id={TITLE_ID} className="ready__title">
        Getting ready
      </p>
      <ul className="ready__list">
        {checks.map((check) => (
          <li
            key={check.id}
            aria-label={`${check.label}: ${check.ok ? 'ready' : 'not ready'}`}
            className={`ready__item ${check.ok ? 'ready__item--ok' : ''} ${check.optional ? 'ready__item--optional' : ''}`}
          >
            <span className="ready__mark" aria-hidden="true">
              {check.ok ? '✓' : check.optional ? '–' : '✕'}
            </span>
            <span className="ready__label">{check.label}</span>
            {check.fix && <span className="ready__fix">{check.fix}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * During play: the first thing gone wrong on the TV, if any. One line, not a
 * list: with the board window closed, full screen and sound follow from it.
 */
export function TvWarning({ checks }: { checks: Check[] }) {
  const wrong = checks.find((check) => !check.ok && !check.optional)
  return wrong ? <p className="host__warning">TV: {wrong.fix}</p> : null
}
