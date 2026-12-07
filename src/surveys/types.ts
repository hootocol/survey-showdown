/** Where a survey question (or pack) came from. AI answers are estimates, not real polls. */
export const SurveySource = {
  MANUAL: 'manual',
  AI: 'ai',
  MIXED: 'mixed',
} as const
export type SurveySource = (typeof SurveySource)[keyof typeof SurveySource]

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
}
