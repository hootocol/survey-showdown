import type { BoardView, BonusView } from '../engine/boardView'
import { BonusPhase, GamePhase, RoundPhase } from '../engine/types'

/** Moments on the board that get a sound and/or an on-screen effect. */
export const Cue = {
  /** A game has just started: the intro tune. */
  GAME_START: 'gameStart',
  /** A round has just started: a sting, and its title card on the TV. */
  ROUND_START: 'roundStart',
  /** A played answer was found: chime and flip. */
  CORRECT: 'correct',
  /** An answer turned over after the round, for show: flip only. */
  SHOW: 'show',
  /** A wrong answer: buzz, the crowd's "oooo", and big ✕ marks. */
  STRIKE: 'strike',
  /** Three strikes: the other family gets one guess to steal. */
  STEAL: 'steal',
  ROUND_WIN: 'roundWin',
  /** The game is won, or the bonus round reaches its target. */
  GAME_WIN: 'gameWin',
  /** Bonus round: an answer's points turned over. */
  POINTS: 'points',
  /** Bonus round: an answer scored nothing. */
  NO_POINTS: 'noPoints',
  /** Bonus round: player 2 repeated player 1's answer. */
  TRY_AGAIN: 'tryAgain',
  /** Bonus round: one of the clock's last seconds. */
  TICK: 'tick',
  /** Bonus round: the clock ran out. */
  TIME_UP: 'timeUp',
  /** Bonus round: over, short of the target. */
  BONUS_MISS: 'bonusMiss',
  /** A family's phone buzzed in first (D50): a bright beep on the TV only. */
  BUZZED: 'buzzed',
} as const

export type BoardCue =
  | { type: typeof Cue.STRIKE; marks: number }
  | {
      type: Exclude<(typeof Cue)[keyof typeof Cue], typeof Cue.STRIKE>
    }

const ROUND_OVER: ReadonlySet<RoundPhase | null> = new Set([
  RoundPhase.REVEAL_REMAINING,
  RoundPhase.COMPLETE,
])

const scoreTotal = (view: BoardView) => view.scores.A + view.scores.B
const revealedRanks = (view: BoardView) =>
  new Set(view.tiles.filter((t) => t.revealed).map((t) => t.rank))

/**
 * True when `next` is an undo of `prev`: an earlier round (or no round), or the
 * same round with anything taken back. Starting the next round is not going back.
 */
export function wentBackwards(prev: BoardView, next: BoardView): boolean {
  if (next.gamePhase === GamePhase.NOT_STARTED) {
    return prev.gamePhase !== GamePhase.NOT_STARTED
  }
  if (prev.bonus || next.bonus) {
    if (!next.bonus) return true
    if (!prev.bonus) return false
    return next.bonus.step < prev.bonus.step
  }
  if (prev.roundNumber !== next.roundNumber) {
    return (next.roundNumber ?? 0) < (prev.roundNumber ?? 0)
  }
  return (
    revealedRanks(next).size < revealedRanks(prev).size ||
    next.strikes < prev.strikes ||
    next.faceoffMisses < prev.faceoffMisses ||
    scoreTotal(next) < scoreTotal(prev) ||
    (prev.winner !== null && next.winner === null)
  )
}

/**
 * What just happened on the board, worked out from the view before and after one
 * change. The intro plays when a game starts, and a new round opens with its
 * title card (D41). Otherwise silent for the first view a board window receives,
 * for going back a round (two different rounds' boards can't be compared), and
 * for an undo.
 */
export function boardCues(prev: BoardView | null, next: BoardView): BoardCue[] {
  if (!prev) return []
  if (
    prev.gamePhase === GamePhase.NOT_STARTED &&
    next.gamePhase === GamePhase.IN_PROGRESS
  ) {
    return [{ type: Cue.GAME_START }]
  }
  // A new round (not one undone back to): its title card and sting.
  if (
    !next.bonus &&
    next.roundNumber !== null &&
    next.roundNumber > (prev.roundNumber ?? 0)
  ) {
    return [{ type: Cue.ROUND_START }]
  }
  if (prev.roundNumber === null) return []
  if (prev.bonus || next.bonus) {
    if (!prev.bonus || !next.bonus || wentBackwards(prev, next)) return []
    return bonusCues(prev.bonus, next.bonus)
  }
  if (prev.roundNumber !== next.roundNumber) return []
  if (wentBackwards(prev, next)) return []

  const prevRevealed = revealedRanks(prev)

  const cues: BoardCue[] = []
  let foundAnswer = false
  for (const tile of next.tiles) {
    if (!tile.revealed || prevRevealed.has(tile.rank)) continue
    if (tile.forShowOnly) {
      cues.push({ type: Cue.SHOW })
    } else {
      cues.push({ type: Cue.CORRECT })
      foundAnswer = true
    }
  }

  const roundEnds =
    !ROUND_OVER.has(prev.roundPhase) && ROUND_OVER.has(next.roundPhase)

  if (next.strikes > prev.strikes) {
    cues.push({ type: Cue.STRIKE, marks: next.strikes })
  } else if (next.faceoffMisses > prev.faceoffMisses) {
    cues.push({ type: Cue.STRIKE, marks: 1 })
  } else if (
    prev.roundPhase === RoundPhase.STEAL &&
    roundEnds &&
    !foundAnswer
  ) {
    // A failed steal adds no strike in the engine; it just awards the bank.
    cues.push({ type: Cue.STRIKE, marks: 1 })
  }

  if (
    prev.roundPhase !== RoundPhase.STEAL &&
    next.roundPhase === RoundPhase.STEAL
  ) {
    cues.push({ type: Cue.STEAL })
  }

  if (roundEnds) {
    cues.push({
      type: next.winner && !prev.winner ? Cue.GAME_WIN : Cue.ROUND_WIN,
    })
  }
  return cues
}

/** Bonus round: what was just turned over, repeated, won or missed. */
function bonusCues(prev: BonusView, next: BonusView): BoardCue[] {
  const cues: BoardCue[] = []
  if (next.duplicates > prev.duplicates) cues.push({ type: Cue.TRY_AGAIN })

  const uncovered = prev.firstPlayerCovered && !next.firstPlayerCovered
  if (uncovered) cues.push({ type: Cue.SHOW })
  next.columns.forEach((cells, player) => {
    // Player 1's answers coming back all at once get the single flip above.
    if (uncovered && player === 0) return
    cells.forEach((cell, question) => {
      const before = prev.columns[player][question]
      if (before.text === null && cell.text !== null) {
        cues.push({ type: Cue.SHOW })
      }
      if (before.points === null && cell.points !== null) {
        cues.push({ type: cell.points > 0 ? Cue.POINTS : Cue.NO_POINTS })
      }
    })
  })

  // A top answer going up, after the round (D39).
  next.top?.forEach((cell, question) => {
    if (prev.top?.[question].text == null && cell.text !== null) {
      cues.push({ type: Cue.SHOW })
    }
  })

  if (prev.total < next.target && next.total >= next.target) {
    cues.push({ type: Cue.GAME_WIN })
  } else if (
    prev.phase !== BonusPhase.COMPLETE &&
    next.phase === BonusPhase.COMPLETE &&
    next.total < next.target
  ) {
    cues.push({ type: Cue.BONUS_MISS })
  }
  return cues
}
