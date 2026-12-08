/**
 * The host's script before each bonus turn, in the user's own words (D33): a
 * deliberate exception to the rule against the TV show's patter, at the
 * user's request.
 */

interface IntroInput {
  /** 0 for player 1, 1 for player 2. */
  player: number
  /** Seconds on this player's clock. */
  seconds: number
  target: number
  /** Player 1's points: what player 2 builds on. */
  firstPlayerPoints: number
}

const CLOCK_STARTS =
  'The clock will start after the first question is displayed.'

/** From this share of the goal up, player 1 "did pretty good". */
const PRAISE_SHARE = 0.5

export function bonusIntro({
  player,
  seconds,
  target,
  firstPlayerPoints,
}: IntroInput): string {
  if (player === 0) {
    return `I'm gonna ask you five questions. You've got ${seconds} seconds. Try to give me the most popular answer. If you can't think of something, just say 'pass,' and if we've got time left, we'll come back to it. You ready? Let's put ${seconds} seconds on the clock, please. ${CLOCK_STARTS}`
  }
  const partner =
    firstPlayerPoints >= target * PRAISE_SHARE
      ? 'Your partner did pretty good'
      : 'Your partner had a tough round'
  const needed = target - firstPlayerPoints
  const toWin =
    needed > 0 ? `You need ${needed} to win.` : "That's already enough to win."
  return `${partner}: ${firstPlayerPoints} points. ${toWin} Now, I'm gonna ask you the same five questions. If you give me the same answer your partner gave, you're gonna hear a buzzer. When you hear that, I'm gonna say 'try again,' and you've got to give me another answer. You've got ${seconds} seconds. Let's remind everybody of player 1's answers. Cover 'em up. ${seconds} seconds on the clock, please. ${CLOCK_STARTS}`
}
