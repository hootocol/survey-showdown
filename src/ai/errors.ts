import Anthropic from '@anthropic-ai/sdk'

/** What the host is told when a request to Claude fails. */
export const AiMessage = {
  BAD_KEY: 'Claude refused the API key. Check it in Settings.',
  NO_CREDIT:
    'Your Anthropic account is out of credit. Add some in the Anthropic Console.',
  RATE_LIMITED:
    'Too many requests to Claude just now. Wait a moment and try again.',
  BUSY: 'Claude is busy right now. Try again in a minute.',
  OFFLINE: "Couldn't reach Claude. Check the internet connection.",
  REFUSED: "Claude wouldn't write that. Try a different topic.",
  CUT_SHORT: "Claude's answer was cut short. Try asking for fewer questions.",
  NOTHING_USABLE: "Claude's questions weren't usable this time. Try again.",
  ALREADY_IN_SET: 'The set already has that question.',
  FAILED: 'Something went wrong asking Claude.',
  /** Judging an answer: refused, cut short or unreadable (the others are for writing questions). */
  NO_CALL:
    "Claude couldn't judge that answer. Listen again, or click the answer.",
} as const

/** A failure already put into words for the host. */
export class AiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AiError'
  }
}

/** How the API words running out of credit, which it sends as a 400. */
const NO_CREDIT_TEXT = /credit balance is too low/i

const outOfCredit = (error: unknown): boolean =>
  error instanceof Anthropic.BadRequestError &&
  NO_CREDIT_TEXT.test(error.message)

/**
 * The words for any failure. Never the raw error text: it isn't written for the
 * host, and must never risk showing request details such as the key.
 */
export function aiErrorMessage(error: unknown): string {
  if (error instanceof AiError) return error.message
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return AiMessage.BAD_KEY
  }
  if (error instanceof Anthropic.PaymentRequiredError || outOfCredit(error)) {
    return AiMessage.NO_CREDIT
  }
  if (error instanceof Anthropic.RateLimitError) return AiMessage.RATE_LIMITED
  // Before APIError: a connection failure is one, with no status.
  if (error instanceof Anthropic.APIConnectionError) return AiMessage.OFFLINE
  if (error instanceof Anthropic.APIError) {
    if (error.status !== undefined && error.status >= 500) return AiMessage.BUSY
    if (error.status !== undefined) {
      return `Something went wrong asking Claude (error ${error.status}).`
    }
  }
  return AiMessage.FAILED
}
