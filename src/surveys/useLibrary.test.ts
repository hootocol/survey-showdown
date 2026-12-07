// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '../storage'
import { loadLibrary } from './library'
import { blankPack } from './testPacks'
import { SAMPLE_PACKS } from './samples'
import { LIBRARY_SAVE_FAILED, useLibrary } from './useLibrary'

const NOW = '2026-12-07T00:00:00Z'

describe('useLibrary', () => {
  beforeEach(() => localStorage.clear())

  it('lists the samples, then your own sets', () => {
    const { result } = renderHook(() => useLibrary(localStorage))
    expect(result.current.allPacks).toEqual(SAMPLE_PACKS)
    const pack = blankPack(NOW)
    act(() => result.current.savePack(pack))
    expect(result.current.allPacks).toEqual([...SAMPLE_PACKS, pack])
  })

  it('saves every change, replacing a set in place', () => {
    const { result } = renderHook(() => useLibrary(localStorage))
    const first = blankPack(NOW)
    const second = blankPack(NOW)
    act(() => result.current.savePack(first))
    act(() => result.current.savePack(second))
    act(() => result.current.savePack({ ...first, title: 'Renamed' }))
    expect(loadLibrary(localStorage).map((p) => p.title)).toEqual([
      'Renamed',
      'New question set',
    ])
  })

  it('deletes a set', () => {
    const { result } = renderHook(() => useLibrary(localStorage))
    const pack = blankPack(NOW)
    act(() => result.current.savePack(pack))
    act(() => result.current.deletePack(pack.id))
    expect(loadLibrary(localStorage)).toEqual([])
  })

  it('picks up changes made in another tab', () => {
    const { result } = renderHook(() => useLibrary(localStorage))
    const pack = blankPack(NOW)
    localStorage.setItem(STORAGE_KEYS.SURVEY_LIBRARY, JSON.stringify([pack]))
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.SURVEY_LIBRARY }),
      )
    })
    expect(result.current.packs).toEqual([pack])
  })

  it('notices another tab clearing all saved data', () => {
    const { result } = renderHook(() => useLibrary(localStorage))
    act(() => result.current.savePack(blankPack(NOW)))
    localStorage.clear()
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }))
    })
    expect(result.current.packs).toEqual([])
  })

  it('says so when the browser refuses to save', () => {
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full')
      },
    }
    const { result } = renderHook(() => useLibrary(refusing))
    act(() => result.current.savePack(blankPack(NOW)))
    expect(result.current.error).toBe(LIBRARY_SAVE_FAILED)
    expect(result.current.packs).toHaveLength(1)
  })
})
