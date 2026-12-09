// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { generalPack } from '../../surveys/samples/generalPack'
import { MicMessage } from './mic'
import { PlayAgain } from './PlayAgain'

// Its own file: every import of the form fails here, as it would offline.
vi.mock('../library/NewSetForm', () => {
  throw new Error('offline')
})

describe('play again, when Claude’s code cannot be fetched (D44)', () => {
  it('says so, and the rest of the console carries on', async () => {
    const user = userEvent.setup()
    render(
      <PlayAgain
        ownPacks={[]}
        pack={generalPack}
        onPackChange={vi.fn()}
        rounds={4}
        onPlay={vi.fn()}
        onGenerated={vi.fn()}
        primary
      />,
    )
    await user.click(
      screen.getByRole('button', { name: 'Have Claude write a new set' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      MicMessage.LOAD_FAILED,
    )
    expect(screen.getByRole('button', { name: 'Play again' })).toBeEnabled()
  })
})
