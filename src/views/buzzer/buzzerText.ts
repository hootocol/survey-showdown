/** What a phone buzzer says (D50). */
export const BuzzerText = {
  PICK: 'Which family is this phone for?',
  CONNECTING: 'Connecting…',
  NO_HOST: "Waiting for the host's laptop",
  WAIT: 'Get ready for the face-off',
  PRESS: 'Press!',
  FIRST: 'You were first!',
  beatenBy: (family: string) => `${family} got there first`,
  CHANGE: 'Change family',
  BAD_LINK: "This buzzer link isn't complete. Scan the code on the TV again.",
} as const
