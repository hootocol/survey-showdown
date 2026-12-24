// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardSnapshot, BoardStatus } from '../../sync/boardSync'
import { BOARD_POLL_MS, BOARD_SILENT_MS } from '../../sync/useSync'
import {
  createBoardSync,
  SYNC_CHANNEL_NAME,
  SyncMessageType,
} from '../../sync/boardSync'
import { saveLibrary } from '../../surveys/library'
import { loadHistory, saveHistory } from '../../engine/persistence'
import {
  bonusP1Answering,
  bonusP2Answering,
  bonusP2Answers,
  bonusRevealAll,
  faceoffWon,
  gameWonByA,
  play,
  reveal,
  startGame,
  startRound,
  strike,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { DEFAULT_CONFIG, GameEventType, Team } from '../../engine/types'
import { holidayPack } from '../../surveys/samples/holidayPack'
import type { SurveyPack, SurveyQuestion } from '../../surveys/types'
import { blankPack } from '../../surveys/testPacks'
import { buildQuestion } from '../../surveys/samples/build'
import { MEMBERS_HELP } from './GameSetup'
import { HostConsole } from './HostConsole'
import { saveTwoMics } from '../../speech/twoMics'

const fruitQuestion = (id: string, text: string) =>
  buildQuestion(id, text, [
    ['Apple', 40],
    ['Cherry', 30],
    ['Strawberry', 20],
    ['Plum', 5],
  ])

async function startSmithsVsJoneses() {
  return (await startSmithsVsJonesesWithUnmount()).user
}

async function startSmithsVsJonesesWithUnmount() {
  const user = userEvent.setup()
  const { unmount } = render(<HostConsole />)
  await user.clear(screen.getByLabelText('Family 1 name'))
  await user.type(screen.getByLabelText('Family 1 name'), 'Smiths')
  await user.clear(screen.getByLabelText('Family 2 name'))
  await user.type(screen.getByLabelText('Family 2 name'), 'Joneses')
  await user.selectOptions(screen.getByLabelText('Question set'), 'General Fun')
  await user.click(screen.getByRole('button', { name: 'Start game' }))
  await user.click(screen.getByRole('button', { name: 'Start round' }))
  return { user, unmount }
}

const answerButton = (name: RegExp) => screen.getByRole('button', { name })
const score = (family: string) =>
  within(screen.getByRole('group', { name: `${family} score` })).getByTestId(
    'score',
  )

describe('host console', () => {
  beforeEach(() => localStorage.clear())

  describe('getting the TV ready (D43)', () => {
    const item = (name: RegExp) => screen.getByRole('listitem', { name })
    const openBoard = (status: BoardStatus) => {
      const board = createBoardSync(
        new BroadcastChannel(SYNC_CHANNEL_NAME),
        () => {},
        () => status,
      )
      boards.push(board)
      return board
    }
    const boards: { close(): void }[] = []
    afterEach(async () => {
      vi.useRealTimers()
      boards.splice(0).forEach((b) => b.close())
      // Let the goodbyes land now, not in the next test's console.
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    it('lists what to fix before the first round, from what the board says', async () => {
      render(<HostConsole />)
      expect(item(/^Board window open: not ready/)).toHaveTextContent(
        'Click Open board window',
      )
      openBoard({ fullscreen: true, soundOn: false })
      await waitFor(() =>
        expect(item(/^Board window open: ready/)).toBeInTheDocument(),
      )
      expect(item(/^Board full screen: ready/)).toBeInTheDocument()
      expect(item(/^Sound on: not ready/)).toHaveTextContent(
        'Click Turn sound on in the board window',
      )
    })

    it('notices when the board window closes, or goes quiet', async () => {
      // Testing Library's waitFor hangs on faked timeouts; vi.waitFor doesn't.
      // The host's questions are faked too, or a slow run lets one through.
      vi.useFakeTimers({
        toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
      })
      render(<HostConsole />)
      const board = openBoard({ fullscreen: true, soundOn: true })
      await vi.waitFor(() =>
        expect(item(/^Board window open: ready/)).toBeInTheDocument(),
      )
      act(() => vi.advanceTimersByTime(BOARD_SILENT_MS - 100))
      expect(item(/^Board window open: ready/)).toBeInTheDocument()
      act(() => vi.advanceTimersByTime(100))
      expect(item(/^Board window open: not ready/)).toBeInTheDocument()
      board.sendStatus()
      await vi.waitFor(() =>
        expect(item(/^Board window open: ready/)).toBeInTheDocument(),
      )
      board.close()
      await vi.waitFor(() =>
        expect(item(/^Board window open: not ready/)).toBeInTheDocument(),
      )
    })

    it('asks the board how it is every couple of seconds, until it closes', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      // A board window stand-in that only counts the host's questions.
      const board = new BroadcastChannel(SYNC_CHANNEL_NAME)
      let asked = 0
      board.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (event.data.type === SyncMessageType.STATUS_REQUEST) asked += 1
      }
      boards.push(board)
      // Not vi.waitFor: with faked timers it moves the clock on as it checks.
      const settle = () => new Promise((resolve) => setTimeout(resolve, 50))
      const { unmount } = render(<HostConsole />)
      await settle()
      expect(asked).toBe(1)
      vi.advanceTimersByTime(BOARD_POLL_MS - 1)
      await settle()
      expect(asked).toBe(1)
      vi.advanceTimersByTime(1)
      await settle()
      expect(asked).toBe(2)
      unmount()
      vi.advanceTimersByTime(BOARD_POLL_MS * 3)
      await settle()
      expect(asked).toBe(2)
    })

    it('during play, warns about the first thing wrong on the TV', async () => {
      const board = openBoard({ fullscreen: false, soundOn: false })
      await startSmithsVsJoneses()
      expect(screen.queryByRole('listitem', { name: /ready/ })).toBeNull()
      // Full screen and sound are both off: one line, for full screen.
      await waitFor(() =>
        expect(screen.getAllByText(/^TV: /).map((p) => p.textContent)).toEqual([
          'TV: On the TV, click Full screen on the board, or press F.',
        ]),
      )
      board.close()
      await waitFor(() =>
        expect(screen.getByText(/^TV: /)).toHaveTextContent(
          'TV: Click Open board window, then drag it onto the TV.',
        ),
      )
    })
  })

  it('starts on the game setup screen', () => {
    render(<HostConsole />)
    expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled()
  })

  it('waits to show the first question until the board is on the TV (D36)', async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
    expect(screen.queryByRole('button', { name: /answer 1/i })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Open the board window and put it on the TV, then start the round.',
    )
    await user.click(screen.getByRole('button', { name: 'Start round' }))
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })

  it('starts a game on the first question of the chosen pack', async () => {
    await startSmithsVsJoneses()
    expect(
      screen.getByRole('heading', {
        name: 'Name something you might find in a junk drawer',
      }),
    ).toBeInTheDocument()
    expect(answerButton(/answer 1: batteries, 22 points/i)).toBeEnabled()
  })

  it('plays a round through a failed steal and banks the points', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(answerButton(/answer 1: batteries/i))
    await user.click(
      screen.getByRole('button', { name: 'Smiths won the face-off' }),
    )
    await user.click(screen.getByRole('button', { name: 'Play' }))
    const wrong = screen.getByRole('button', { name: /wrong answer/i })
    await user.click(wrong)
    await user.click(wrong)
    await user.click(wrong)
    expect(screen.getByRole('status')).toHaveTextContent(/joneses can steal/i)
    await user.click(wrong) // steal fails
    expect(score('Smiths')).toHaveTextContent('22')
    expect(score('Joneses')).toHaveTextContent('0')
  })

  it('only offers actions the rules allow', async () => {
    await startSmithsVsJoneses()
    // Nothing is on the board yet, so nobody can have won the face-off.
    expect(
      screen.getByRole('button', { name: 'Smiths won the face-off' }),
    ).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull()
  })

  it('undoes with the button and with Ctrl+Z, and redoes with Ctrl+Shift+Z', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(answerButton(/answer 2: rubber bands/i))
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(answerButton(/answer 2: rubber bands/i)).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Redo' }))
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()

    await user.keyboard('{Control>}z{/Control}')
    expect(answerButton(/answer 2: rubber bands/i)).toBeEnabled()
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()
  })

  it('resumes the game after the page reloads', async () => {
    const { user, unmount } = await startSmithsVsJonesesWithUnmount()
    await user.click(answerButton(/answer 3: tape/i))
    unmount() // simulate a reload
    render(<HostConsole />)
    expect(answerButton(/answer 3: tape/i)).toBeDisabled()
  })

  it('redoes with Ctrl+Y', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(answerButton(/answer 2: rubber bands/i))
    await user.keyboard('{Control>}z{/Control}')
    await user.keyboard('{Control>}y{/Control}')
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()
  })

  it('ignores undo shortcuts while a form field has focus', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(answerButton(/answer 2: rubber bands/i))
    screen.getByLabelText('Board theme').focus()
    await user.keyboard('{Control>}z{/Control}')
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()
  })

  it('ignores a held-down Ctrl+Z so it cannot rewind the whole game', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(answerButton(/answer 2: rubber bands/i))
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, repeat: true })
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()
  })

  it('marks which family is answering, and moves it to the stealers after three strikes', async () => {
    const user = await startSmithsVsJoneses()
    const card = (family: string) =>
      screen.getByRole('group', { name: `${family} score` })
    expect(card('Smiths')).toHaveTextContent('Face-off')
    await user.click(answerButton(/answer 1: batteries/i))
    await user.click(
      screen.getByRole('button', { name: 'Smiths won the face-off' }),
    )
    expect(card('Smiths')).toHaveTextContent('Play or pass?')
    await user.click(screen.getByRole('button', { name: 'Play' }))
    expect(card('Smiths')).toHaveTextContent('Playing')
    expect(card('Joneses')).not.toHaveTextContent('Playing')
    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByRole('button', { name: /wrong answer/i }))
    }
    expect(card('Joneses')).toHaveTextContent('Steal!')
    expect(card('Smiths')).not.toHaveTextContent('Playing')
    expect(card('Smiths')).toHaveClass('score--waiting')
  })

  it('lights up the face-off player answering, then the other one (D35)', async () => {
    const user = await startSmithsVsJoneses()
    const card = (family: string) =>
      screen.getByRole('group', { name: `${family} score` })
    await user.click(
      screen.getByRole('button', { name: 'Joneses answer first' }),
    )
    expect(card('Joneses')).toHaveTextContent('Answering')
    expect(card('Joneses')).toHaveClass('score--answering')
    expect(card('Smiths')).toHaveClass('score--waiting')
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Face-off: Joneses to answer\./,
    )
    // One buzz per pair.
    expect(screen.queryByRole('button', { name: /answer first/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Joneses missed' }))
    expect(card('Smiths')).toHaveTextContent('Answering')
    expect(card('Joneses')).toHaveClass('score--waiting')
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Face-off: Smiths to answer\./,
    )
  })

  it('goes one at a time after both miss, saying whose try it is (D48)', async () => {
    const user = await startSmithsVsJoneses()
    const card = (family: string) =>
      screen.getByRole('group', { name: `${family} score` })
    await user.click(
      screen.getByRole('button', { name: 'Joneses answer first' }),
    )
    await user.click(screen.getByRole('button', { name: 'Joneses missed' }))
    await user.click(screen.getByRole('button', { name: 'Smiths missed' }))
    // Back to the family that answered first; nobody buzzes in again.
    expect(card('Joneses')).toHaveTextContent('Answering')
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Face-off: Joneses to answer\./,
    )
    expect(
      screen.queryByRole('button', { name: /answer (first|next)/ }),
    ).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Joneses missed' }))
    expect(card('Smiths')).toHaveTextContent('Answering')
    expect(
      screen.getByRole('button', { name: 'Smiths missed' }),
    ).toBeInTheDocument()
  })

  it('asks which family answers next when both miss and nobody said who went first (D48)', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(screen.getByRole('button', { name: /wrong answer/i }))
    await user.click(screen.getByRole('button', { name: /wrong answer/i }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Both missed: pick which family answers next.',
    )
    expect(
      screen.queryByRole('button', { name: /wrong answer|missed/i }),
    ).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Smiths answer next' }))
    expect(
      screen.getByRole('button', { name: 'Smiths missed' }),
    ).toBeInTheDocument()
  })

  it('ends the face-off by itself once who answered first is known (D46)', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(
      screen.getByRole('button', { name: 'Joneses answer first' }),
    )
    await user.click(answerButton(/answer 1: batteries/i))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Joneses won the face-off. Play or pass?',
    )
    expect(
      screen.queryByRole('button', { name: /won the face-off/ }),
    ).toBeNull()
  })

  it('asks who won once a face-off nobody buzzed into is over (D46)', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(answerButton(/answer 1: batteries/i))
    expect(screen.getByRole('status')).toHaveTextContent(
      'The face-off is over: pick who won it.',
    )
    expect(answerButton(/answer 2: rubber bands/i)).toBeDisabled()
    expect(screen.queryByRole('button', { name: /wrong answer/i })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Smiths won the face-off' }),
    ).toBeEnabled()
  })

  it('shows face-off misses to the host', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(screen.getByRole('button', { name: /wrong answer/i }))
    expect(screen.getByText('Face-off misses 1')).toBeInTheDocument()
  })

  it('sends the board to an open board window', async () => {
    const received: BoardSnapshot[] = []
    const board = createBoardSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      (snapshot) => received.push(snapshot),
    )
    try {
      await startSmithsVsJoneses()
      await waitFor(() =>
        expect(received.at(-1)?.view.questionText).toBe(
          'Name something you might find in a junk drawer',
        ),
      )
      expect(JSON.stringify(received)).not.toContain('Batteries')
    } finally {
      board.close()
    }
  })

  it('tells the board window to hold the question while the mics lock in (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    // The browser's mics, still opening.
    vi.stubGlobal('navigator', {
      ...navigator,
      mediaDevices: { getUserMedia: () => new Promise(() => {}) },
    })
    const received: BoardSnapshot[] = []
    const board = createBoardSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      (snapshot) => received.push(snapshot),
    )
    try {
      await startSmithsVsJoneses()
      await waitFor(() =>
        expect(received.at(-1)?.mics).toEqual({
          waitingFor: null,
          locked: [],
          holdQuestion: true,
        }),
      )
    } finally {
      board.close()
      vi.unstubAllGlobals()
    }
  })

  it('asks for confirmation before starting a new game', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(screen.getByRole('button', { name: 'New game' }))
    expect(
      screen.getByRole('heading', {
        name: 'Name something you might find in a junk drawer',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Yes, end this game' }))
    expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled()
  })

  it('withdraws the new-game confirmation once play continues', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(screen.getByRole('button', { name: 'New game' }))
    await user.click(answerButton(/answer 1: batteries/i))
    expect(
      screen.queryByRole('button', { name: 'Yes, end this game' }),
    ).toBeNull()
    expect(screen.getByRole('button', { name: 'New game' })).toBeEnabled()
  })

  it('plays a set of your own from the library', async () => {
    const pack = {
      ...blankPack('2026-12-07T00:00:00Z'),
      title: 'Fruit',
      questions: [
        fruitQuestion('f1', 'Name a red fruit'),
        fruitQuestion('f2', 'Name a green fruit'),
      ],
    }
    saveLibrary(localStorage, [pack])
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.selectOptions(screen.getByLabelText('Question set'), 'Fruit')
    await user.clear(screen.getByLabelText('Round multipliers'))
    await user.type(screen.getByLabelText('Round multipliers'), '1')
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    await user.click(screen.getByRole('button', { name: 'Start round' }))
    expect(
      screen.getByRole('heading', { name: 'Name a red fruit' }),
    ).toBeInTheDocument()
  })

  it("won't start a set that isn't ready, and says why", async () => {
    saveLibrary(localStorage, [
      { ...blankPack('2026-12-07T00:00:00Z'), title: 'Empty' },
    ])
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.selectOptions(
      screen.getByLabelText('Question set'),
      'Empty (not ready)',
    )
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      '"Empty" needs at least 2 complete questions. Finish it under Question sets.',
    )
  })

  it('keeps playing the set the game started with, even if another is picked during an undo', async () => {
    const user = await startSmithsVsJoneses()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await user.selectOptions(
      screen.getByLabelText('Question set'),
      'Holiday Party',
    )
    await user.click(screen.getByRole('button', { name: 'Redo' }))
    await user.click(screen.getByRole('button', { name: 'Redo' }))
    expect(
      screen.getByRole('heading', {
        name: 'Name something you might find in a junk drawer',
      }),
    ).toBeInTheDocument()
    // Rounds after this one still come from the game's own set.
    await user.click(answerButton(/answer 1: batteries/i))
    await user.click(
      screen.getByRole('button', { name: 'Smiths won the face-off' }),
    )
    await user.click(screen.getByRole('button', { name: 'Play' }))
    for (let i = 0; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: /wrong answer/i }))
    }
    await user.click(screen.getByRole('button', { name: 'Next round' }))
    expect(
      screen.getByRole('heading', {
        name: 'Name a reason you might be late for work',
      }),
    ).toBeInTheDocument()
  })

  it('links to the question set library', () => {
    render(<HostConsole />)
    expect(screen.getByRole('link', { name: 'Question sets' })).toHaveAttribute(
      'href',
      '#/library',
    )
  })

  it('refuses more rounds than the pack has questions', async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.clear(screen.getByLabelText('Round multipliers'))
    await user.type(
      screen.getByLabelText('Round multipliers'),
      '1, 1, 1, 1, 1, 1, 1, 1',
    )
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/questions/i)
  })

  it('asks for a points-to-win target above zero', async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.clear(screen.getByLabelText('Points to win'))
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/points to win/i)
  })

  it("prompts for who's up, by name, following the show's order (D34)", async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.clear(screen.getByLabelText('Family 1 name'))
    await user.type(screen.getByLabelText('Family 1 name'), 'Smiths')
    await user.clear(screen.getByLabelText('Family 2 name'))
    await user.type(screen.getByLabelText('Family 2 name'), 'Joneses')
    await user.type(screen.getByLabelText('Smiths members'), ' Ann, Al,Amy ,')
    await user.type(screen.getByLabelText('Joneses members'), 'Bo, Bea')
    await user.selectOptions(
      screen.getByLabelText('Question set'),
      'General Fun',
    )
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    await user.click(screen.getByRole('button', { name: 'Start round' }))
    const status = () => screen.getByRole('status')
    const card = (family: string) =>
      screen.getByRole('group', { name: `${family} score` })

    expect(status()).toHaveTextContent(
      /^Face-off: Ann \(Smiths\) vs Bo \(Joneses\)\./,
    )
    expect(card('Smiths')).toHaveTextContent('Ann')
    expect(card('Joneses')).toHaveTextContent('Bo')
    await user.click(answerButton(/answer 1: batteries/i))
    await user.click(
      screen.getByRole('button', { name: 'Smiths won the face-off' }),
    )
    await user.click(screen.getByRole('button', { name: 'Play' }))
    expect(status()).toHaveTextContent(/^Smiths are playing: ask Al\./)
    const wrong = screen.getByRole('button', { name: /wrong answer/i })
    await user.click(wrong)
    expect(status()).toHaveTextContent(/^Smiths are playing: ask Amy\./)
    expect(card('Smiths')).toHaveTextContent('Amy')
    await user.click(wrong)
    await user.click(wrong)
    expect(status()).toHaveTextContent(
      /^Joneses can steal: they talk it over, then Bo answers\./,
    )
  })

  it('asks for up to 8 different names per family', async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    const members = screen.getByLabelText('Family A members')
    await user.type(members, 'Ann, Al, ann')
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveTextContent(MEMBERS_HELP)
    await user.clear(members)
    await user.type(members, 'a, b, c, d, e, f, g, h, i')
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveTextContent(MEMBERS_HELP)
    await user.clear(members)
    await user.type(members, 'a, b, c, d, e, f, g, h')
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a clear message for invalid round multipliers', async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.clear(screen.getByLabelText('Round multipliers'))
    await user.type(screen.getByLabelText('Round multipliers'), '1, two')
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/multipliers/i)
    expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled()
  })

  describe('playing again (D44)', () => {
    /** A finished game between the Smiths and the Joneses, saved as if played. */
    const saveGame = (events: GameEvent[], pack?: SurveyPack) => {
      const [start, ...rest] = events
      if (start.type !== GameEventType.START_GAME) throw new Error('no start')
      const config = {
        ...start.config,
        teamNames: { A: 'Smiths', B: 'Joneses' },
        teamMembers: { A: ['Ann', 'Al'], B: [] },
      }
      saveHistory(localStorage, {
        events: [{ ...start, config, ...(pack && { pack }) }, ...rest],
        redoStack: [],
      })
      return config
    }
    const bonusDone = () => [
      ...bonusP2Answering(),
      ...bonusP2Answers(),
      ...bonusRevealAll(),
    ]
    const playAgain = () => screen.queryByRole('region', { name: 'Play again' })

    it('starts the next game with the same families, on the set picked', async () => {
      const config = saveGame(bonusDone())
      const user = userEvent.setup()
      render(<HostConsole />)
      await user.selectOptions(
        within(playAgain()!).getByLabelText('Question set'),
        'Holiday Party',
      )
      await user.click(screen.getByRole('button', { name: 'Play again' }))

      const [start, ...rest] = loadHistory(localStorage)!.events
      expect(rest).toEqual([])
      expect(start).toMatchObject({ config, pack: { title: 'Holiday Party' } })
      expect(playAgain()).toBeNull()
      await user.click(screen.getByRole('button', { name: 'Start round' }))
      expect(
        screen.getByRole('heading', { name: holidayPack.questions[0].text }),
      ).toBeInTheDocument()
      expect(score('Smiths')).toHaveTextContent('0')
      // Undo goes back as far as the setup screen, not into the old game.
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    })

    it('is the next step once the bonus round is over', () => {
      saveGame(bonusDone())
      render(<HostConsole />)
      expect(
        [...document.querySelectorAll('.button--primary')].map(
          (b) => b.textContent,
        ),
      ).toEqual(['Play again'])
    })

    it('is offered, but not pushed, before the bonus round is played', () => {
      saveGame(gameWonByA())
      render(<HostConsole />)
      expect(
        within(playAgain()!).getByRole('button', { name: 'Play again' }),
      ).not.toHaveClass('button--primary')
    })

    /**
     * The Smiths win on a failed steal, so Cherry, Strawberry and Plum are
     * still hidden. `bonusQuestions` decides whether a bonus round can follow.
     */
    const wonWithAnswersHidden = (bonusQuestions: SurveyQuestion[]) => {
      const fruit = {
        ...blankPack('2026-12-09T00:00:00Z'),
        title: 'Fruit',
        questions: [
          fruitQuestion('f1', 'Name a red fruit'),
          fruitQuestion('f2', 'Name a green fruit'),
        ],
        bonusQuestions,
      }
      saveGame(
        [
          startGame({ ...DEFAULT_CONFIG, targetScore: 40 }),
          startRound(fruit.questions[0]),
          reveal('f1-a1'),
          faceoffWon(Team.A),
          play,
          strike(),
          strike(),
          strike(),
          strike(),
        ],
        fruit,
      )
    }
    const primary = () =>
      [...document.querySelectorAll('.button--primary')].map(
        (b) => b.textContent,
      )

    it('with no bonus round to play, waits for the last answers to go up', async () => {
      wonWithAnswersHidden([])
      const user = userEvent.setup()
      render(<HostConsole />)
      expect(primary()).toEqual(['Reveal the rest'])
      await user.click(screen.getByRole('button', { name: 'Reveal the rest' }))
      expect(primary()).toEqual(['Play again'])
    })

    it('with a bonus round to play, it too waits for the last answers', async () => {
      wonWithAnswersHidden(holidayPack.bonusQuestions!)
      const user = userEvent.setup()
      render(<HostConsole />)
      expect(primary()).toEqual(['Reveal the rest'])
      await user.click(screen.getByRole('button', { name: 'Reveal the rest' }))
      expect(primary()).toEqual(['Play the bonus round'])
    })

    it('stays out of the way while the bonus round is being played', () => {
      saveGame(bonusP1Answering())
      render(<HostConsole />)
      expect(playAgain()).toBeNull()
    })
  })
})
