import type Anthropic from '@anthropic-ai/sdk'
import { useMemo } from 'react'
import { createClaude } from './client'
import type { KeyStorage } from './useApiKey'
import { useApiKey } from './useApiKey'

/** The host's API key (see useApiKey) and a Claude client for it, or null without one. */
export function useClaude(
  storage: KeyStorage,
  makeClaude: (apiKey: string) => Anthropic = createClaude,
) {
  const { apiKey, keyEnding, saveKey, clearKey } = useApiKey(storage)
  const claude = useMemo(
    () => (apiKey ? makeClaude(apiKey) : null),
    [apiKey, makeClaude],
  )
  return { claude, keyEnding, saveKey, clearKey }
}
