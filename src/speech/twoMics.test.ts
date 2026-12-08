// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { Team } from '../engine/types'
import { STORAGE_KEYS } from '../storage'
import { channelTeam, clearTwoMics, readTwoMics, saveTwoMics } from './twoMics'

beforeEach(() => localStorage.clear())

describe('the two-mic face-off setting (PLAN Phase 9)', () => {
  it('is off until a mic check passes, and keeps the input it passed on', () => {
    expect(readTwoMics(localStorage)).toBeNull()
    saveTwoMics(localStorage, { deviceId: 'd1', swapped: true })
    expect(readTwoMics(localStorage)).toEqual({ deviceId: 'd1', swapped: true })
    clearTwoMics(localStorage)
    expect(readTwoMics(localStorage)).toBeNull()
  })

  it('reads anything unreadable as off', () => {
    for (const saved of [
      '{',
      '"on"',
      '{"swapped":"no"}',
      '{"deviceId":3,"swapped":false}',
    ]) {
      localStorage.setItem(STORAGE_KEYS.TWO_MICS, saved)
      expect(readTwoMics(localStorage)).toBeNull()
    }
    localStorage.setItem(
      STORAGE_KEYS.TWO_MICS,
      '{"deviceId":null,"swapped":false}',
    )
    expect(readTwoMics(localStorage)).toEqual({
      deviceId: null,
      swapped: false,
    })
  })

  it('gives mic 1 (the left channel, unless swapped) to family 1', () => {
    const straight = { deviceId: null, swapped: false }
    const swapped = { deviceId: null, swapped: true }
    expect(channelTeam(straight, 0)).toBe(Team.A)
    expect(channelTeam(straight, 1)).toBe(Team.B)
    expect(channelTeam(swapped, 0)).toBe(Team.B)
    expect(channelTeam(swapped, 1)).toBe(Team.A)
  })
})
