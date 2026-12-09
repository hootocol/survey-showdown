// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { GameEventType, Team } from '../../engine/types'
import type { Frame } from '../../speech/micCheck'
import type { StereoAudio, StereoInput } from '../../speech/stereoInput'
import { saveTwoMics } from '../../speech/twoMics'
import { HostGame } from './HostGame'
import { BuzzMessage } from './useBuzzIn'

beforeEach(() => localStorage.clear())

/** Two mics whose levels the test sets: `levels.now`. */
function twoMics(levels: Frame) {
  const input: StereoInput = {
    channels: 2,
    label: 'DJI Mic',
    read: () => levels,
    stop: vi.fn(),
  }
  const audio: StereoAudio = {
    open: vi.fn(async () => input),
    list: vi.fn(async () => []),
  }
  return { input, audio }
}

function faceoff(audio: StereoAudio, events: GameEvent[] = []) {
  const dispatch = vi.fn((_event: GameEvent) => true)
  const props = {
    upcoming: null,
    bonusQuestions: null,
    dispatch,
    stereoAudio: audio,
  }
  const view = render(
    <HostGame state={run([startGame(), startRound(), ...events])} {...props} />,
  )
  return { dispatch, view, props }
}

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

  it('enters who buzzed in first, from which mic spoke (D35)', async () => {
    saveTwoMics(localStorage, { deviceId: 'd1', swapped: false })
    const { audio, input } = twoMics([0.01, 0.2])
    const { dispatch, view, props } = faceoff(audio)
    expect(audio.open).toHaveBeenCalledWith('d1')
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({
        type: GameEventType.FACEOFF_BUZZ,
        team: Team.B,
      }),
    )
    // Once someone has buzzed in, the mics are let go.
    view.rerender(
      <HostGame
        state={run([startGame(), startRound(), buzz(Team.B)])}
        {...props}
      />,
    )
    expect(input.stop).toHaveBeenCalled()
  })

  it('leaves a buzz-in the host undid to the host, not the mics', async () => {
    saveTwoMics(localStorage, { deviceId: null, swapped: false })
    const { audio } = twoMics([0.01, 0.2])
    const { dispatch, view, props } = faceoff(audio)
    await waitFor(() => expect(dispatch).toHaveBeenCalled())
    const at = (...events: GameEvent[]) => (
      <HostGame
        state={run([startGame(), startRound(), ...events])}
        {...props}
      />
    )
    view.rerender(at(buzz(Team.B)))
    // Undone: whoever is still talking must not be entered again.
    view.rerender(at())
    expect(audio.open).toHaveBeenCalledTimes(1)
    expect(screen.getByText(BuzzMessage.UNDONE)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Family A answer first' }),
    ).toBeInTheDocument()
    // The next pair buzzes in by mic again.
    view.rerender(at(strike(), strike()))
    expect(audio.open).toHaveBeenCalledTimes(2)
  })

  it('gives mic 1 to family 1 even when it came in on the right', async () => {
    saveTwoMics(localStorage, { deviceId: null, swapped: true })
    const { audio } = twoMics([0.01, 0.2])
    const { dispatch } = faceoff(audio)
    expect(audio.open).toHaveBeenCalledWith(undefined)
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({
        type: GameEventType.FACEOFF_BUZZ,
        team: Team.A,
      }),
    )
  })

  it('listens for the next pair to buzz in after both miss', async () => {
    saveTwoMics(localStorage, { deviceId: null, swapped: false })
    const { audio } = twoMics([0.2, 0.01])
    const { dispatch } = faceoff(audio, [buzz(Team.B), strike(), strike()])
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({
        type: GameEventType.FACEOFF_BUZZ,
        team: Team.A,
      }),
    )
  })

  it('leaves the mics alone without a passed mic check, or once the pair has buzzed in', () => {
    const { audio } = twoMics([0.2, 0.01])
    faceoff(audio)
    expect(audio.open).not.toHaveBeenCalled()
    saveTwoMics(localStorage, { deviceId: null, swapped: false })
    const after = twoMics([0.2, 0.01])
    faceoff(after.audio, [buzz(Team.A)])
    expect(after.audio.open).not.toHaveBeenCalled()
  })

  it("says so when the two mics can't open", async () => {
    saveTwoMics(localStorage, { deviceId: null, swapped: false })
    const audio: StereoAudio = {
      open: vi.fn(async () => {
        throw new Error('gone')
      }),
      list: vi.fn(async () => []),
    }
    faceoff(audio)
    expect(await screen.findByText(BuzzMessage.CANT_OPEN)).toBeInTheDocument()
  })
})

describe('after a round', () => {
  /** A's round, won when B's steal misses: Blanket, Chips and Drinks unsaid. */
  const stealMissed = (targetScore = DEFAULT_CONFIG.targetScore) => [
    startGame({ ...DEFAULT_CONFIG, targetScore }),
    startRound(),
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
    played(stealMissed().slice(0, 4))
    expect(mainButtons()).toEqual(['Play'])
  })

  it('offers no Reveal the rest while the round is being played', () => {
    played(stealMissed().slice(0, -1))
    expect(screen.queryByRole('button', { name: 'Reveal the rest' })).toBeNull()
  })
})
