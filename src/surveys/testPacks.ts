/** Test helper: question sets to save and play in tests. */
import { createId } from './storedPack'
import type { SurveyPack } from './types'
import { SurveySource } from './types'

/** A set of your own with nothing in it yet. */
export function blankPack(createdAt: string): SurveyPack {
  return {
    id: createId(),
    title: 'New question set',
    createdAt,
    source: SurveySource.MANUAL,
    questions: [],
    bonusQuestions: [],
  }
}
