// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { FakeWebSocket } from '../../src/test/fakeWebSocket'
import { PROBE_PAGE } from './probe'

/** Runs the test page's script, as a phone that opened a room's link. */
function openAsPhone() {
  document.body.innerHTML = '<main id="app"></main>'
  window.history.replaceState(null, '', '/?room=AokkfCaL5uqfLruhMbekbq')
  const script = PROBE_PAGE.match(/<script>([\s\S]*)<\/script>/)?.[1] ?? ''
  // Its own scope, as a page's script has.
  new Function(script)()
  const ws = FakeWebSocket.last()
  ws.open()
  return ws
}

afterEach(() => localStorage.clear())

describe("the relay's test page", () => {
  it('shows family names as text, never as page code', () => {
    const ws = openAsPhone()
    ws.receive({
      t: 'state',
      names: { A: '<img src=x onerror=alert(1)>', B: 'Joneses' },
      armed: null,
      live: false,
      winner: null,
      presses: [],
      phones: { A: 0, B: 0 },
      host: true,
    })
    expect(document.querySelector('img')).toBeNull()
    expect(document.getElementById('fa')?.textContent).toBe(
      '<img src=x onerror=alert(1)>',
    )
  })
})
