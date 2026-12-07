import { useCallback, useState } from 'react'
import { readStored } from '../storage'

/** A string choice (theme, survey pack…) that is saved in the browser and restored on reload. */
export function usePersistentChoice<T extends string>(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: T,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() =>
    readStored(storage, key, isValid, fallback),
  )
  const choose = useCallback(
    (next: T) => {
      storage.setItem(key, next)
      setValue(next)
    },
    [storage, key],
  )
  return [value, choose]
}
