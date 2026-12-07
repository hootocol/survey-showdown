import type { SurveyPack } from '../types'
import { generalPack } from './generalPack'
import { holidayPack } from './holidayPack'

export const SAMPLE_PACKS: readonly SurveyPack[] = [generalPack, holidayPack]

const SAMPLE_PACK_IDS: readonly unknown[] = SAMPLE_PACKS.map((p) => p.id)

export function isSamplePackId(value: unknown): value is string {
  return SAMPLE_PACK_IDS.includes(value)
}

export function findSamplePack(id: string): SurveyPack {
  return SAMPLE_PACKS.find((p) => p.id === id) ?? SAMPLE_PACKS[0]
}
