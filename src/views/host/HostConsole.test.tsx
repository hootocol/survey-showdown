// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import type { BoardSnapshot } from '../../sync/boardSync'
import { createBoardSync, SYNC_CHANNEL_NAME } from '../../sync/boardSync'
import { saveLibrary } from '../../surveys/library'
import { blankPack } from '../../surveys/testPacks'
import { buildQuestion } from '../../surveys/samples/build'
import { MEMBERS_HELP } from './GameSetup'
import { HostConsole } from './HostConsole'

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
      /^Face-off: over to Joneses\./,
    )
    // One buzz per pair.
    expect(screen.queryByRole('button', { name: /answer first/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: /wrong answer/i }))
    expect(card('Smiths')).toHaveTextContent('Answering')
    expect(card('Joneses')).toHaveClass('score--waiting')
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Face-off: over to Smiths\./,
    )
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
})
