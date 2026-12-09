// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveHistory } from '../../engine/persistence'
import {
  bonusP2Answering,
  bonusP2Answers,
  bonusRevealAll,
} from '../../engine/testFixtures'
import { loadLibrary } from '../../surveys/library'
import { generalPack } from '../../surveys/samples/generalPack'
import type { SurveyPack } from '../../surveys/types'
import { HostConsole } from './HostConsole'

const WRITTEN: SurveyPack = {
  ...structuredClone(generalPack),
  id: 'written',
  title: 'Snack Attack',
}

// Its own file: a stand-in for Claude's form, which hands over a written set.
vi.mock('../library/NewSetForm', () => ({
  default: ({ onGenerated }: { onGenerated: (pack: SurveyPack) => void }) => (
    <button type="button" onClick={() => onGenerated(WRITTEN)}>
      Stand-in: Claude wrote a set
    </button>
  ),
}))

beforeEach(() => localStorage.clear())

describe('playing again on a set Claude writes (D44)', () => {
  it('saves the new set to the library and picks it', async () => {
    saveHistory(localStorage, {
      events: [...bonusP2Answering(), ...bonusP2Answers(), ...bonusRevealAll()],
      redoStack: [],
    })
    const user = userEvent.setup()
    render(<HostConsole />)
    const playAgain = screen.getByRole('region', { name: 'Play again' })
    await user.click(
      within(playAgain).getByRole('button', {
        name: 'Have Claude write a new set',
      }),
    )
    await user.click(
      await screen.findByRole(
        'button',
        { name: 'Stand-in: Claude wrote a set' },
        { timeout: 5000 },
      ),
    )
    expect(loadLibrary(localStorage).map((p) => p.title)).toEqual([
      'Snack Attack',
    ])
    expect(within(playAgain).getByLabelText('Question set')).toHaveValue(
      'written',
    )
  })
})
