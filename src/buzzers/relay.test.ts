// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeWebSocket } from '../test/fakeWebSocket'
import {
  freshHostRoom,
  hostRoom,
  joinLink,
  NOT_HOST_CODE,
  openRelay,
  parseRelayMessage,
  RECONNECT_MAX_MS,
  RECONNECT_MS,
  roomFromLink,
} from './relay'

const STATE = {
  t: 'state',
  names: { A: 'Smiths', B: 'Joneses' },
  armed: '1:q1:1',
  live: true,
  winner: null,
  presses: [],
  phones: { A: 1, B: 0 },
  host: true,
}

describe('the relay connection', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('opens the room, passes messages both ways, and says when it is connected', () => {
    const heard = vi.fn()
    const connected = vi.fn()
    const relay = openRelay(
      () => 'wss://relay.test/room/abc?role=phone',
      heard,
      connected,
    )
    const ws = FakeWebSocket.last()
    expect(ws.url).toBe('wss://relay.test/room/abc?role=phone')
    ws.open()
    expect(connected).toHaveBeenLastCalledWith(true)
    ws.receive(STATE)
    expect(heard).toHaveBeenCalledWith(STATE)
    relay.send({ t: 'press' })
    expect(ws.sent).toEqual([{ t: 'press' }])
    relay.close()
  })

  it('drops a message it cannot send while the connection is down', () => {
    const relay = openRelay(() => 'wss://relay.test/x', vi.fn(), vi.fn())
    expect(() => relay.send({ t: 'press' })).not.toThrow()
    relay.close()
  })

  it('connects again by itself when the connection drops, with the address as it is then', () => {
    const connected = vi.fn()
    let family = ''
    const relay = openRelay(
      () => `wss://relay.test/x${family}`,
      vi.fn(),
      connected,
    )
    FakeWebSocket.last().open()
    family = '?family=A'
    FakeWebSocket.last().drop()
    expect(connected).toHaveBeenLastCalledWith(false)
    vi.advanceTimersByTime(RECONNECT_MS)
    expect(FakeWebSocket.instances).toHaveLength(2)
    expect(FakeWebSocket.last().url).toBe('wss://relay.test/x?family=A')
    relay.close()
    // Closed on purpose: no more tries.
    FakeWebSocket.last().drop()
    vi.advanceTimersByTime(RECONNECT_MS * 10)
    expect(FakeWebSocket.instances).toHaveLength(2)
  })

  it('waits longer after each failed try, up to a limit, and starts over once connected', () => {
    openRelay(() => 'wss://relay.test/x', vi.fn(), vi.fn())
    const tries = () => FakeWebSocket.instances.length
    FakeWebSocket.last().drop()
    vi.advanceTimersByTime(RECONNECT_MS)
    expect(tries()).toBe(2)
    FakeWebSocket.last().drop()
    vi.advanceTimersByTime(RECONNECT_MS)
    expect(tries()).toBe(2)
    vi.advanceTimersByTime(RECONNECT_MS)
    expect(tries()).toBe(3)
    for (let i = 0; i < 10; i++) {
      FakeWebSocket.last().drop()
      vi.advanceTimersByTime(RECONNECT_MAX_MS)
    }
    expect(tries()).toBe(13)
    FakeWebSocket.last().open()
    FakeWebSocket.last().drop()
    vi.advanceTimersByTime(RECONNECT_MS)
    expect(tries()).toBe(14)
  })

  it('tries again at once when the phone wakes or the Wi-Fi comes back', () => {
    const relay = openRelay(() => 'wss://relay.test/x', vi.fn(), vi.fn())
    for (let i = 0; i < 5; i++) {
      FakeWebSocket.last().drop()
      vi.advanceTimersByTime(RECONNECT_MAX_MS)
    }
    FakeWebSocket.last().drop()
    const tries = FakeWebSocket.instances.length
    window.dispatchEvent(new Event('online'))
    expect(FakeWebSocket.instances).toHaveLength(tries + 1)
    FakeWebSocket.last().drop()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(FakeWebSocket.instances).toHaveLength(tries + 2)
    // Not while it's connected, nor once closed.
    FakeWebSocket.last().open()
    window.dispatchEvent(new Event('online'))
    expect(FakeWebSocket.instances).toHaveLength(tries + 2)
    relay.close()
    window.dispatchEvent(new Event('online'))
    expect(FakeWebSocket.instances).toHaveLength(tries + 2)
  })

  it("stops trying, and says so, when the room is not this host's", () => {
    const refused = vi.fn()
    openRelay(() => 'wss://relay.test/x', vi.fn(), vi.fn(), refused)
    FakeWebSocket.last().drop(NOT_HOST_CODE)
    expect(refused).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(RECONNECT_MAX_MS * 2)
    expect(FakeWebSocket.instances).toHaveLength(1)
  })

  it('ignores what it cannot read', () => {
    expect(parseRelayMessage('nope')).toBeNull()
    expect(parseRelayMessage('{"t":"shout"}')).toBeNull()
    expect(parseRelayMessage('{"t":"buzz","family":"C","id":"x"}')).toBeNull()
    expect(parseRelayMessage(JSON.stringify(STATE))).toEqual(STATE)
    expect(
      parseRelayMessage('{"t":"buzz","family":"A","id":"1:q1:1"}'),
    ).toEqual({ t: 'buzz', family: 'A', id: '1:q1:1' })
  })
})

describe('the host room', () => {
  it('is made once for this browser and kept', () => {
    const storage = new Map<string, string>()
    const store = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
    }
    const room = hostRoom(store)
    expect(room.id).toMatch(/^[A-Za-z0-9]{22}$/)
    expect(room.key).toMatch(/^[A-Za-z0-9]{32}$/)
    expect(hostRoom(store)).toEqual(room)
    // A new game gets a new room, kept from then on.
    const fresh = freshHostRoom(store)
    expect(fresh.id).not.toBe(room.id)
    expect(fresh.key).not.toBe(room.key)
    expect(hostRoom(store)).toEqual(fresh)
  })

  it('is joined by a link to the buzzer page, which the page reads back', () => {
    const link = joinLink(
      'https://example.test/survey-showdown/',
      'abcdefghijklmnopqrstuv',
    )
    expect(link).toBe(
      'https://example.test/survey-showdown/#/buzz/abcdefghijklmnopqrstuv',
    )
    expect(roomFromLink('#/buzz/abcdefghijklmnopqrstuv')).toBe(
      'abcdefghijklmnopqrstuv',
    )
    expect(roomFromLink('#/buzz/bad!')).toBeNull()
    expect(roomFromLink('#/host')).toBeNull()
  })
})
