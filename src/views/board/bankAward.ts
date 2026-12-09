import type { BankAward } from '../../engine/boardView'

/** The bank on its way to the winners: the sum when the round counts extra. */
export function bankAwardText({
  bank,
  multiplier,
  points,
}: Omit<BankAward, 'team'>): string {
  return multiplier === 1 ? `+${points}` : `${bank} × ${multiplier} = ${points}`
}
