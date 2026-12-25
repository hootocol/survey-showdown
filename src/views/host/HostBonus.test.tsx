// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { HostConsole } from './HostConsole'
import { quickUser } from '../../test/user'

beforeEach(() => localStorage.clear())

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const status = () => screen.getByRole('status')

/** Smiths win at 20 points: a failed steal hands them the 22 banked for Batteries. */
async function smithsWinTheGame(
  setUp: (
    user: ReturnType<typeof userEvent.setup>,
  ) => Promise<void> = async () => {},
) {
  const user = quickUser()
  render(<HostConsole />)
  await setUp(user)
  await user.clear(screen.getByLabelText('Family 1 name'))
  await user.type(screen.getByLabelText('Family 1 name'), 'Smiths')
  await user.clear(screen.getByLabelText('Family 2 name'))
  await user.type(screen.getByLabelText('Family 2 name'), 'Joneses')
  await user.selectOptions(screen.getByLabelText('Question set'), 'General Fun')
  await user.clear(screen.getByLabelText('Points to win'))
  await user.type(screen.getByLabelText('Points to win'), '20')
  await user.click(button('Start game'))
  await user.click(button('Start round'))
  await user.click(button('Show question'))
  await user.click(button(/answer 1: batteries/i))
  await user.click(button('Smiths won the face-off'))
  await user.click(button('Play'))
  for (let i = 0; i < 4; i++) await user.click(button(/wrong answer/i))
  return user
}

async function startBonus() {
  const user = await smithsWinTheGame()
  await user.click(button('Play the bonus round'))
  return user
}

/** The host's record of one answer: the table row for question `n`. */
const row = (n: number) => screen.getByRole('row', { name: `Question ${n}` })

// Each test clicks through a whole game first; under a full parallel run the
// first one, which also pays for loading the console, can pass 5 seconds.
const WHOLE_GAME_MS = 20_000

describe('bonus round on the host console', { timeout: WHOLE_GAME_MS }, () => {
  it('is offered to the winning family once the game is won', async () => {
    await smithsWinTheGame()
    expect(status()).toHaveTextContent('Smiths win the game!')
    expect(button('Play the bonus round')).toBeEnabled()
  })

  it("starts with player 1's clock ready", async () => {
    await startBonus()
    expect(status()).toHaveTextContent(/send player 2 out/i)
    expect(button('Start the clock (40 seconds)')).toBeInTheDocument()
    expect(screen.getByText('Total 0 of 200')).toBeInTheDocument()
    // The host's script to read first, with the clock's length (D33).
    expect(
      screen.getByRole('note', { name: 'Read this to the player' }),
    ).toHaveTextContent(
      /^I'm gonna ask you five questions\. You've got 40 seconds\./,
    )
  })

  it('records each answer and moves on, coming back to a passed question', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (40 seconds)'))
    expect(await screen.findByRole('timer')).toHaveTextContent(/^(40|39)$/)
    expect(
      screen.getByRole('heading', { name: /question 1 of 5/i }),
    ).toHaveTextContent("Name a fruit you'd pack in a lunchbox")

    await user.click(button('Apple, 38 points'))
    await user.click(button('Pass'))
    await user.click(button('Hamster, 31 points'))
    await user.click(button('Not on the survey'))
    await user.click(button('Pepperoni, 42 points'))
    // Back to the passed question.
    expect(
      screen.getByRole('heading', { name: /question 2 of 5/i }),
    ).toBeInTheDocument()
    expect(row(1)).toHaveTextContent('Apple 38')
    expect(row(2)).toHaveTextContent('Passed')
    expect(row(4)).toHaveTextContent('Not on the survey 0')

    await user.click(button('Brush teeth, 30 points'))
    expect(status()).toHaveTextContent(/turn over player 1's points/i)
  })

  it('records an answer with one click: the answer given, or "Not on the survey"', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (40 seconds)'))
    // Nothing to type: the host only picks.
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.click(button('Not on the survey'))
    expect(row(1)).toHaveTextContent('Not on the survey 0')
    expect(
      screen.getByRole('heading', { name: /question 2 of 5/i }),
    ).toBeInTheDocument()
  })

  it('puts "Not on the survey", Pass and End turn above the answer list', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (40 seconds)'))
    const firstAnswer = button('Apple, 38 points')
    for (const name of ['Not on the survey', 'Pass', 'End turn']) {
      expect(
        button(name).compareDocumentPosition(firstAnswer) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  it("reveals points one by one, then keeps player 1's answers up until hidden", async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (40 seconds)'))
    await user.click(button('Apple, 38 points'))
    await user.click(button('End turn'))
    expect(status()).toHaveTextContent(/turn over player 1's points/i)
    for (let n = 1; n <= 5; n++) {
      await user.click(button(`Reveal answer ${n}'s points`))
    }
    expect(status()).toHaveTextContent(
      'Player 1 scored 38. Hide their answers before player 2 comes back.',
    )
    expect(
      screen.queryByRole('button', { name: /start the clock/i }),
    ).toBeNull()

    // Player 1's script is gone once their clock starts.
    expect(screen.queryByRole('note')).toBeNull()

    await user.click(button("Hide player 1's answers"))
    expect(status()).toHaveTextContent(/bring player 2 back/i)
    expect(button('Start the clock (50 seconds)')).toBeInTheDocument()
    expect(
      screen.getByRole('note', { name: 'Read this to the player' }),
    ).toHaveTextContent(
      /^Your partner had a tough round: 38 points\. You need 162 to win\..*You've got 50 seconds\./,
    )
  })

  it("asks player 2 to try again when they repeat player 1's answer", async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (40 seconds)'))
    await user.click(button('Apple, 38 points'))
    await user.click(button('End turn'))
    for (let n = 1; n <= 5; n++) {
      await user.click(button(`Reveal answer ${n}'s points`))
    }
    await user.click(button("Hide player 1's answers"))

    await user.click(button('Start the clock (50 seconds)'))
    await user.click(button('Apple, 38 points — player 1 said this'))
    expect(screen.getByRole('alert')).toHaveTextContent(/try again/i)
    expect(
      screen.getByRole('heading', { name: /question 1 of 5/i }),
    ).toBeInTheDocument()

    await user.click(button('Banana, 24 points'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(within(row(1)).getAllByRole('cell').at(-1)).toHaveTextContent(
      'Banana 24',
    )
  })

  it('says how it ended', async () => {
    const user = await startBonus()
    for (const seconds of [40, 50]) {
      await user.click(button(`Start the clock (${seconds} seconds)`))
      await user.click(button('End turn'))
      for (let n = 1; n <= 5; n++) {
        await user.click(button(`Reveal answer ${n}'s points`))
      }
      if (seconds === 40) await user.click(button("Hide player 1's answers"))
    }
    expect(status()).toHaveTextContent('0 points: 200 short of 200.')
    // Then the top answers, one question at a time.
    for (let n = 1; n <= 5; n++) {
      await user.click(button(`Show the top answer to question ${n}`))
    }
    expect(
      screen.queryByRole('button', { name: /show the top answer/i }),
    ).toBeNull()
  })

  it('has the family pick its two players by name, and calls them that (D34)', async () => {
    const user = await smithsWinTheGame(async (u) => {
      await u.type(screen.getByLabelText('Family A members'), 'Ann, Al, Amy')
    })
    const first = screen.getByLabelText('Bonus player 1')
    const second = screen.getByLabelText('Bonus player 2')
    // The first two in line, until the family picks.
    expect(first).toHaveValue('Ann')
    expect(second).toHaveValue('Al')
    await user.selectOptions(second, 'Ann')
    expect(button('Play the bonus round')).toBeDisabled()
    expect(screen.getByText('Pick two different players.')).toBeInTheDocument()
    await user.selectOptions(first, 'Amy')
    // A name the host picked for player 2 stays, even once player 1 takes it.
    await user.selectOptions(second, 'Al')
    await user.selectOptions(first, 'Al')
    expect(second).toHaveValue('Al')
    await user.selectOptions(first, 'Amy')
    await user.selectOptions(second, 'Ann')
    await user.click(button('Play the bonus round'))
    expect(status()).toHaveTextContent(/^Smiths: send Ann out of earshot\./)
    expect(
      screen.getByRole('columnheader', { name: 'Amy' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Ann' }),
    ).toBeInTheDocument()
    await user.click(button('Start the clock (40 seconds)'))
    expect(status()).toHaveTextContent('click what Amy says')
    await user.click(button('Apple, 38 points'))
    await user.click(button('End turn'))
    expect(status()).toHaveTextContent("Turn over Amy's points")
    for (let n = 1; n <= 5; n++) {
      await user.click(button(`Reveal answer ${n}'s points`))
    }
    expect(status()).toHaveTextContent(
      'Amy scored 38. Hide their answers before Ann comes back.',
    )
    await user.click(button("Hide Amy's answers"))
    expect(status()).toHaveTextContent(
      /^Bring Ann back: Amy's answers are hidden/,
    )
    await user.click(button('Start the clock (50 seconds)'))
    await user.click(button('Apple, 38 points — Amy said this'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Same as Amy: ask them to try again.',
    )
  })

  it("defaults bonus player 2 to the first in line who isn't player 1", async () => {
    const user = await smithsWinTheGame(async (u) => {
      await u.type(screen.getByLabelText('Family A members'), 'Ann, Al, Amy')
    })
    await user.selectOptions(screen.getByLabelText('Bonus player 1'), 'Al')
    expect(screen.getByLabelText('Bonus player 2')).toHaveValue('Ann')
    expect(button('Play the bonus round')).toBeEnabled()
  })

  it("doesn't ask for bonus players when the family named fewer than two", async () => {
    await smithsWinTheGame(async (u) => {
      await u.type(screen.getByLabelText('Family A members'), 'Ann')
    })
    expect(screen.queryByLabelText('Bonus player 1')).toBeNull()
    expect(button('Play the bonus round')).toBeEnabled()
  })

  it('uses the goal and clock lengths chosen at setup', async () => {
    const user = await smithsWinTheGame(async (u) => {
      await u.clear(screen.getByLabelText('Bonus points needed'))
      await u.type(screen.getByLabelText('Bonus points needed'), '150')
      await u.clear(screen.getByLabelText('Bonus seconds for player 1'))
      await u.type(screen.getByLabelText('Bonus seconds for player 1'), '15')
    })
    await user.click(button('Play the bonus round'))
    expect(screen.getByText('Total 0 of 150')).toBeInTheDocument()
    expect(button('Start the clock (15 seconds)')).toBeInTheDocument()
  })

  it('asks for bonus settings above zero', async () => {
    const user = quickUser()
    render(<HostConsole />)
    await user.clear(screen.getByLabelText('Bonus seconds for player 2'))
    await user.click(button('Start game'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bonus round points and seconds must be numbers above zero',
    )
  })
})
