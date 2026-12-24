// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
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
import { BuzzMessage } from './useFaceoffMics'
import { SAME_SOUND_NOTE } from './micLockText'

beforeEach(() => localStorage.clear())

/** Two mics that play these levels a frame at a time, then hold the last. */
function twoMics(...frames: Frame[]) {
  const queue = [...frames]
  const input: StereoInput = {
    channels: 2,
    label: 'DJI Mic',
    read: () => (queue.length > 1 ? queue.shift()! : queue[0]),
    stop: vi.fn(),
  }
  const audio: StereoAudio = {
    open: vi.fn(async () => input),
    list: vi.fn(async () => []),
  }
  return { input, audio }
}

const LEFT: Frame = [0.2, 0.01]
const RIGHT: Frame = [0.01, 0.2]
const QUIET: Frame = [0, 0]
const times = (frame: Frame, n: number) => Array<Frame>(n).fill(frame)
/** A lock-in takes over a second of frames: room for a busy machine. */
const MIC_WAIT = { timeout: 5000 }
const HUSH = times(QUIET, 6)
/** Family A says its name into the right mic, family B into the left (D47). */
const LOCK_IN = [
  ...HUSH,
  ...times(RIGHT, 2),
  ...HUSH,
  ...times(LEFT, 2),
  ...HUSH,
]

function faceoff(audio: StereoAudio, events: GameEvent[] = []) {
  const dispatch = vi.fn((_event: GameEvent) => true)
  const onMicLock = vi.fn()
  const props = {
    upcoming: null,
    bonusQuestions: null,
    dispatch,
    stereoAudio: audio,
    onMicLock,
  }
  const view = render(
    <HostGame state={run([startGame(), startRound(), ...events])} {...props} />,
  )
  return { dispatch, view, props, onMicLock }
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

  it("locks in each family's mic, then enters whoever talks first (D35, D47)", async () => {
    saveTwoMics(localStorage, { deviceId: 'd1' })
    const { audio, input } = twoMics(...LOCK_IN, RIGHT)
    const { dispatch, view, props } = faceoff(audio)
    expect(audio.open).toHaveBeenCalledWith('d1')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Mic lock-in: opening the two mics…',
    )
    await waitFor(
      () =>
        expect(dispatch).toHaveBeenCalledWith({
          type: GameEventType.FACEOFF_BUZZ,
          team: Team.A,
        }),
      MIC_WAIT,
    )
    expect(dispatch).toHaveBeenCalledTimes(1)
    // Once someone has buzzed in, the mics are let go.
    view.rerender(
      <HostGame
        state={run([startGame(), startRound(), buzz(Team.A)])}
        {...props}
      />,
    )
    expect(input.stop).toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Face-off mics' })).toBeNull()
  })

  it('shows each mic, and whose it is once locked in (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...HUSH, ...times(RIGHT, 2), QUIET)
    faceoff(audio)
    const mics = await screen.findByRole('region', { name: 'Face-off mics' })
    expect(
      within(mics).getByRole('meter', { name: 'Mic 1 level' }),
    ).toBeInTheDocument()
    await waitFor(
      () =>
        expect(
          within(mics).getByText('Family A: locked in'),
        ).toBeInTheDocument(),
      MIC_WAIT,
    )
    // Asked once the room has gone quiet again.
    await waitFor(
      () =>
        expect(screen.getByRole('status')).toHaveTextContent(
          'Mic lock-in: Family B player, say “Family B” into your mic.',
        ),
      MIC_WAIT,
    )
  })

  it("asks again when the second family talks into the first family's mic (D47)", async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...HUSH, ...times(RIGHT, 2), ...HUSH, RIGHT)
    faceoff(audio)
    expect(
      await screen.findByText(
        "That's the Family A mic. Family B player, say “Family B” into the other mic.",
        {},
        MIC_WAIT,
      ),
    ).toBeInTheDocument()
  })

  it('tells the TV who to ask, and holds the question until the pair locks in (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...LOCK_IN, QUIET)
    const { onMicLock } = faceoff(audio)
    // The TV asks for a name once the mics are listening for it.
    expect(onMicLock).toHaveBeenCalledWith({
      waitingFor: null,
      locked: [],
      holdQuestion: true,
    })
    await waitFor(
      () =>
        expect(onMicLock).toHaveBeenCalledWith({
          waitingFor: Team.A,
          locked: [],
          holdQuestion: true,
        }),
      MIC_WAIT,
    )
    await waitFor(
      () =>
        expect(onMicLock).toHaveBeenLastCalledWith({
          waitingFor: null,
          locked: [Team.A, Team.B],
          holdQuestion: false,
        }),
      MIC_WAIT,
    )
  })

  it('tells the host when both mics carry the same sound during the lock-in (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    // A receiver in mono mode: family A's player talks, both channels alike.
    const { audio } = twoMics(...HUSH, [0.2, 0.2])
    faceoff(audio)
    await waitFor(
      () =>
        expect(screen.getByRole('status')).toHaveTextContent(SAME_SOUND_NOTE),
      MIC_WAIT,
    )
  })

  it('warns the host if the two mics start carrying the same sound after the lock-in (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...LOCK_IN, [0.2, 0.2])
    const { dispatch } = faceoff(audio)
    expect(await screen.findByRole('alert', {}, MIC_WAIT)).toHaveTextContent(
      SAME_SOUND_NOTE,
    )
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('asks on the TV only once the mics are listening (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    // A room that never goes quiet.
    const { audio } = twoMics(RIGHT)
    const { onMicLock } = faceoff(audio)
    expect(
      await screen.findByText(
        'Mic lock-in: waiting for quiet, then Family A player says “Family A”.',
        {},
        MIC_WAIT,
      ),
    ).toBeInTheDocument()
    expect(onMicLock).toHaveBeenLastCalledWith({
      waitingFor: null,
      locked: [],
      holdQuestion: true,
    })
  })

  it('holds the question until the buzz is listening, not just locked (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    // Family B keeps talking after locking in.
    const { audio } = twoMics(...LOCK_IN.slice(0, -HUSH.length), LEFT)
    const { onMicLock } = faceoff(audio)
    expect(
      await screen.findByText(
        /Both mics locked in\. Once it's quiet/,
        {},
        MIC_WAIT,
      ),
    ).toBeInTheDocument()
    expect(onMicLock).toHaveBeenLastCalledWith({
      waitingFor: null,
      locked: [Team.A, Team.B],
      holdQuestion: true,
    })
  })

  it('reads each mic on its meter (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(RIGHT)
    faceoff(audio)
    const meter = (n: number) =>
      screen.getByRole('meter', { name: `Mic ${n} level` }) as HTMLMeterElement
    await waitFor(() => expect(meter(2).value).toBeGreaterThan(0), MIC_WAIT)
    // 60 dB below full scale reads 0: the bleed at a third, the talker at 0.77.
    expect(meter(1).value).toBeCloseTo(1 / 3)
    expect(meter(2).value).toBeCloseTo(1 + Math.log10(0.2) / 3)
  })

  it("forgets a mic that wouldn't open once the next pair steps up (D47)", async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { input } = twoMics(QUIET)
    const audio: StereoAudio = {
      open: vi
        .fn<StereoAudio['open']>()
        .mockRejectedValueOnce(new Error('busy'))
        .mockResolvedValue(input),
      list: vi.fn(async () => []),
    }
    const { view, props } = faceoff(audio)
    expect(await screen.findByText(BuzzMessage.CANT_OPEN)).toBeInTheDocument()
    view.rerender(
      <HostGame
        state={run([startGame(), startRound(), strike(), strike()])}
        {...props}
      />,
    )
    expect(screen.queryByText(BuzzMessage.CANT_OPEN)).toBeNull()
    expect(
      await screen.findByRole('region', { name: 'Face-off mics' }),
    ).toBeInTheDocument()
  })

  it('lets the host skip the lock-in and click who answers first (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio, input } = twoMics(QUIET)
    const { onMicLock } = faceoff(audio)
    const user = userEvent.setup()
    await user.click(
      await screen.findByRole('button', { name: 'Skip the lock-in' }),
    )
    expect(input.stop).toHaveBeenCalled()
    expect(onMicLock).toHaveBeenLastCalledWith(null)
    expect(
      screen.getByRole('button', { name: 'Family A answer first' }),
    ).toBeInTheDocument()
  })

  it('leaves a buzz-in the host undid to the host, not the mics', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...LOCK_IN, LEFT)
    const { dispatch, view, props } = faceoff(audio)
    await waitFor(() => expect(dispatch).toHaveBeenCalled(), MIC_WAIT)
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
    // The next pair locks in and buzzes in by mic again.
    view.rerender(at(strike(), strike()))
    expect(audio.open).toHaveBeenCalledTimes(2)
  })

  it('leaves the mics alone after both miss once who answered first is known (D48)', () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...LOCK_IN, LEFT)
    faceoff(audio, [buzz(Team.B), strike(), strike()])
    expect(audio.open).not.toHaveBeenCalled()
    expect(screen.queryByRole('region', { name: 'Face-off mics' })).toBeNull()
  })

  it('has the mics pick who goes next after both miss when nobody said who went first, without holding the question', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const { audio } = twoMics(...LOCK_IN, LEFT)
    const { dispatch, onMicLock } = faceoff(audio, [strike(), strike()])
    expect(onMicLock).toHaveBeenCalledWith({
      waitingFor: null,
      locked: [],
      holdQuestion: false,
    })
    await waitFor(
      () =>
        expect(dispatch).toHaveBeenCalledWith({
          type: GameEventType.FACEOFF_BUZZ,
          team: Team.B,
        }),
      MIC_WAIT,
    )
  })

  it('leaves the mics alone without a passed mic check, or once the pair has buzzed in', () => {
    const { audio } = twoMics(LEFT)
    faceoff(audio)
    expect(audio.open).not.toHaveBeenCalled()
    saveTwoMics(localStorage, { deviceId: null })
    const after = twoMics(LEFT)
    faceoff(after.audio, [buzz(Team.A)])
    expect(after.audio.open).not.toHaveBeenCalled()
  })

  it("says so when the two mics can't open", async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const audio: StereoAudio = {
      open: vi.fn(async () => {
        throw new Error('gone')
      }),
      list: vi.fn(async () => []),
    }
    const { onMicLock } = faceoff(audio)
    expect(await screen.findByText(BuzzMessage.CANT_OPEN)).toBeInTheDocument()
    // The face-off goes on without them: the question goes up on the TV.
    expect(onMicLock).toHaveBeenLastCalledWith(null)
    expect(screen.getByRole('status')).not.toHaveTextContent(/Mic lock-in/)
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
        state={run([startGame(named), startRound(), ...events])}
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
