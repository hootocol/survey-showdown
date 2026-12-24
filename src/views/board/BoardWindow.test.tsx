// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toBoardView } from '../../engine/boardView'
import {
  buzz,
  gameWonByA,
  startBonus,
  startClock,
  faceoffWon,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { DEFAULT_CONFIG, Team } from '../../engine/types'
import { Theme } from '../../settings/theme'
import { fakeAudioContext } from '../../sound/fakeAudioContext'
import {
  BUZZER_PITCH,
  CROWD_VOICES,
  TICK_PITCH,
  TIME_UP_PITCH,
} from '../../sound/sounds'
import type { HostSync } from '../../sync/boardSync'
import { createHostSync, SYNC_CHANNEL_NAME } from '../../sync/boardSync'
import { BoardWindow } from './BoardWindow'

const playing: GameEvent[] = [
  startGame(),
  startRound(),
  showQuestion,
  reveal('q1-sandwiches'),
  faceoffWon(Team.A),
  play,
]
const snapshotOf = (events: GameEvent[]) => ({
  view: toBoardView(run(events)),
  theme: Theme.CLASSIC,
})

let host: HostSync | null = null
afterEach(() => {
  host?.close()
  host = null
  vi.unstubAllGlobals()
})

/** Opens the board, then has the host send each step in turn. */
async function hostSends(...steps: GameEvent[][]) {
  host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
  for (const events of steps) {
    host.publish(snapshotOf(events))
    // Wait until the board shows this step: its bank and both scores.
    const state = run(events)
    await waitFor(
      () => {
        expect(screen.getByLabelText('Round bank')).toHaveTextContent(
          String(state.round!.bank),
        )
        expect(
          [...document.querySelectorAll('.family__score')].map(
            (s) => s.textContent,
          ),
        ).toEqual([String(state.scores.A), String(state.scores.B)])
        // Room for a slow machine; a step normally shows within milliseconds.
      },
      { timeout: 3000 },
    )
  }
}

describe('board window', () => {
  it('flashes big strike marks when a wrong answer is given', async () => {
    render(<BoardWindow />)
    await hostSends(playing, [...playing, strike(), strike()])
    const flash = await screen.findByTestId('strike-flash')
    expect(flash.querySelectorAll('.strike-flash__mark')).toHaveLength(2)
  })

  it('opens a round with a title card, which clears itself', async () => {
    render(<BoardWindow />)
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    host.publish(snapshotOf([startGame()]))
    await screen.findByRole('heading', { level: 1 })
    host.publish(snapshotOf([startGame(), startRound()]))
    const card = await screen.findByTestId('round-card')
    expect(card).toHaveTextContent('Round 1')
    // jsdom has no AnimationEvent, so React listens for the prefixed name.
    fireEvent(card, new Event('webkitAnimationEnd', { bubbles: true }))
    expect(screen.queryByTestId('round-card')).toBeNull()
  })

  it('takes the title card away when the host shows the question (D51)', async () => {
    render(<BoardWindow />)
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    host.publish(snapshotOf([startGame()]))
    await screen.findByRole('heading', { level: 1 })
    host.publish(snapshotOf([startGame(), startRound()]))
    await screen.findByTestId('round-card')
    host.publish(snapshotOf([startGame(), startRound(), showQuestion]))
    await waitFor(() => expect(screen.queryByTestId('round-card')).toBeNull())
  })

  it('takes the title card away when the round start is undone', async () => {
    render(<BoardWindow />)
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    host.publish(snapshotOf([startGame()]))
    await screen.findByRole('heading', { level: 1 })
    host.publish(snapshotOf([startGame(), startRound()]))
    await screen.findByTestId('round-card')
    host.publish(snapshotOf([startGame()]))
    await waitFor(() => expect(screen.queryByTestId('round-card')).toBeNull())
  })

  it('takes the title card away when a phone buzzes in, so the flash shows (D50)', async () => {
    render(<BoardWindow />)
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    const buzzers = { joinUrl: null, phones: { A: 1, B: 1 } }
    host.publish({
      ...snapshotOf([startGame()]),
      buzzers: { ...buzzers, buzzed: null },
    })
    await screen.findByRole('heading', { level: 1 })
    const faceoff = [startGame(), startRound(), showQuestion]
    host.publish({
      ...snapshotOf(faceoff),
      buzzers: { ...buzzers, buzzed: null },
    })
    await screen.findByTestId('round-card')
    host.publish({
      ...snapshotOf([...faceoff, buzz(Team.A)]),
      buzzers: { ...buzzers, buzzed: { team: Team.A, at: 5 } },
    })
    await waitFor(() => expect(screen.queryByTestId('round-card')).toBeNull())
    expect(document.querySelector('.family--buzzed')).not.toBeNull()
  })

  it('tells the host when sound goes on (D43)', async () => {
    vi.stubGlobal('AudioContext', fakeAudioContext().AudioContextClass)
    const onStatus = vi.fn()
    host = createHostSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      () => null,
      onStatus,
    )
    render(<BoardWindow />)
    await waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith({
        fullscreen: false,
        soundOn: false,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Turn sound on' }))
    await waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith({
        fullscreen: false,
        soundOn: true,
      }),
    )
  })

  it('tells the host straight away when the window closes (D43)', async () => {
    const onStatus = vi.fn()
    host = createHostSync(
      new BroadcastChannel(SYNC_CHANNEL_NAME),
      () => null,
      onStatus,
    )
    render(<BoardWindow />)
    await waitFor(() => expect(onStatus).toHaveBeenCalled())
    window.dispatchEvent(new Event('pagehide'))
    await waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(null))
  })

  it('stays silent and still when a failed steal is undone', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    const stealing = [...playing, strike(), strike(), strike()]
    await hostSends([...stealing, strike()], stealing)
    expect(audio.started).toHaveLength(0)
    expect(screen.queryByTestId('strike-flash')).toBeNull()
  })

  it('cuts off sounds still playing when an action is undone', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    const twoStrikes = [...playing, strike(), strike()]
    await hostSends(twoStrikes, [...twoStrikes, strike()])
    await waitFor(() => expect(audio.started.length).toBeGreaterThan(0))
    await hostSends(twoStrikes)
    expect(audio.started.every((s) => audio.stopsAt(s) <= 10)).toBe(true)
  })

  it('turns sound on with the F key when no choice has been made', async () => {
    vi.stubGlobal('AudioContext', fakeAudioContext().AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.keyboard('f')
    expect(
      screen.getByRole('button', { name: 'Turn sound off' }),
    ).toBeInTheDocument()
  })

  it('keeps sound off after the host turns it off, even going full screen', async () => {
    vi.stubGlobal('AudioContext', fakeAudioContext().AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    await user.click(screen.getByRole('button', { name: 'Turn sound off' }))
    await user.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(
      screen.getByRole('button', { name: 'Turn sound on' }),
    ).toBeInTheDocument()
  })

  it('closes the audio when sound is turned off, so nothing queued plays later', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    await user.click(screen.getByRole('button', { name: 'Turn sound off' }))
    expect(audio.lifecycle.closed).toBe(1)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    expect(audio.lifecycle.created).toBe(2)
  })

  it('plays the crowd "oooo" for a wrong answer once sound is on', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    expect(
      screen.getByRole('button', { name: 'Turn sound off' }),
    ).toBeInTheDocument()

    await hostSends(playing, [...playing, strike()])
    await waitFor(() =>
      expect(
        audio.started.filter((s) => s.wave === 'sawtooth').length,
      ).toBeGreaterThanOrEqual(CROWD_VOICES),
    )
  })

  it('plays nothing while sound is turned off, even after it was on', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    await user.click(screen.getByRole('button', { name: 'Turn sound off' }))
    await hostSends(playing, [...playing, strike()])
    await screen.findByTestId('strike-flash')
    expect(audio.started).toHaveLength(0)
  })

  it('stays silent until sound is turned on', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    render(<BoardWindow />)
    await hostSends(playing, [...playing, strike()])
    await screen.findByTestId('strike-flash')
    expect(audio.started).toHaveLength(0)
  })

  it('beeps and flashes the family when a phone buzzes in, but not for one it opened on (D50)', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    const faceoff = [startGame(), startRound(), showQuestion]
    const buzzers = { joinUrl: null, phones: { A: 1, B: 1 } }
    host.publish({
      ...snapshotOf(faceoff),
      buzzers: { ...buzzers, buzzed: { team: Team.A, at: 1 } },
    })
    await screen.findByLabelText('Round bank')
    expect(document.querySelector('.family--buzzed')).toBeNull()
    host.publish({
      ...snapshotOf([...faceoff, buzz(Team.B)]),
      buzzers: { ...buzzers, buzzed: { team: Team.B, at: 2 } },
    })
    await waitFor(() =>
      expect(document.querySelector('.family--buzzed')).toHaveTextContent(
        DEFAULT_CONFIG.teamNames.B,
      ),
    )
    await waitFor(() =>
      expect(audio.started.map((s) => s.freq)).toContain(BUZZER_PITCH),
    )
  })

  it('beeps at once for a phone, cutting off the round sound still playing (D50)', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    const buzzers = { joinUrl: null, phones: { A: 1, B: 1 } }
    host.publish({
      ...snapshotOf([startGame()]),
      buzzers: { ...buzzers, buzzed: null },
    })
    await screen.findByText(DEFAULT_CONFIG.teamNames.A)
    const faceoff = [startGame(), startRound(), showQuestion]
    host.publish({
      ...snapshotOf(faceoff),
      buzzers: { ...buzzers, buzzed: null },
    })
    await waitFor(() => expect(audio.started.length).toBeGreaterThan(0))
    const sting = [...audio.started]
    host.publish({
      ...snapshotOf([...faceoff, buzz(Team.B)]),
      buzzers: { ...buzzers, buzzed: { team: Team.B, at: 2 } },
    })
    await waitFor(() =>
      expect(audio.started.map((s) => s.freq)).toContain(BUZZER_PITCH),
    )
    const beep = audio.started.find((s) => s.freq === BUZZER_PITCH)!
    expect(beep.at).toBeCloseTo(audio.ctx.currentTime, 1)
    // The sting stops now, not when it would have ended.
    for (const source of sting) {
      expect(Math.min(...source.stops)).toBeLessThanOrEqual(beep.at)
    }
  })

  it('ticks through the last seconds on the clock, then sounds time up', async () => {
    const audio = fakeAudioContext()
    vi.stubGlobal('AudioContext', audio.AudioContextClass)
    const user = userEvent.setup()
    render(<BoardWindow />)
    await user.click(screen.getByRole('button', { name: 'Turn sound on' }))
    // Player 1's clock, started so that 1.5 seconds remain.
    const started = Date.now() + 1_500 - DEFAULT_CONFIG.bonusSeconds[0] * 1000
    host = createHostSync(new BroadcastChannel(SYNC_CHANNEL_NAME), () => null)
    host.publish(
      snapshotOf([...gameWonByA(), startBonus(), startClock(started)]),
    )
    await waitFor(
      () => {
        expect(screen.getByLabelText('Seconds left')).toHaveTextContent('0')
        // The tick at 1 second (a high click), then the low time-up horn.
        const pitches = audio.started.map((s) => s.freq)
        expect(pitches).toContain(TICK_PITCH)
        expect(pitches).toContain(TIME_UP_PITCH)
      },
      { timeout: 4_000 },
    )
  })
})
