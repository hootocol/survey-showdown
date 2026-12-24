// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Route, routeHref, useHashRoute } from './useHashRoute'

describe('hash routing', () => {
  afterEach(() => {
    window.location.hash = ''
  })

  it('shows the host console by default', () => {
    const { result } = renderHook(() => useHashRoute())
    expect(result.current).toBe(Route.HOST)
  })

  it('shows the board for #/board', () => {
    window.location.hash = routeHref(Route.BOARD)
    const { result } = renderHook(() => useHashRoute())
    expect(result.current).toBe(Route.BOARD)
  })

  it('follows hash changes', () => {
    const { result } = renderHook(() => useHashRoute())
    act(() => {
      window.location.hash = routeHref(Route.BOARD)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(result.current).toBe(Route.BOARD)
  })

  it("shows a phone's buzzer page for #/buzz/ and its room (D50)", () => {
    window.location.hash = '#/buzz/abcdefghijklmnopqrstuv'
    const { result } = renderHook(() => useHashRoute())
    expect(result.current).toBe(Route.BUZZ)
  })

  it('treats unknown hashes as the host console', () => {
    window.location.hash = '#/nowhere'
    const { result } = renderHook(() => useHashRoute())
    expect(result.current).toBe(Route.HOST)
  })
})
