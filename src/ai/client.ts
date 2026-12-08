import Anthropic from '@anthropic-ai/sdk'

/**
 * A Claude client for the host's own key. The browser calls Anthropic directly:
 * acceptable only because it's the user's key on their own machine, never a key
 * built into the site (PLAN §7.4).
 */
export function createClaude(
  apiKey: string,
  limits: { timeout?: number; maxRetries?: number } = {},
): Anthropic {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, ...limits })
}
