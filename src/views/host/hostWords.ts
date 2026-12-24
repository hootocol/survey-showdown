/** The host's button words. */
export const HostWords = {
  /** Puts the round's question on the TV and opens the face-off (D51). */
  SHOW_QUESTION: 'Show question',
} as const

/** What the host is told while the round's question isn't up yet (D51). */
export const SHOW_QUESTION_STATUS = `When the face-off players are ready, click ${HostWords.SHOW_QUESTION}: it goes up on the TV, and any phone buzzers turn on.`
