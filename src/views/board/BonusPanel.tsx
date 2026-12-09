import { BonusPlayer } from '../bonusPlayer'
import type { BonusCell, BonusView } from '../../engine/boardView'
import { CLOCK_WARNING_SECONDS } from '../../clock/countdown'
import { BonusPhase } from '../../engine/types'
import { tileTextSize } from './tileText'

/** Shown for an answer turned over with no words: unanswered, or not typed in. */
const NO_WORDS = '—'

interface BonusPanelProps {
  bonus: BonusView
  /** Seconds left on the running clock; null when it isn't running. */
  clockSeconds: number | null
}

/** The bonus round board: two players' five answers, the clock and the total. */
export function BonusPanel({ bonus, clockSeconds }: BonusPanelProps) {
  const reached = bonus.total >= bonus.target
  const shownSeconds =
    clockSeconds ?? (bonus.phase === BonusPhase.READY ? bonus.seconds : null)
  const urgent = clockSeconds !== null && clockSeconds <= CLOCK_WARNING_SECONDS

  return (
    <section
      className={`board bonus-board ${reached ? 'bonus-board--won' : ''} ${bonus.question ? 'bonus-board--asking' : ''} ${bonus.top ? 'bonus-board--top' : ''}`}
    >
      <header className="board__header">
        <span className="board__multiplier">
          {BonusPlayer(bonus.playerName, bonus.player)}
        </span>
        {shownSeconds === null ? (
          <span className="bonus-board__title">Bonus round</span>
        ) : (
          <span
            className={`board__bank bonus-board__clock ${urgent ? 'bonus-board__clock--urgent' : ''}`}
            role="timer"
            aria-label="Seconds left"
          >
            {shownSeconds}
          </span>
        )}
        <span className="bonus-board__goal">Goal {bonus.target}</span>
      </header>
      {/* The player reads it for themselves, and the mic listens (D31). */}
      {bonus.question && (
        // Keyed, so each new question arrives with its own fade-in.
        <h2 key={bonus.question} className="bonus-board__question">
          {bonus.question}
        </h2>
      )}
      <ol className="bonus-board__cells">
        {bonus.columns.flatMap((cells, player) =>
          cells.map((c, question) => (
            <Cell
              key={`${player}-${question}`}
              cell={c}
              label={`Player ${player + 1}, answer ${question + 1}`}
            />
          )),
        )}
        {/* After the round, a third column: each question's top answer (D39). */}
        {bonus.top?.map((c, question) => (
          <Cell
            key={`top-${question}`}
            cell={c}
            label={`Top answer ${question + 1}`}
            top
          />
        ))}
      </ol>
      <footer className="bonus-board__footer">
        <span className="bonus-board__total-label">Total</span>
        <span className="bonus-board__total" role="status" aria-label="Total">
          {bonus.total}
        </span>
        <span className="bonus-board__verdict">
          {reached
            ? 'Goal reached!'
            : bonus.phase === BonusPhase.COMPLETE
              ? `${bonus.target - bonus.total} short`
              : ''}
        </span>
      </footer>
    </section>
  )
}

function Cell({
  cell,
  label,
  top = false,
}: {
  cell: BonusCell
  label: string
  /** A question's top answer, shown after the round. */
  top?: boolean
}) {
  const words = cell.text === null ? null : cell.text || NO_WORDS
  const name =
    words === null
      ? `${label} hidden`
      : `${label}: ${cell.text || 'no answer'}${cell.points === null ? '' : `, ${cell.points} points`}`
  return (
    <li
      className={`bonus-cell ${words === null ? '' : 'bonus-cell--revealed'} ${top ? 'bonus-cell--top' : ''}`}
      aria-label={name}
    >
      <span
        className={`bonus-cell__text ${words === null ? '' : `tile__text--${tileTextSize(words)}`}`}
      >
        {words}
      </span>
      <span
        className={`bonus-cell__points ${cell.points === 0 ? 'bonus-cell__points--zero' : ''}`}
      >
        {cell.points}
      </span>
    </li>
  )
}
