/** Where a survey question (or pack) came from. AI answers are estimates, not real polls. */
export const SurveySource = {
  MANUAL: 'manual',
  AI: 'ai',
  MIXED: 'mixed',
} as const
export type SurveySource = (typeof SurveySource)[keyof typeof SurveySource]

/** A board holds 4 to 10 answers. */
export const MIN_ANSWERS = 4
export const MAX_ANSWERS = 10
/**
 * Bonus questions are ones most people answer the same way (D54): few answers
 * and a big top one, so the bonus goal can be reached without a perfect turn.
 */
export const BONUS_MAX_ANSWERS = 5
export const BONUS_MIN_TOP_POINTS = 40

export interface SurveyAnswer {
  id: string
  /** Shown on the tile, e.g. "Sandwiches". */
  text: string
  /** Number of people (out of `surveyed`) who gave this answer. */
  points: number
  /** Accepted alternates for answer matching, e.g. ["sandwich", "subs"]. */
  aliases: string[]
}

export interface SurveyQuestion {
  id: string
  text: string
  /** People surveyed; 100 by convention. */
  surveyed: number
  source: SurveySource
  answers: SurveyAnswer[]
}

export interface SurveyPack {
  id: string
  title: string
  description?: string
  author?: string
  createdAt: string
  source: SurveySource
  questions: SurveyQuestion[]
  /** Questions for the bonus round; without five, unplayed main questions are used. */
  bonusQuestions?: SurveyQuestion[]
}
