import { useEffect } from 'react'
import { isTypingIn } from './keys'

/**
 * Ctrl/⌘+Z undoes; Ctrl/⌘+Shift+Z or Ctrl+Y redoes. Ignored while typing in a
 * field, and on key repeat so holding the keys can't rewind the whole game.
 */
export function useUndoShortcuts(undo: () => void, redo: () => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      if (isTypingIn(event.target)) return
      const key = event.key.toLowerCase()
      const action =
        key === 'z' && !event.shiftKey
          ? undo
          : (key === 'z' && event.shiftKey) || key === 'y'
            ? redo
            : null
      if (!action) return
      event.preventDefault()
      if (!event.repeat) action()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo, redo])
}
