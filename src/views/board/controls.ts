/** The board window's own buttons, named by the host's help too (D43). */
export const BoardControl = {
  SOUND_ON: 'Turn sound on',
  SOUND_OFF: 'Turn sound off',
  FULL_SCREEN: 'Full screen',
} as const

/** The key that puts the board full screen (and turns sound on). */
export const FULL_SCREEN_KEY = 'f'

/** The host's button that opens the board window. */
export const OPEN_BOARD = 'Open board window'
