import type { TeamId } from '../../engine/types'
import { TEAMS } from '../../engine/types'
import { BuzzerWords } from '../../buzzers/buzzerWords'

/** What the host's phone buzzer panel says (D50). */
export const BuzzerPanelText = {
  SUMMARY: 'Phone buzzers (optional)',
  FALLBACK:
    'Without phones, the game plays the same: say who was first, call on them and click their family.',
  NO_RELAY:
    "The phone buzzers can't connect right now. Click who answered first, as usual.",
  CODE: BuzzerWords.JOIN_CODE,
  LINK: 'Or open this on the phone:',
  status: (names: Record<TeamId, string>, phones: Record<TeamId, number>) =>
    TEAMS.map(
      (team) =>
        `${names[team]}: ${(phones[team] > 0 ? BuzzerWords.PHONE_READY : BuzzerWords.NO_PHONE).toLowerCase()}.`,
    ).join(' '),
} as const
