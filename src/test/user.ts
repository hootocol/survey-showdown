import userEvent from '@testing-library/user-event'

/**
 * A user for tests that play a whole game through the screens. No wait between
 * keystrokes: with it, these tests ran past Vitest's 5-second limit while the
 * full suite shared the machine.
 */
export const quickUser = () => userEvent.setup({ delay: null })
