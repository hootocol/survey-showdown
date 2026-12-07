// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { bonusP1Answering, run } from '../../engine/testFixtures'
import { HostBonus } from './HostBonus'
import { HostConsole } from './HostConsole'

beforeEach(() => localStorage.clear())

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const status = () => screen.getByRole('status')

/** Smiths win at 20 points: a failed steal hands them the 22 banked for Batteries. */
async function smithsWinTheGame(
  setUp: (
    user: ReturnType<typeof userEvent.setup>,
  ) => Promise<void> = async () => {},
) {
  const user = userEvent.setup()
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

describe('bonus round on the host console', () => {
  it('is offered to the winning family once the game is won', async () => {
    await smithsWinTheGame()
    expect(status()).toHaveTextContent('Smiths win the game!')
    expect(button('Play the bonus round')).toBeEnabled()
  })

  it("starts with player 1's clock ready", async () => {
    await startBonus()
    expect(status()).toHaveTextContent(/send player 2 out/i)
    expect(button('Start the clock (20 seconds)')).toBeInTheDocument()
    expect(screen.getByText('Total 0 of 200')).toBeInTheDocument()
  })

  it('records each answer and moves on, coming back to a passed question', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
    expect(await screen.findByRole('timer')).toHaveTextContent(/^(20|19)$/)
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

  it('lets the host type what was said for an answer not on the survey', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
    await user.type(screen.getByLabelText('What they said'), 'Kiwi')
    await user.click(button('Not on the survey'))
    expect(row(1)).toHaveTextContent('Kiwi 0')
    // A fresh box for the next question.
    expect(screen.getByLabelText('What they said')).toHaveValue('')
  })

  it('puts what they said in the board, whichever answer it matched', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
    await user.type(screen.getByLabelText('What they said'), 'a green apple')
    await user.click(button('Apple, 38 points'))
    expect(row(1)).toHaveTextContent('a green apple 38')
    // Ready for the next answer straight away.
    expect(screen.getByLabelText('What they said')).toHaveFocus()
    expect(screen.getByLabelText('What they said')).toHaveValue('')
  })

  it('puts the words box and "Not on the survey" above the answer list', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
    const firstAnswer = button('Apple, 38 points')
    for (const control of [
      screen.getByLabelText('What they said'),
      button('Not on the survey'),
    ]) {
      expect(
        control.compareDocumentPosition(firstAnswer) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  it("reveals points one by one, then keeps player 1's answers up until hidden", async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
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

    await user.click(button("Hide player 1's answers"))
    expect(status()).toHaveTextContent(/bring player 2 back/i)
    expect(button('Start the clock (25 seconds)')).toBeInTheDocument()
  })

  it('starts each question with an empty "What they said", even after an undo', async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
    await user.click(button('Apple, 38 points'))
    // Typed for question 2 but never recorded, then back to question 1.
    await user.type(screen.getByLabelText('What they said'), 'Plum')
    await user.click(button('Undo'))
    expect(
      screen.getByRole('heading', { name: /question 1 of 5/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('What they said')).toHaveValue('')
  })

  it("asks player 2 to try again when they repeat player 1's answer", async () => {
    const user = await startBonus()
    await user.click(button('Start the clock (20 seconds)'))
    await user.click(button('Apple, 38 points'))
    await user.click(button('End turn'))
    for (let n = 1; n <= 5; n++) {
      await user.click(button(`Reveal answer ${n}'s points`))
    }
    await user.click(button("Hide player 1's answers"))

    await user.click(button('Start the clock (25 seconds)'))
    await user.click(button('Apple, 38 points — player 1 said this'))
    expect(screen.getByRole('alert')).toHaveTextContent(/try again/i)
    // Same question: the cursor is back in the words box for their next try.
    expect(screen.getByLabelText('What they said')).toHaveFocus()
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
    for (const seconds of [20, 25]) {
      await user.click(button(`Start the clock (${seconds} seconds)`))
      await user.click(button('End turn'))
      for (let n = 1; n <= 5; n++) {
        await user.click(button(`Reveal answer ${n}'s points`))
      }
      if (seconds === 20) await user.click(button("Hide player 1's answers"))
    }
    expect(status()).toHaveTextContent('0 points: 200 short of 200.')
  })

  it('uses the goal and clock lengths chosen at setup', async () => {
    const user = await smithsWinTheGame(async (u) => {
      await u.clear(screen.getByLabelText('Bonus points to win'))
      await u.type(screen.getByLabelText('Bonus points to win'), '150')
      await u.clear(screen.getByLabelText('Player 1 seconds'))
      await u.type(screen.getByLabelText('Player 1 seconds'), '15')
    })
    await user.click(button('Play the bonus round'))
    expect(screen.getByText('Total 0 of 150')).toBeInTheDocument()
    expect(button('Start the clock (15 seconds)')).toBeInTheDocument()
  })

  it('asks for bonus settings above zero', async () => {
    const user = userEvent.setup()
    render(<HostConsole />)
    await user.clear(screen.getByLabelText('Player 2 seconds'))
    await user.click(button('Start game'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bonus round points and seconds must be numbers above zero',
    )
  })

  it('keeps the typed words if the answer is refused', async () => {
    const user = userEvent.setup()
    render(<HostBonus state={run(bonusP1Answering())} dispatch={() => false} />)
    await user.type(screen.getByLabelText('What they said'), 'Kiwi')
    await user.click(button('Not on the survey'))
    expect(screen.getByLabelText('What they said')).toHaveValue('Kiwi')
  })
})
