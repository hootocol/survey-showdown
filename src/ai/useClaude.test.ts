// @vitest-environment jsdom
import Anthropic from '@anthropic-ai/sdk'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS } from '../storage'
import { useClaude } from './useClaude'

beforeEach(() => localStorage.clear())

describe('the Claude client', () => {
  it('has no client until a key is saved, then one for that key', () => {
    const { result } = renderHook(() => useClaude(localStorage))
    expect(result.current.claude).toBeNull()
    act(() => result.current.saveKey('  fake-key-1234  '))
    expect(localStorage.getItem(STORAGE_KEYS.ANTHROPIC_API_KEY)).toBe(
      'fake-key-1234',
    )
    expect(result.current.claude).toBeInstanceOf(Anthropic)
    expect(result.current.keyEnding).toBe('1234')
  })

  it('forgets the key when cleared, and ignores a blank one', () => {
    localStorage.setItem(STORAGE_KEYS.ANTHROPIC_API_KEY, 'fake-key-x')
    const { result } = renderHook(() => useClaude(localStorage))
    act(() => result.current.saveKey('   '))
    expect(result.current.claude).not.toBeNull()
    act(() => result.current.clearKey())
    expect(result.current.claude).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.ANTHROPIC_API_KEY)).toBeNull()
  })

  it('picks up a key saved in another tab', () => {
    const { result } = renderHook(() => useClaude(localStorage))
    localStorage.setItem(STORAGE_KEYS.ANTHROPIC_API_KEY, 'fake-key-other')
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.ANTHROPIC_API_KEY }),
      )
    })
    expect(result.current.claude).not.toBeNull()
  })
})
