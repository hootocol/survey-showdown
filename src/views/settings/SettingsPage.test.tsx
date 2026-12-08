// @vitest-environment jsdom
import Anthropic from '@anthropic-ai/sdk'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { AiMessage } from '../../ai/errors'
import { fakeClaude } from '../../ai/fakeClaude'
import { STORAGE_KEYS } from '../../storage'
import { SettingsPage } from './SettingsPage'

beforeEach(() => localStorage.clear())
const button = (name: string) => screen.getByRole('button', { name })
const KEY = 'fake-key-secret-abcd'

describe('settings', () => {
  it('has the mic check for a two-mic face-off', () => {
    render(<SettingsPage />)
    expect(
      screen.getByRole('heading', { name: 'Mic check' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Start the mic check' }),
    ).toBeInTheDocument()
  })

  it('saves the API key in this browser, never showing it in full', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)
    expect(screen.getByText('No API key saved.')).toBeInTheDocument()
    const input = screen.getByLabelText('Anthropic API key')
    expect(input).toHaveAttribute('type', 'password')
    await user.type(input, KEY)
    await user.click(button('Save key'))
    expect(localStorage.getItem(STORAGE_KEYS.ANTHROPIC_API_KEY)).toBe(KEY)
    expect(
      screen.getByText('A key ending in abcd is saved.'),
    ).toBeInTheDocument()
    expect(input).toHaveValue('')
    expect(document.body.textContent).not.toContain('secret')
  })

  it('tests the saved key with Claude', async () => {
    localStorage.setItem(STORAGE_KEYS.ANTHROPIC_API_KEY, KEY)
    const user = userEvent.setup()
    const { claude, retrieve } = fakeClaude()
    render(<SettingsPage makeClaude={() => claude} />)
    await user.click(button('Test key'))
    expect(retrieve).toHaveBeenCalledOnce()
    expect(await screen.findByRole('status')).toHaveTextContent(
      'The key works.',
    )
  })

  it('says why a key failed its test', async () => {
    localStorage.setItem(STORAGE_KEYS.ANTHROPIC_API_KEY, KEY)
    const user = userEvent.setup()
    const { claude, retrieve } = fakeClaude()
    retrieve.mockRejectedValue(
      Anthropic.APIError.generate(401, undefined, 'x', new Headers()),
    )
    render(<SettingsPage makeClaude={() => claude} />)
    await user.click(button('Test key'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      AiMessage.BAD_KEY,
    )
  })

  it('says so when Save is pressed with nothing pasted', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)
    await user.click(button('Save key'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Paste your API key into the box first.',
    )
    expect(localStorage.getItem(STORAGE_KEYS.ANTHROPIC_API_KEY)).toBeNull()
  })

  it('clears the key', async () => {
    localStorage.setItem(STORAGE_KEYS.ANTHROPIC_API_KEY, KEY)
    const user = userEvent.setup()
    render(<SettingsPage />)
    await user.click(button('Clear key'))
    expect(localStorage.getItem(STORAGE_KEYS.ANTHROPIC_API_KEY)).toBeNull()
    expect(screen.getByText('No API key saved.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Test key' })).toBeNull()
  })
})
