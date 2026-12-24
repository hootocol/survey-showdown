// @vitest-environment jsdom
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyEvent, canApply } from '../../engine/engine'
import { DEFAULT_CONFIG } from '../../engine/types'
import {
  buzz,
  faceoffWon,
  gameWonByA,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { Team } from '../../engine/types'
import { HostGame } from './HostGame'
import { HostWords, SHOW_QUESTION_STATUS } from './hostWords'

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('host game screen', () => {
  it("can't start the bonus round when the pack has no questions left for it", () => {
    render(
      <HostGame
        state={run(gameWonByA())}
        upcoming={null}
        bonusQuestions={null}
        dispatch={() => true}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Play the bonus round' }),
    ).toBeDisabled()
    expect(screen.getByText(/five questions left/i)).toBeInTheDocument()
  })
})

describe('the face-off without its two mics (D49)', () => {
  it('leaves the mics alone even with a two-mic setting saved before', async () => {
    // The key a passed mic check saved under before D49 (no constant now).
    localStorage.setItem(
      'survey-showdown:two-mics',
      JSON.stringify({ deviceId: null }),
    )
    const getUserMedia = vi.fn(() => new Promise<MediaStream>(() => {}))
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } })
    render(
      <HostGame
        state={run([startGame(), startRound(), showQuestion])}
        upcoming={null}
        bonusQuestions={null}
        dispatch={() => true}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Family A answer first' }),
    ).toBeInTheDocument()
    // Past any first await before a mic would open.
    await act(async () => {})
    expect(getUserMedia).not.toHaveBeenCalled()
  })
})

describe('showing the question (D51)', () => {
  function Played() {
    const [state, setState] = useState(() => run([startGame(), startRound()]))
    return (
      <HostGame
        state={state}
        upcoming={null}
        bonusQuestions={null}
        dispatch={(event) => {
          if (!canApply(state, event)) return false
          setState(applyEvent(state, event))
          return true
        }}
      />
    )
  }

  it('waits for the host to show the question before the face-off starts', async () => {
    render(<Played />)
    expect(screen.getByRole('status')).toHaveTextContent(SHOW_QUESTION_STATUS)
    expect(
      screen.queryByRole('button', { name: /answer first/ }),
    ).not.toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: HostWords.SHOW_QUESTION }),
    )
    expect(
      screen.queryByRole('button', { name: HostWords.SHOW_QUESTION }),
    ).not.toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: /answer first/ }),
    ).toHaveLength(2)
  })
})

describe('whose try it is in the face-off (D48)', () => {
  const named = {
    ...DEFAULT_CONFIG,
    teamNames: { A: 'Smiths', B: 'Joneses' },
    teamMembers: { A: ['Ann', 'Al'], B: ['Bo', 'Bea'] },
  }
  const show = (...events: GameEvent[]) =>
    render(
      <HostGame
        state={run([startGame(named), startRound(), showQuestion, ...events])}
        upcoming={null}
        bonusQuestions={null}
        dispatch={() => true}
      />,
    )

  it('names the player on the miss button, and in the status', () => {
    show(buzz(Team.A), strike(), strike())
    expect(
      screen.getByRole('button', { name: 'Al (Smiths) missed' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Face-off: Al \(Smiths\) to answer\./,
    )
  })

  it('keeps the plain wrong-answer button outside a face-off turn', () => {
    show()
    expect(
      screen.getByRole('button', { name: /wrong answer/i }),
    ).toBeInTheDocument()
  })

  it('goes back to the plain wrong-answer button once the face-off is won', () => {
    // The host ends it while Joneses' challenger is still to answer.
    show(
      buzz(Team.A),
      strike(),
      strike(),
      reveal('q1-chips'),
      faceoffWon(Team.A),
      play,
    )
    expect(
      screen.getByRole('button', { name: /wrong answer/i }),
    ).toBeInTheDocument()
  })
})

describe('after a round', () => {
  /** A's round, won when B's steal misses: Blanket, Chips and Drinks unsaid. */
  const stealMissed = (targetScore = DEFAULT_CONFIG.targetScore) => [
    startGame({ ...DEFAULT_CONFIG, targetScore }),
    startRound(),
    showQuestion,
    reveal('q1-sandwiches'),
    faceoffWon(Team.A),
    play,
    strike(),
    strike(),
    strike(),
    strike(),
  ]

  function played(events: GameEvent[]) {
    function Live() {
      const [state, setState] = useState(() => run(events))
      const dispatch = (event: GameEvent) => {
        if (!canApply(state, event)) return false
        setState(applyEvent(state, event))
        return true
      }
      return (
        <HostGame
          state={state}
          dispatch={dispatch}
          upcoming={null}
          bonusQuestions={null}
        />
      )
    }
    render(<Live />)
    return userEvent.setup()
  }
  const answer = (name: RegExp) => screen.getByRole('button', { name })

  it.each([
    ['a round', DEFAULT_CONFIG.targetScore],
    ['the round that wins the game', 30],
  ])(
    'lets the host show the answers nobody gave after %s',
    async (_, target) => {
      const user = played(stealMissed(target))
      await user.click(answer(/answer 2: blanket/i))
      expect(answer(/answer 2: blanket, 25 points — shown/i)).toBeDisabled()
      await user.click(answer(/answer 3: drinks/i))
      await user.click(answer(/answer 4: chips/i))
      expect(answer(/answer 4: chips, 10 points — shown/i)).toBeInTheDocument()
    },
  )

  it('reveals all the rest at once, and only once the round is won', async () => {
    const user = played(stealMissed())
    await user.click(answer(/answer 3: drinks/i))
    await user.click(screen.getByRole('button', { name: 'Reveal the rest' }))
    for (const name of [/answer 2: blanket/i, /answer 4: chips/i]) {
      expect(answer(name)).toHaveAccessibleName(/shown$/)
    }
    expect(screen.queryByRole('button', { name: 'Reveal the rest' })).toBeNull()
  })

  /** The buttons drawn as the main next step: there should be one. */
  const mainButtons = () =>
    [...document.querySelectorAll('.button--primary')].map((b) =>
      b.textContent?.trim(),
    )

  it('singles out one next step: the rest of the answers, then the next round', async () => {
    const user = played(stealMissed())
    expect(mainButtons()).toEqual(['Reveal the rest'])
    await user.click(screen.getByRole('button', { name: 'Reveal the rest' }))
    expect(mainButtons()).toEqual(['Next round'])
  })

  it('singles out Play once the face-off is won', () => {
    played(stealMissed().slice(0, 5))
    expect(mainButtons()).toEqual(['Play'])
  })

  it('offers no Reveal the rest while the round is being played', () => {
    played(stealMissed().slice(0, -1))
    expect(screen.queryByRole('button', { name: 'Reveal the rest' })).toBeNull()
  })
})
