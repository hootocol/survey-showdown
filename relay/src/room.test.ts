import { describe, expect, it } from 'vitest'
import type { Client, Out, RoomState } from './room'
import { handle, newRoom, parseMessage } from './room'

const host: Client = { role: 'host' }
const phone = (family: 'A' | 'B' | null): Client => ({ role: 'phone', family })

/** Sends each message in turn, as the client given, at the time given. */
function play(
  steps: [Client, unknown, number?][],
  start: RoomState = newRoom(),
) {
  let state = start
  const out: Out[] = []
  for (const [client, msg, now = 0] of steps) {
    const result = handle(state, client, msg as never, now)
    state = result.state
    out.push(...result.out)
  }
  return { state, out }
}

const buzzes = (out: Out[]) => out.filter((o) => o.msg.t === 'buzz')

describe('a buzzer room', () => {
  it('gives the face-off to the first press once the buttons are live', () => {
    const { state, out } = play([
      [host, { t: 'arm', id: 'r1' }, 1000],
      [phone('B'), { t: 'press' }, 1150],
      [phone('A'), { t: 'press' }, 1180],
    ])
    expect(state.winner).toBe('B')
    expect(buzzes(out)).toEqual([
      { to: 'host', msg: { t: 'buzz', family: 'B', id: 'r1' } },
    ])
  })

  it("ignores a press while the host's laptop is away, so none is lost", () => {
    const armed = play([[host, { t: 'arm', id: 'r1' }, 1000]]).state
    const away = handle(armed, phone('B'), { t: 'press' }, 1100, false)
    expect(away.state).toEqual(armed)
    expect(away.out).toEqual([])
    // Back: the press counts.
    const back = handle(armed, phone('B'), { t: 'press' }, 1200, true)
    expect(back.state.winner).toBe('B')
  })

  it('says nothing for a message that changes nothing, so one phone cannot flood the room', () => {
    const named = play([
      [host, { t: 'names', A: 'Smiths', B: 'Joneses' }],
    ]).state
    expect(
      handle(named, host, { t: 'names', A: 'Smiths', B: 'Joneses' }, 0).out,
    ).toEqual([])
    expect(handle(named, host, { t: 'disarm' }, 0).out).toEqual([])
    expect(
      handle(named, phone('A'), { t: 'join', family: 'A' }, 0).out,
    ).toEqual([])
    // A real change still goes out.
    expect(
      handle(named, phone('A'), { t: 'join', family: 'B' }, 0).out,
    ).toHaveLength(1)
  })

  it("starts with the game's own names for the families", () => {
    expect(newRoom().names).toEqual({ A: 'Family A', B: 'Family B' })
  })

  it('ignores a press before the buttons go live', () => {
    const { state, out } = play([
      [phone('A'), { t: 'press' }],
      [host, { t: 'arm', id: 'r1' }],
      [phone('B'), { t: 'press' }],
    ])
    expect(state.winner).toBe('B')
    expect(buzzes(out)).toHaveLength(1)
  })

  it('records how far behind the other press came, for the test page', () => {
    const { state } = play([
      [host, { t: 'arm', id: 'r1' }, 1000],
      [phone('B'), { t: 'press' }, 1150],
      [phone('A'), { t: 'press' }, 1180],
      [phone('A'), { t: 'press' }, 1190],
    ])
    expect(state.presses).toEqual([
      { family: 'B', ms: 150 },
      { family: 'A', ms: 180 },
    ])
  })

  it('takes no press from a phone that has not picked its family', () => {
    const { state } = play([
      [host, { t: 'arm', id: 'r1' }],
      [phone(null), { t: 'press' }],
    ])
    expect(state.winner).toBeNull()
  })

  it('leaves the buttons to the host: a phone cannot turn them on', () => {
    const { state } = play([
      [phone('A'), { t: 'arm', id: 'r1' }],
      [phone('A'), { t: 'press' }],
    ])
    expect(state.armed).toBeNull()
    expect(state.winner).toBeNull()
  })

  it('keeps the winner when the host sends the same face-off again', () => {
    const { state } = play([
      [host, { t: 'arm', id: 'r1' }],
      [phone('A'), { t: 'press' }],
      [host, { t: 'arm', id: 'r1' }],
    ])
    expect(state.winner).toBe('A')
  })

  it('starts afresh for the next face-off, and when the host turns them off', () => {
    const next = play([
      [host, { t: 'arm', id: 'r1' }],
      [phone('A'), { t: 'press' }],
      [host, { t: 'arm', id: 'r2' }],
    ]).state
    expect(next).toMatchObject({ armed: 'r2', winner: null, presses: [] })
    const off = play([[host, { t: 'disarm' }]], next).state
    expect(off).toMatchObject({ armed: null, winner: null, presses: [] })
  })

  it('tells everyone the room has changed, and answers a ping only to its sender', () => {
    const { out } = play([
      [host, { t: 'names', A: 'Smiths', B: 'Joneses' }],
      [phone('A'), { t: 'ping', n: 7 }],
    ])
    expect(out).toEqual([
      { to: 'all', msg: { t: 'changed' } },
      { to: 'self', msg: { t: 'pong', n: 7 } },
    ])
  })

  it('lets a phone pick its family, and the host has none to pick', () => {
    const joined = handle(newRoom(), phone(null), { t: 'join', family: 'B' }, 0)
    expect(joined.join).toBe('B')
    expect(joined.out).toEqual([{ to: 'all', msg: { t: 'changed' } }])
    expect(
      handle(newRoom(), host, { t: 'join', family: 'B' }, 0).join,
    ).toBeUndefined()
  })
})

describe('reading what a client sent', () => {
  it('takes the messages it knows', () => {
    expect(parseMessage('{"t":"press"}')).toEqual({ t: 'press' })
    expect(parseMessage('{"t":"arm","id":"r1"}')).toEqual({
      t: 'arm',
      id: 'r1',
    })
    expect(parseMessage('{"t":"names","A":"Smiths","B":"Joneses"}')).toEqual({
      t: 'names',
      A: 'Smiths',
      B: 'Joneses',
    })
  })

  it('drops anything else: not JSON, unknown, the wrong shape, or too long', () => {
    for (const raw of [
      'press',
      '{"t":"shout"}',
      '{"t":"join","family":"C"}',
      '{"t":"arm"}',
      '{"t":"ping","n":"x"}',
      `{"t":"names","A":"${'x'.repeat(100)}","B":"b"}`,
      `{"t":"arm","id":"${'x'.repeat(600)}"}`,
    ]) {
      expect(parseMessage(raw)).toBeNull()
    }
  })
})
