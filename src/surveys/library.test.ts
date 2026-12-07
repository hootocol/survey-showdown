// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '../storage'
import {
  blankPack,
  blankQuestion,
  duplicatePack,
  loadLibrary,
  saveLibrary,
} from './library'
import { generalPack } from './samples/generalPack'
import { SurveySource } from './types'

describe('question set library', () => {
  beforeEach(() => localStorage.clear())

  it('starts empty and keeps what is saved', () => {
    expect(loadLibrary(localStorage)).toEqual([])
    const packs = [blankPack('2026-12-07T00:00:00Z')]
    saveLibrary(localStorage, packs)
    expect(loadLibrary(localStorage)).toEqual(packs)
  })

  it('skips unreadable sets, keeping a backup of what was stored', () => {
    const stored = JSON.stringify([{ title: 7 }, generalPack])
    localStorage.setItem(STORAGE_KEYS.SURVEY_LIBRARY, stored)
    expect(loadLibrary(localStorage)).toEqual([generalPack])
    expect(localStorage.getItem(STORAGE_KEYS.SURVEY_LIBRARY_BACKUP)).toBe(
      stored,
    )

    localStorage.setItem(STORAGE_KEYS.SURVEY_LIBRARY, '{oops')
    expect(loadLibrary(localStorage)).toEqual([])
    expect(localStorage.getItem(STORAGE_KEYS.SURVEY_LIBRARY_BACKUP)).toBe(
      '{oops',
    )
  })

  it('makes no backup when everything reads cleanly', () => {
    saveLibrary(localStorage, [generalPack])
    loadLibrary(localStorage)
    expect(localStorage.getItem(STORAGE_KEYS.SURVEY_LIBRARY_BACKUP)).toBeNull()
  })

  it('makes a new empty set of your own', () => {
    const pack = blankPack('2026-12-07T00:00:00Z')
    expect(pack).toMatchObject({
      title: 'New question set',
      source: SurveySource.MANUAL,
      questions: [],
      bonusQuestions: [],
    })
  })

  it('starts a new question with four empty answers', () => {
    const question = blankQuestion()
    expect(question.text).toBe('')
    expect(question.surveyed).toBe(100)
    expect(question.answers).toHaveLength(4)
    expect(new Set(question.answers.map((a) => a.id)).size).toBe(4)
  })

  it('duplicates a set as an editable copy with its own id', () => {
    const copy = duplicatePack(generalPack, '2026-12-08T00:00:00Z')
    expect(copy.id).not.toBe(generalPack.id)
    expect(copy.title).toBe('General Fun (copy)')
    expect(copy.createdAt).toBe('2026-12-08T00:00:00Z')
    expect(copy.questions).toEqual(generalPack.questions)
    expect(copy.questions).not.toBe(generalPack.questions)
  })
})
