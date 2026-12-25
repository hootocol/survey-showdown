import { HeardKind } from '../../ai/heard'
import { repeatsFirstPlayer } from '../../engine/bonus'
import type { BonusState } from '../../engine/types'
import { GameEventType } from '../../engine/types'
import type { HeardAnswer, Suggestion } from './MicPanel'

/** Claude's call on a heard answer, as what gets recorded (the summary goes on the board: D24). */
export function suggestBonus(
  heard: HeardAnswer,
  bonus: BonusState,
  /** Player 1, as the host knows them. */
  firstPlayer: string,
): Suggestion {
  // Player 2 saying what player 1 said: they try again (D53).
  const repeat = (answerId: string | null, summary: string) =>
    repeatsFirstPlayer(bonus, answerId, summary)
      ? `: the same as ${firstPlayer}, so they try again`
      : ''
  switch (heard.kind) {
    case HeardKind.PASS:
      return { text: 'a pass.', event: { type: GameEventType.BONUS_PASS } }
    case HeardKind.NONE:
      return {
        text: `“${heard.summary}”, not on the survey${repeat(null, heard.summary)}.`,
        event: {
          type: GameEventType.BONUS_ANSWER,
          answerId: null,
          text: heard.summary,
        },
      }
    case HeardKind.ANSWER: {
      const { answer } = heard
      return {
        text: `“${heard.summary}”, counted as ${answer.text}${repeat(answer.id, heard.summary)}.`,
        event: {
          type: GameEventType.BONUS_ANSWER,
          answerId: answer.id,
          text: heard.summary,
        },
      }
    }
  }
}
