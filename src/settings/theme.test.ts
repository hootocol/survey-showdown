// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '../storage'
import { DEFAULT_THEME, isTheme, Theme, THEME_LABELS } from './theme'
import { usePersistentChoice } from './usePersistentChoice'

const useTheme = () =>
  usePersistentChoice(localStorage, STORAGE_KEYS.THEME, isTheme, DEFAULT_THEME)

describe('theme setting', () => {
  beforeEach(() => localStorage.clear())

  it('defaults to the classic theme', () => {
    expect(DEFAULT_THEME).toBe(Theme.CLASSIC)
    expect(renderHook(useTheme).result.current[0]).toBe(Theme.CLASSIC)
  })

  it('remembers the chosen theme across reloads', () => {
    const first = renderHook(useTheme)
    expect(THEME_LABELS[Theme.THANKSGIVING]).toBe('Thanksgiving')
    expect(isTheme(Theme.THANKSGIVING)).toBe(true)
    act(() => first.result.current[1](Theme.HOLIDAY))
    expect(first.result.current[0]).toBe(Theme.HOLIDAY)
    first.unmount()
    expect(renderHook(useTheme).result.current[0]).toBe(Theme.HOLIDAY)
  })

  it('offers the seasonal themes by name (D40, D45)', () => {
    expect(Object.values(Theme).map((id) => THEME_LABELS[id])).toEqual([
      'Classic',
      'Holiday',
      'Thanksgiving',
      "New Year's",
      'Independence Day',
      'Beach',
    ])
    expect(isTheme('beach')).toBe(true)
  })

  it('falls back to the default for an unknown saved value', () => {
    localStorage.setItem(STORAGE_KEYS.THEME, 'disco')
    expect(renderHook(useTheme).result.current[0]).toBe(Theme.CLASSIC)
  })
})
