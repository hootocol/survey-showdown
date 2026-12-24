// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BuzzerPanel } from './BuzzerPanel'
import { BuzzerPanelText } from './buzzerPanelText'

const names = { A: 'Smiths', B: 'Joneses' }
const joinUrl = 'https://example.test/#/buzz/abcdefghijklmnopqrstuv'

describe("the host's phone buzzer panel (D50)", () => {
  it('shows the code and link to join, and which family has a phone in', () => {
    render(
      <BuzzerPanel
        names={names}
        open
        buzzers={{
          joinUrl,
          connected: true,
          phones: { A: 1, B: 0 },
          buzzed: null,
          newRoom: () => {},
        }}
      />,
    )
    expect(
      screen.getByRole('img', { name: BuzzerPanelText.CODE }),
    ).toBeInTheDocument()
    const link = screen.getByRole('link', { name: joinUrl })
    expect(link).toHaveAttribute('href', joinUrl)
    // Never over the host's own console.
    expect(link).toHaveAttribute('target', '_blank')
    expect(
      screen.getByText(BuzzerPanelText.status(names, { A: 1, B: 0 })),
    ).toBeInTheDocument()
    expect(BuzzerPanelText.status(names, { A: 1, B: 0 })).toBe(
      'Smiths: phone ready. Joneses: no phone.',
    )
  })

  it("says the host clicks who was first when the relay can't be reached", () => {
    render(
      <BuzzerPanel
        names={names}
        open
        buzzers={{
          joinUrl,
          connected: false,
          phones: { A: 0, B: 0 },
          buzzed: null,
          newRoom: () => {},
        }}
      />,
    )
    expect(screen.getByText(BuzzerPanelText.NO_RELAY)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: BuzzerPanelText.CODE })).toBeNull()
  })

  it('is optional: it says the game plays the same without phones', () => {
    render(
      <BuzzerPanel
        names={names}
        open={false}
        buzzers={{
          joinUrl,
          connected: true,
          phones: { A: 0, B: 0 },
          buzzed: null,
          newRoom: () => {},
        }}
      />,
    )
    expect(screen.getByText(BuzzerPanelText.SUMMARY)).toBeInTheDocument()
    expect(screen.getByText(BuzzerPanelText.FALLBACK)).toBeInTheDocument()
  })
})
