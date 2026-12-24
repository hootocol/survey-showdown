import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { FakeWebSocket } from './fakeWebSocket'

// Vitest globals are off, so Testing Library can't register its own cleanup.
afterEach(() => cleanup())

// No test reaches the real buzzer relay (D50).
beforeEach(() => {
  FakeWebSocket.reset()
  globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket
})
