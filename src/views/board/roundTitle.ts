import type { BoardView } from '../../engine/boardView'

/** What a round's title card says on the TV as the round opens. */
export interface RoundTitle {
  title: string
  detail: string | null
}

/** The points a round's multiplier is called by, when it counts extra. */
const POINTS_NAMES: Readonly<Record<number, string>> = {
  2: 'Double points',
  3: 'Triple points',
}

export const SUDDEN_DEATH_TITLE: RoundTitle = {
  title: 'Sudden death',
  detail: 'Top answer only',
}

/** The title card for the round on the board; null outside a round. */
export function roundTitle(view: BoardView): RoundTitle | null {
  if (view.roundNumber === null) return null
  if (view.isSuddenDeath) return SUDDEN_DEATH_TITLE
  const { multiplier } = view
  return {
    title: `Round ${view.roundNumber}`,
    detail:
      multiplier === 1
        ? null
        : (POINTS_NAMES[multiplier] ?? `Points ×${multiplier}`),
  }
}
