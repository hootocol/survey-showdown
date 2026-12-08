const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** Whether a key press is going into a field, where the keys are the field's own. */
export function isTypingIn(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return (
    !!element && (TYPING_TAGS.has(element.tagName) || element.isContentEditable)
  )
}
