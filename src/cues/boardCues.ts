import type { BoardView } from '../engine/boardView'
import { RoundPhase } from '../engine/types'

/** Moments on the board that get a sound and/or an on-screen effect. */
export const Cue = {
  /** A played answer was found: chime and flip. */
  CORRECT: 'correct',
  /** An answer turned over after the round, for show: flip only. */
  SHOW: 'show',
  /** A wrong answer: buzz, the crowd's "oooo", and big ✕ marks. */
  STRIKE: 'strike',
  /** Three strikes: the other family gets one guess to steal. */
  STEAL: 'steal',
  ROUND_WIN: 'roundWin',
  GAME_WIN: 'gameWin',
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
 * change. Silent for the first view a board window receives, for a change of
 * round (either way: two different rounds' boards can't be compared), and for an
 * undo.
 */
export function boardCues(prev: BoardView | null, next: BoardView): BoardCue[] {
  if (!prev || prev.roundNumber === null) return []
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
