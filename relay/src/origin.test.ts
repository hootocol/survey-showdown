import { describe, expect, it } from 'vitest'
import { allowedOrigin, isRoomId } from './origin'

const self = 'https://survey-showdown-buzzers.example.workers.dev'

describe('who may open a room', () => {
  it('lets in the game site, local play and the test page', () => {
    expect(allowedOrigin('https://hootocol.github.io', self)).toBe(true)
    expect(allowedOrigin('http://localhost:5173', self)).toBe(true)
    expect(allowedOrigin('http://127.0.0.1', self)).toBe(true)
    expect(allowedOrigin(self, self)).toBe(true)
  })

  it('keeps out every other site, and a caller with no origin', () => {
    expect(allowedOrigin('https://example.com', self)).toBe(false)
    expect(allowedOrigin('https://hootocol.github.io.example.com', self)).toBe(
      false,
    )
    expect(allowedOrigin('http://localhost.example.com', self)).toBe(false)
    expect(allowedOrigin('https://localhost:5173', self)).toBe(false)
    expect(allowedOrigin(null, self)).toBe(false)
  })

  it('takes only a long random room id', () => {
    expect(isRoomId('AokkfCaL5uqfLruhMbekbq')).toBe(true)
    expect(isRoomId('short')).toBe(false)
    expect(isRoomId('AokkfCaL5uqfLruhMbekbq/../x')).toBe(false)
    expect(isRoomId('x'.repeat(65))).toBe(false)
  })
})
