import type Anthropic from '@anthropic-ai/sdk'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { STORAGE_KEYS } from '../storage'
import { createClaude } from './client'

type KeyStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const KEY = STORAGE_KEYS.ANTHROPIC_API_KEY
/** How much of a saved key is shown, so the host can tell keys apart. */
const SHOWN_CHARACTERS = 4

/**
 * The host's Anthropic API key, saved in this browser only, and a Claude client
 * for it (null without one). A key saved or cleared in another tab is picked up.
 */
export function useClaude(
  storage: KeyStorage,
  makeClaude: (apiKey: string) => Anthropic = createClaude,
) {
  const [apiKey, setApiKey] = useState(() => storage.getItem(KEY))

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === KEY) {
        setApiKey(storage.getItem(KEY))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storage])

  const claude = useMemo(
    () => (apiKey ? makeClaude(apiKey) : null),
    [apiKey, makeClaude],
  )

  /** Saves a key (trimmed); a blank one is ignored. Throws if storage refuses. */
  const saveKey = useCallback(
    (raw: string) => {
      const key = raw.trim()
      if (key === '') return
      storage.setItem(KEY, key)
      setApiKey(key)
    },
    [storage],
  )

  const clearKey = useCallback(() => {
    storage.removeItem(KEY)
    setApiKey(null)
  }, [storage])

  return {
    claude,
    keyEnding: apiKey ? apiKey.slice(-SHOWN_CHARACTERS) : null,
    saveKey,
    clearKey,
  }
}
