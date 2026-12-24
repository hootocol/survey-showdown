// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest'
import { STORAGE_KEYS } from '../../storage'
import { FakeWebSocket } from '../../test/fakeWebSocket'
import { BuzzerPage } from './BuzzerPage'
import { BuzzerText } from './buzzerText'

const ROOM = 'abcdefghijklmnopqrstuv'
const state = (over: object = {}) => ({
  t: 'state',
  names: { A: 'Smiths', B: 'Joneses' },
  armed: null,
  live: false,
  winner: null,
  presses: [],
  phones: { A: 0, B: 0 },
  host: true,
  ...over,
})

beforeEach(() => {
  localStorage.clear()
  window.location.hash = `#/buzz/${ROOM}`
})
afterEach(() => {
  window.location.hash = ''
})

function open() {
  render(<BuzzerPage />)
  const ws = FakeWebSocket.last()
  act(() => ws.open())
  return ws
}

/** Full colour: to press, and for the family that was first. */
const BRIGHT = 'buzzer__pad--bright'
const pad = () => screen.getByRole('button', { name: /smiths|joneses/i })

describe("a family's phone buzzer (D50)", () => {
  it('joins the room on the TV code, and asks which family this phone is for', async () => {
    const ws = open()
    expect(ws.url).toMatch(new RegExp(`/room/${ROOM}\\?role=phone$`))
    act(() => ws.receive(state()))
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Joneses' }))
    expect(ws.sent).toEqual([{ t: 'join', family: 'B' }])
    expect(pad()).toHaveClass('buzzer--B')
  })

  it('presses on a touch, and says when it was first', () => {
    localStorage.setItem(`${STORAGE_KEYS.BUZZER_FAMILY}:${ROOM}`, 'A')
    const ws = open()
    act(() => ws.receive(state({ armed: '1:q1:1', live: true })))
    expect(pad()).toHaveTextContent(BuzzerText.PRESS)
    expect(pad()).toHaveClass(BRIGHT)
    act(() => {
      pad().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    })
    expect(ws.sent).toEqual([{ t: 'press' }])
    act(() => ws.receive(state({ armed: '1:q1:1', winner: 'A' })))
    expect(pad()).toHaveTextContent(BuzzerText.FIRST)
    expect(pad()).toHaveClass(BRIGHT)
  })

  it('says which family got there first when it was the other one', () => {
    localStorage.setItem(`${STORAGE_KEYS.BUZZER_FAMILY}:${ROOM}`, 'A')
    const ws = open()
    act(() => ws.receive(state({ armed: '1:q1:1', winner: 'B' })))
    expect(pad()).toHaveTextContent(BuzzerText.beatenBy('Joneses'))
    expect(pad()).not.toHaveClass(BRIGHT)
  })

  it('remembers its family, so a reload or a locked phone rejoins by itself', () => {
    localStorage.setItem(`${STORAGE_KEYS.BUZZER_FAMILY}:${ROOM}`, 'B')
    const ws = open()
    expect(ws.url).toMatch(/\?role=phone&family=B$/)
    // The address says which family: nothing more to send.
    expect(ws.sent).toEqual([])
    act(() => ws.receive(state()))
    expect(pad()).toHaveTextContent(BuzzerText.WAIT)
    expect(pad()).not.toHaveClass(BRIGHT)
  })

  it("says so while the host's laptop isn't there, and while it's connecting", () => {
    localStorage.setItem(`${STORAGE_KEYS.BUZZER_FAMILY}:${ROOM}`, 'A')
    render(<BuzzerPage />)
    expect(screen.getByText(BuzzerText.CONNECTING)).toBeInTheDocument()
    const ws = FakeWebSocket.last()
    act(() => ws.open())
    act(() => ws.receive(state({ host: false, armed: '1:q1:1', live: true })))
    expect(pad()).toHaveTextContent(BuzzerText.NO_HOST)
    // Nothing to press until it's back: a press then wouldn't count.
    expect(pad()).not.toHaveClass(BRIGHT)
  })

  it('joins its family once it connects, when it was picked before that', async () => {
    render(<BuzzerPage />)
    const ws = FakeWebSocket.last()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Family A' }))
    act(() => ws.open())
    expect(ws.sent).toEqual([{ t: 'join', family: 'A' }])
  })

  it('keeps the screen on as it comes back with its family saved', () => {
    const request = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'wakeLock', {
      value: { request },
      configurable: true,
    })
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, 'wakeLock')
    })
    localStorage.setItem(`${STORAGE_KEYS.BUZZER_FAMILY}:${ROOM}`, 'B')
    open()
    expect(request).toHaveBeenCalledWith('screen')
  })

  it("follows a new link opened in the same tab: another game's code", () => {
    const ws = open()
    const other = 'zyxwvutsrqponmlkjihgfe'
    act(() => {
      window.location.hash = `#/buzz/${other}`
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED)
    expect(FakeWebSocket.last().url).toMatch(new RegExp(`/room/${other}\\?`))
  })

  it('can change family', async () => {
    localStorage.setItem(`${STORAGE_KEYS.BUZZER_FAMILY}:${ROOM}`, 'A')
    const ws = open()
    act(() => ws.receive(state()))
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: BuzzerText.CHANGE }))
    expect(screen.getByRole('button', { name: 'Joneses' })).toBeInTheDocument()
  })

  it('says the link is broken when it has no room', () => {
    window.location.hash = '#/buzz/'
    render(<BuzzerPage />)
    expect(screen.getByText(BuzzerText.BAD_LINK)).toBeInTheDocument()
    expect(FakeWebSocket.instances).toHaveLength(0)
  })
})
