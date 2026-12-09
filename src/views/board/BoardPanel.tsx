import type { BoardTile, BoardView } from '../../engine/boardView'
import { Team } from '../../engine/types'
import { bankAwardText } from './bankAward'
import { pointsName, SUDDEN_DEATH_TITLE } from './roundTitle'
import { tileTextSize } from './tileText'

/** Two columns of 4 slots for up to 8 answers, of 5 for 9–10 (D16). */
const FULL_BOARD_SLOTS = 8
const TALL_BOARD_SLOTS = 10
/** Sudden death shows only the top answer: one column of 4 slots. */
const SUDDEN_DEATH_SLOTS = 4
const ROWS = 4
const TALL_ROWS = 5

function multiplierLabel(view: BoardView): string | null {
  return view.isSuddenDeath
    ? SUDDEN_DEATH_TITLE.title
    : pointsName(view.multiplier)
}

/** The answer board for the current round: bank, multiplier, strikes and tiles. */
export function BoardPanel({ view }: { view: BoardView }) {
  const slots = view.isSuddenDeath
    ? SUDDEN_DEATH_SLOTS
    : view.tiles.length <= FULL_BOARD_SLOTS
      ? FULL_BOARD_SLOTS
      : TALL_BOARD_SLOTS
  const rows = slots === TALL_BOARD_SLOTS ? TALL_ROWS : ROWS
  const empties = Array.from({ length: slots - view.tiles.length })
  const label = multiplierLabel(view)

  return (
    <section className="board">
      <header className="board__header">
        <span className="board__multiplier">{label}</span>
        <span className="board__bank" aria-label="Round bank">
          {view.bank}
        </span>
        <Strikes count={view.strikes} />
        {/* The won bank flies over to the winners' score (D42). */}
        {view.award && (
          <span
            key={view.roundNumber}
            className={`bank-award bank-award--to-${view.award.team === Team.A ? 'left' : 'right'}`}
            aria-label={`${view.teamNames[view.award.team]} win ${view.award.points} points`}
          >
            {bankAwardText(view.award)}
          </span>
        )}
      </header>
      <ol
        className="board__tiles"
        style={{ gridTemplateRows: `repeat(${rows}, 1fr)` }}
      >
        {view.tiles.map((tile) => (
          <Tile key={tile.rank} tile={tile} />
        ))}
        {empties.map((_, i) => (
          <li
            key={`empty-${i}`}
            className="tile tile--empty"
            aria-hidden="true"
          />
        ))}
      </ol>
      {view.questionText && (
        <p className="board__question">{view.questionText}</p>
      )}
    </section>
  )
}

function Tile({ tile }: { tile: BoardTile }) {
  const label = tile.revealed
    ? `Answer ${tile.rank}: ${tile.text}, ${tile.points} points`
    : `Answer ${tile.rank} hidden`
  return (
    <li
      className={`tile ${tile.revealed ? 'tile--revealed' : ''} ${tile.revealed && tile.forShowOnly ? 'tile--shown' : ''}`}
      aria-label={label}
    >
      <div className="tile__inner">
        <div className="tile__face tile__face--front">
          <span className="tile__rank">{tile.rank}</span>
        </div>
        <div className="tile__face tile__face--back">
          {tile.revealed && (
            <>
              <span className="tile__stub" aria-hidden="true">
                {tile.rank}
              </span>
              <span
                className={`tile__text tile__text--${tileTextSize(tile.text)}`}
              >
                {tile.text}
              </span>
              <span className="tile__points">{tile.points}</span>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

function Strikes({ count }: { count: number }) {
  return (
    <span
      className="board__strikes"
      role="img"
      aria-label={`${count} ${count === 1 ? 'strike' : 'strikes'}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="strike">
          ✕
        </span>
      ))}
    </span>
  )
}
