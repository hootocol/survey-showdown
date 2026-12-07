import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { STORAGE_KEYS } from '../storage'
import { loadLibrary, saveLibrary } from './library'
import { SAMPLE_PACKS } from './samples'
import type { SurveyPack } from './types'

export const LIBRARY_SAVE_FAILED =
  'Your question sets could not be saved in this browser. Export them to keep a copy.'

type LibraryStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Your question sets, saved in the browser after every change. Another tab's
 * changes are picked up. The samples ship with the app and are listed first.
 */
export function useLibrary(storage: LibraryStorage) {
  const [packs, setPacks] = useState<SurveyPack[]>(() => loadLibrary(storage))
  const [error, setError] = useState<string | null>(null)
  // The latest list, so changes in one handler build on each other.
  const packsRef = useRef(packs)

  const commit = useCallback(
    (next: SurveyPack[]) => {
      packsRef.current = next
      setPacks(next)
      try {
        saveLibrary(storage, next)
        setError(null)
      } catch {
        setError(LIBRARY_SAVE_FAILED)
      }
    },
    [storage],
  )

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      // A null key: another tab cleared all saved data.
      if (event.key !== null && event.key !== STORAGE_KEYS.SURVEY_LIBRARY)
        return
      const next = loadLibrary(storage)
      packsRef.current = next
      setPacks(next)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storage])

  /** Adds the set, or replaces the one with its id. */
  const savePack = useCallback(
    (pack: SurveyPack) => {
      const current = packsRef.current
      const exists = current.some((p) => p.id === pack.id)
      commit(
        exists
          ? current.map((p) => (p.id === pack.id ? pack : p))
          : [...current, pack],
      )
    },
    [commit],
  )

  const deletePack = useCallback(
    (id: string) => commit(packsRef.current.filter((p) => p.id !== id)),
    [commit],
  )

  const allPacks = useMemo(() => [...SAMPLE_PACKS, ...packs], [packs])

  return { packs, allPacks, error, savePack, deletePack }
}
