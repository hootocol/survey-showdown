import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import { AiError, aiErrorMessage, AiMessage } from './errors'

const status = (code: number) =>
  Anthropic.APIError.generate(code, undefined, 'x', new Headers())
const noCredit = Anthropic.APIError.generate(
  400,
  {
    type: 'error',
    error: {
      type: 'invalid_request_error',
      message:
        'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.',
    },
  },
  undefined,
  new Headers(),
)

describe('what to tell the host when Claude fails', () => {
  it.each([
    ['a refused key', status(401), AiMessage.BAD_KEY],
    ['a key without access', status(403), AiMessage.BAD_KEY],
    ['an account out of credit', status(402), AiMessage.NO_CREDIT],
    // What the API actually sends when the credit runs out: a 400.
    ['an account out of credit (a 400)', noCredit, AiMessage.NO_CREDIT],
    ['too many requests', status(429), AiMessage.RATE_LIMITED],
    ['an overloaded service', status(529), AiMessage.BUSY],
    ['a server error', status(500), AiMessage.BUSY],
    [
      'no connection',
      new Anthropic.APIConnectionError({ message: 'offline' }),
      AiMessage.OFFLINE,
    ],
    ['our own message', new AiError('Try fewer.'), 'Try fewer.'],
  ])('explains %s', (_label, error, message) => {
    expect(aiErrorMessage(error)).toBe(message)
  })

  it('gives the status of anything else, and never the raw error text', () => {
    expect(aiErrorMessage(status(400))).toBe(
      'Something went wrong asking Claude (error 400).',
    )
    expect(aiErrorMessage(new Error('secret details'))).toBe(AiMessage.FAILED)
  })
})
