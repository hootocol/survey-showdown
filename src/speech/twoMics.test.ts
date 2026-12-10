// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '../storage'
import { clearTwoMics, readTwoMics, saveTwoMics } from './twoMics'

beforeEach(() => localStorage.clear())

describe('the two-mic face-off setting (PLAN Phase 9)', () => {
  it('is off until a mic check passes, and keeps the input it passed on', () => {
    expect(readTwoMics(localStorage)).toBeNull()
    saveTwoMics(localStorage, { deviceId: 'd1' })
    expect(readTwoMics(localStorage)).toEqual({ deviceId: 'd1' })
    clearTwoMics(localStorage)
    expect(readTwoMics(localStorage)).toBeNull()
  })

  it('reads anything unreadable as off', () => {
    for (const saved of ['{', '"on"', '{"swapped":"no"}', '{"deviceId":3}']) {
      localStorage.setItem(STORAGE_KEYS.TWO_MICS, saved)
      expect(readTwoMics(localStorage)).toBeNull()
    }
    // A setting saved before the lock-in (D47) still reads, input and all.
    localStorage.setItem(
      STORAGE_KEYS.TWO_MICS,
      '{"deviceId":null,"swapped":true}',
    )
    expect(readTwoMics(localStorage)).toEqual({ deviceId: null })
  })
})
