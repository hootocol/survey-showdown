/** A bonus player by name when the family picked by name, else "player 1" (D34). */
export const bonusPlayer = (name: string | null | undefined, player: number) =>
  name ?? `player ${player + 1}`

/** The same, to start a sentence or a heading. */
export const BonusPlayer = (name: string | null | undefined, player: number) =>
  capitalized(bonusPlayer(name, player))

const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1)
