// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  buzz,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../engine/testFixtures'
import type { GameEvent, GameState } from '../engine/types'
import { DEFAULT_CONFIG, GameEventType, Team } from '../engine/types'
import { useState } from 'react'
import { applyEvent } from '../engine/engine'
import { FakeWebSocket } from '../test/fakeWebSocket'
import { STORAGE_KEYS } from '../storage'
import { freshHostRoom, NOT_HOST_CODE, RECONNECT_MS } from './relay'
import { useHostBuzzers } from './useHostBuzzers'

/** The hook in a game that plays what is entered, as the console's does. */
function usePlayedGame(start: GameState) {
  const [state, setState] = useState(start)
  return useHostBuzzers(state, (event) => {
    setState((s) => applyEvent(s, event))
    return true
  })
}

beforeEach(() => localStorage.clear())

const config = { ...DEFAULT_CONFIG, teamNames: { A: 'Smiths', B: 'Joneses' } }
const roomState = (over: object = {}) => ({
  t: 'state',
  names: { A: 'Smiths', B: 'Joneses' },
  armed: null,
  live: false,
  winner: null,
  presses: [],
  phones: { A: 1, B: 1 },
  host: true,
  ...over,
})

function host(
  state: GameState,
  dispatch = vi.fn<(event: GameEvent) => boolean>(() => true),
) {
  const view = renderHook(({ s }) => useHostBuzzers(s, dispatch), {
    initialProps: { s: state },
  })
  const ws = FakeWebSocket.last()
  act(() => ws.open())
  return { ...view, ws, dispatch }
}

const faceoff = run([startGame(config), startRound(), showQuestion])
const roomOf = (url: string) => url.match(/\/room\/([^?]+)/)?.[1] ?? ''

describe("the host's phone buzzers (D50)", () => {
  it("connects as this browser's room host, and tells the room the family names", () => {
    const { ws, result } = host(faceoff)
    expect(ws.url).toMatch(
      /^wss:\/\/.+\/room\/[A-Za-z0-9]{22}\?role=host&key=[A-Za-z0-9]{32}$/,
    )
    expect(ws.sent).toEqual([{ t: 'names', A: 'Smiths', B: 'Joneses' }])
    expect(result.current.joinUrl).toMatch(/#\/buzz\/[A-Za-z0-9]{22}$/)
  })

  it('turns the buttons on as the face-off question goes up', () => {
    const { ws } = host(faceoff)
    act(() => ws.receive(roomState()))
    expect(ws.sent.at(-1)).toEqual({
      t: 'arm',
      id: expect.stringMatching(/^1:q1:\d+$/),
    })
  })

  it('enters the first press as who answers first, and tells the TV', () => {
    const { ws, dispatch, result } = host(faceoff)
    act(() => ws.receive(roomState()))
    const { id } = ws.sent.at(-1) as { id: string }
    act(() => ws.receive({ t: 'buzz', family: 'B', id }))
    expect(dispatch).toHaveBeenCalledWith({
      type: GameEventType.FACEOFF_BUZZ,
      team: Team.B,
    })
    expect(result.current.buzzed?.team).toBe(Team.B)
    expect(result.current.phones).toEqual({ A: 1, B: 1 })
  })

  it('keeps the winner up on the phones when the press reaches the host before the room says so', () => {
    renderHook(() => usePlayedGame(faceoff))
    const ws = FakeWebSocket.last()
    act(() => ws.open())
    act(() => ws.receive(roomState()))
    const { id } = ws.sent.at(-1) as { id: string }
    act(() => ws.receive(roomState({ armed: id, live: true })))
    const before = ws.sent.length
    // The relay tells the host first, then everyone.
    act(() => ws.receive({ t: 'buzz', family: 'B', id }))
    expect(ws.sent.slice(before)).toEqual([])
    act(() => ws.receive(roomState({ armed: id, winner: 'B' })))
    expect(ws.sent.slice(before)).toEqual([])
  })

  it('takes no press when the host already clicked who was first (the fallback)', () => {
    const { ws, dispatch, rerender, result } = host(faceoff)
    act(() => ws.receive(roomState()))
    const { id } = ws.sent.at(-1) as { id: string }
    const clicked = run([
      startGame(config),
      startRound(),
      showQuestion,
      buzz(Team.A),
    ])
    rerender({ s: clicked })
    act(() => ws.receive(roomState({ armed: id, live: true })))
    expect(ws.sent.at(-1)).toEqual({ t: 'disarm' })
    act(() => ws.receive({ t: 'buzz', family: 'B', id }))
    expect(dispatch).not.toHaveBeenCalled()
    expect(result.current.buzzed).toBeNull()
  })

  it('turns the buttons off once the opening pair is done', () => {
    const { ws, rerender } = host(faceoff)
    act(() => ws.receive(roomState()))
    const { id } = ws.sent.at(-1) as { id: string }
    rerender({
      s: run([
        startGame(config),
        startRound(),
        showQuestion,
        buzz(Team.A),
        strike(),
        strike(),
      ]),
    })
    act(() => ws.receive(roomState({ armed: id, winner: 'A' })))
    expect(ws.sent.at(-1)).toEqual({ t: 'disarm' })
  })

  it('carries on with no phones and no relay: nothing is entered for the host', () => {
    const dispatch = vi.fn<(event: GameEvent) => boolean>(() => true)
    const { result } = renderHook(() => useHostBuzzers(faceoff, dispatch))
    // The relay never answers.
    expect(result.current.connected).toBe(false)
    expect(result.current.phones).toEqual({ A: 0, B: 0 })
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('keeps the buttons off until the host shows the question (D51)', () => {
    const hidden = run([startGame(config), startRound()])
    const { ws, rerender } = host(hidden)
    act(() => ws.receive(roomState()))
    const arms = () => ws.sent.filter((m) => (m as { t: string }).t === 'arm')
    expect(arms()).toEqual([])
    rerender({ s: run([showQuestion], hidden) })
    expect(arms()).toHaveLength(1)
  })

  it('turns the buttons on again when the host undoes clicking who was first', () => {
    const { ws, rerender } = host(faceoff)
    act(() => ws.receive(roomState()))
    const { id } = ws.sent.at(-1) as { id: string }
    act(() => ws.receive(roomState({ armed: id, live: true })))
    rerender({
      s: run([startGame(config), startRound(), showQuestion, buzz(Team.A)]),
    })
    expect(ws.sent.at(-1)).toEqual({ t: 'disarm' })
    act(() => ws.receive(roomState()))
    const before = ws.sent.length
    rerender({ s: faceoff })
    expect(ws.sent.slice(before)).toEqual([
      { t: 'arm', id: expect.stringMatching(/^1:q1:\d+$/) },
    ])
  })

  it('turns the buttons on again after the connection comes back to an empty room', () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const { ws } = host(faceoff)
    act(() => ws.receive(roomState()))
    expect(ws.sent.at(-1)).toMatchObject({ t: 'arm' })
    // Dropped before the room took it.
    act(() => ws.drop())
    act(() => vi.advanceTimersByTime(RECONNECT_MS))
    const again = FakeWebSocket.last()
    act(() => again.open())
    act(() => again.receive(roomState()))
    expect(again.sent.at(-1)).toMatchObject({ t: 'arm' })
  })

  it("makes a new room when the old one is no longer this browser's", () => {
    const { ws, result } = host(faceoff)
    const oldLink = result.current.joinUrl
    act(() => ws.drop(NOT_HOST_CODE))
    const fresh = FakeWebSocket.last()
    expect(fresh).not.toBe(ws)
    expect(roomOf(fresh.url)).not.toBe(roomOf(ws.url))
    expect(result.current.joinUrl).not.toBe(oldLink)
    expect(result.current.joinUrl).toContain(roomOf(fresh.url))
  })

  it('starts a new room for a new game, so phones from the last one are left behind', () => {
    const { ws, result } = host(faceoff)
    act(() => result.current.newRoom())
    const fresh = FakeWebSocket.last()
    expect(roomOf(fresh.url)).not.toBe(roomOf(ws.url))
    expect(result.current.joinUrl).toContain(roomOf(fresh.url))
    // And keeps it after a reload.
    host(faceoff)
    expect(roomOf(FakeWebSocket.last().url)).toBe(roomOf(fresh.url))
  })

  it("stays connected when the old room's connection says it closed only after the new one opened", () => {
    const { ws, result } = host(faceoff)
    const lateClose = ws.onclose
    act(() => result.current.newRoom())
    const fresh = FakeWebSocket.last()
    act(() => fresh.open())
    expect(fresh.sent).toEqual([{ t: 'names', A: 'Smiths', B: 'Joneses' }])
    act(() => lateClose?.({ code: 1005 }))
    expect(result.current.connected).toBe(true)
  })

  it('moves to the new room another host tab started, so the TV shows one code', () => {
    const { ws } = host(faceoff)
    const other = freshHostRoom(localStorage)
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEYS.BUZZER_ROOM }),
      )
    })
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED)
    expect(roomOf(FakeWebSocket.last().url)).toBe(other.id)
  })

  it('keeps the same room after a reload, so the phones stay joined', () => {
    const first = host(faceoff)
    const url = first.ws.url
    first.unmount()
    host(faceoff)
    expect(FakeWebSocket.last().url).toBe(url)
  })
})
