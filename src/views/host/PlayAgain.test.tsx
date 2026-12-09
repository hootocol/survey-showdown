// @vitest-environment jsdom
import type Anthropic from '@anthropic-ai/sdk'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeClaude, fruitQuestion } from '../../ai/fakeClaude'
import { BONUS_QUESTIONS } from '../../engine/types'
import { generalPack } from '../../surveys/samples/generalPack'
import { holidayPack } from '../../surveys/samples/holidayPack'
import type { SurveyPack } from '../../surveys/types'
import { blankPack } from '../../surveys/testPacks'
import { PlayAgain } from './PlayAgain'

const button = (name: string | RegExp) => screen.getByRole('button', { name })
/** The form is fetched on first use: the first fetch in a run takes a moment. */
const LOADING = { timeout: 5000 }
/** A test that waits for the form: its load, then typing and Claude's reply. */
const WITH_LOADING = 15_000

function renderPlayAgain(
  props: {
    pack?: SurveyPack
    ownPacks?: SurveyPack[]
    rounds?: number
    claude?: Anthropic | null
  } = {},
) {
  const on = { packChange: vi.fn(), play: vi.fn(), generated: vi.fn() }
  const show = (pack: SurveyPack) => (
    <PlayAgain
      ownPacks={props.ownPacks ?? []}
      pack={pack}
      onPackChange={on.packChange}
      rounds={props.rounds ?? 4}
      onPlay={on.play}
      onGenerated={on.generated}
      primary
      claude={props.claude ?? null}
    />
  )
  const { rerender } = render(show(props.pack ?? generalPack))
  /** The console picks another set (from the list, or one Claude wrote). */
  const pick = (pack: SurveyPack) => rerender(show(pack))
  return { on, user: userEvent.setup(), pick }
}

beforeAll(() => import('../library/NewSetForm'), 60_000)
beforeEach(() => localStorage.clear())

describe('play again (D44)', () => {
  it('starts the next game on the question set the host picks', async () => {
    const { on, user } = renderPlayAgain()
    expect(
      screen.getByRole('region', { name: 'Play again' }),
    ).toHaveTextContent('Same families')
    await user.selectOptions(
      screen.getByLabelText('Question set'),
      'Holiday Party',
    )
    expect(on.packChange).toHaveBeenCalledWith(holidayPack.id)
    await user.click(button('Play again'))
    expect(on.play).toHaveBeenCalledOnce()
  })

  it("won't start a set that can't fill the rounds, and says why", async () => {
    const empty = { ...blankPack('2026-12-09T00:00:00Z'), title: 'Empty' }
    const { on, user, pick } = renderPlayAgain({
      pack: empty,
      ownPacks: [empty],
    })
    await user.click(button('Play again'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      '"Empty" needs at least 2 complete questions.',
    )
    expect(on.play).not.toHaveBeenCalled()
    // It goes once another set is the one picked.
    pick(generalPack)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it(
    'has Claude write a new set, then picks it',
    async () => {
      const { claude, prompt } = fakeClaude({
        title: 'Snack Attack',
        questions: [fruitQuestion('Name a snack'), fruitQuestion('Name a dip')],
        bonusQuestions: Array.from({ length: BONUS_QUESTIONS }, (_, i) =>
          fruitQuestion(`Quick ${i}`),
        ),
      })
      const { on, user } = renderPlayAgain({ claude })
      await user.click(button('Have Claude write a new set'))
      await user.type(
        await screen.findByLabelText('Topic', {}, LOADING),
        'snacks',
      )
      await user.click(button('Generate a question set'))
      expect(
        await screen.findByText(
          `Claude wrote 2 questions and ${BONUS_QUESTIONS} bonus questions.`,
        ),
      ).toBeInTheDocument()
      expect(prompt()).toContain('snacks')
      // Ready for another; Play again stays the main step.
      expect(screen.getByLabelText('Topic')).toHaveValue('')
      expect(
        [...document.querySelectorAll('.button--primary')].map(
          (b) => b.textContent,
        ),
      ).toEqual(['Play again'])
      expect(on.generated).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Snack Attack' }),
      )
    },
    WITH_LOADING,
  )

  it(
    'says where to add a Claude key when there is none',
    async () => {
      const { user } = renderPlayAgain({ claude: null })
      await user.click(button('Have Claude write a new set'))
      expect(
        await screen.findByRole('link', { name: 'Settings' }, LOADING),
      ).toHaveAttribute('href', '#/settings')
      expect(button('Generate a question set')).toBeDisabled()
    },
    WITH_LOADING,
  )
})
