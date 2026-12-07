import type { BoardTile, BoardView } from '../../engine/boardView'

const SMALL_BOARD_SLOTS = 4
const FULL_BOARD_SLOTS = 8

function multiplierLabel(view: BoardView): string | null {
  if (view.isSuddenDeath) return 'Sudden death'
  if (view.multiplier === 2) return 'Double points'
  if (view.multiplier === 3) return 'Triple points'
  if (view.multiplier > 1) return `×${view.multiplier} points`
  return null
}

/** The answer board for the current round: bank, multiplier, strikes and tiles. */
export function BoardPanel({ view }: { view: BoardView }) {
  const slots =
    view.tiles.length <= SMALL_BOARD_SLOTS
      ? SMALL_BOARD_SLOTS
      : FULL_BOARD_SLOTS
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
      </header>
      <ol className="board__tiles">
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
              <span className="tile__text">{tile.text}</span>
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
