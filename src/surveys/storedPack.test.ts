import { describe, expect, it } from 'vitest'
import { generalPack } from './samples/generalPack'
import { readPack } from './storedPack'

describe('stored question sets', () => {
  it('reads a stored set as it is, ids included', () => {
    expect(readPack(JSON.parse(JSON.stringify(generalPack)))).toEqual(
      generalPack,
    )
    expect(readPack({ title: 7 })).toBeNull()
  })

  it('keeps a stored set whose points were lost (saved as null), flagged as 0', () => {
    const stored = JSON.parse(JSON.stringify(generalPack))
    stored.questions[0].answers[0].points = null
    expect(readPack(stored)!.questions[0].answers[0].points).toBe(0)
  })

  it('treats a number too big to store as no points yet', () => {
    const stored = JSON.parse(JSON.stringify(generalPack))
    stored.questions[0].answers[0].points = Infinity
    expect(readPack(stored)!.questions[0].answers[0].points).toBe(0)
  })

  it('refuses a stored set with an id missing', () => {
    const stored = JSON.parse(JSON.stringify(generalPack))
    delete stored.questions[0].answers[0].id
    expect(readPack(stored)).toBeNull()
  })
})
