// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '../storage'
import { duplicatePack, loadLibrary, saveLibrary } from './library'
import { blankPack } from './testPacks'
import { generalPack } from './samples/generalPack'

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

  it('duplicates a set as an editable copy with its own id', () => {
    const copy = duplicatePack(generalPack, '2026-12-08T00:00:00Z')
    expect(copy.id).not.toBe(generalPack.id)
    expect(copy.title).toBe('General Fun (copy)')
    expect(copy.createdAt).toBe('2026-12-08T00:00:00Z')
    expect(copy.questions).toEqual(generalPack.questions)
    expect(copy.questions).not.toBe(generalPack.questions)
  })
})
