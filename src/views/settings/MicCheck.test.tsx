// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Frame } from '../../speech/micCheck'
import { GOOD_SEPARATION_DB } from '../../speech/micCheck'
import type { StereoAudio, StereoInput } from '../../speech/stereoInput'
import { readTwoMics, saveTwoMics } from '../../speech/twoMics'
import { MicCheck } from './MicCheck'
import { FRAME_MS, MicCheckMessage, STEP_SECONDS } from './micCheckText'

/** Levels `db` apart: the louder at 0.2. */
const apart = (db: number) => 0.2 / 10 ** (db / 20)

/** A stereo input whose levels the test sets: `levels.now`. */
function fakeAudio(channels = 2, inputs = ['DJI Mic', 'Laptop mic']) {
  const levels: { now: Frame } = { now: [0, 0] }
  const input: StereoInput = {
    channels,
    label: 'DJI Mic',
    read: () => levels.now,
    stop: vi.fn(),
  }
  const audio: StereoAudio = {
    open: vi.fn(async () => input),
    list: vi.fn(async () =>
      inputs.map((label, i) => ({ deviceId: `d${i}`, label })),
    ),
  }
  return { audio, levels, input }
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  localStorage.clear()
})
afterEach(() => vi.useRealTimers())

async function setUp(channels = 2) {
  const fake = fakeAudio(channels)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<MicCheck audio={fake.audio} />)
  await user.click(button('Start the mic check'))
  await screen.findByRole('button', { name: 'Record mic 1' })
  /** Someone talks into a mic for its whole step, at these levels. */
  const record = async (mic: number, levels: Frame) => {
    fake.levels.now = levels
    await user.click(button(`Record mic ${mic}`))
    await act(async () => vi.advanceTimersByTime(STEP_SECONDS * 1000))
    fake.levels.now = [0, 0]
  }
  return { ...fake, user, record }
}

describe('mic check (PLAN Phase 9)', () => {
  it('shows each channel live, to see both mics are coming in', async () => {
    const { levels } = await setUp()
    levels.now = [0.5, 0.1]
    await act(async () => vi.advanceTimersByTime(FRAME_MS * 2))
    expect(screen.getByRole('meter', { name: 'Left channel' })).toHaveAttribute(
      'aria-valuenow',
      '0.5',
    )
    expect(
      screen.getByRole('meter', { name: 'Right channel' }),
    ).toHaveAttribute('aria-valuenow', '0.1')
  })

  it('names the input it hears, and how many channels it sends', async () => {
    await setUp(1)
    expect(
      screen.getByText(MicCheckMessage.listeningTo('DJI Mic', 1)),
    ).toBeInTheDocument()
  })

  it('passes two mics on their own channels, far enough apart', async () => {
    const { record } = await setUp()
    await record(1, [0.2, apart(GOOD_SEPARATION_DB + 5)])
    await record(2, [apart(30), 0.2])
    expect(screen.getByRole('status')).toHaveTextContent(
      MicCheckMessage.good(GOOD_SEPARATION_DB + 5),
    )
  })

  it('says how to fix it when the mics hear each other too well', async () => {
    const { record } = await setUp()
    await record(1, [0.2, apart(GOOD_SEPARATION_DB - 3)])
    await record(2, [apart(30), 0.2])
    expect(screen.getByRole('alert')).toHaveTextContent(
      MicCheckMessage.tooClose(GOOD_SEPARATION_DB - 3),
    )
  })

  it('says to set the receiver to stereo when both channels match', async () => {
    const { record } = await setUp()
    await record(1, [0.2, 0.2])
    await record(2, [0.2, 0.2])
    expect(screen.getByRole('alert')).toHaveTextContent(
      MicCheckMessage.SAME_SOUND,
    )
  })

  it('says when Chrome gets only one channel', async () => {
    const { record } = await setUp(1)
    await record(1, [0.2, apart(20)])
    await record(2, [apart(20), 0.2])
    expect(screen.getByRole('alert')).toHaveTextContent(
      MicCheckMessage.ONE_CHANNEL,
    )
  })

  it('says which mic was not heard', async () => {
    const { record } = await setUp()
    await record(1, [0.2, apart(20)])
    await record(2, [0, 0])
    expect(screen.getByRole('alert')).toHaveTextContent(
      MicCheckMessage.notHeard(2),
    )
  })

  it('records mic 1 first, and says what each mic step heard straight away', async () => {
    const { record } = await setUp()
    expect(button('Record mic 2')).toBeDisabled()
    await record(1, [0, 0])
    expect(screen.getByText(MicCheckMessage.notHeard(1))).toBeInTheDocument()
    await record(1, [apart(20), 0.2])
    expect(screen.getByText(MicCheckMessage.heard(1, 1))).toBeInTheDocument()
    expect(button('Record mic 2')).toBeEnabled()
  })

  it("won't pass with the other mic switched off", async () => {
    const { record } = await setUp()
    await record(1, [0.2, 0])
    await record(2, [apart(20), 0.2])
    expect(screen.getByRole('alert')).toHaveTextContent(
      MicCheckMessage.otherOff(2),
    )
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('opens the mic once, however often Start is clicked, and lets go of one that opens too late', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    let opened: (input: StereoInput) => void = () => {}
    const late: StereoInput = {
      channels: 2,
      label: 'DJI Mic',
      read: () => [0, 0],
      stop: vi.fn(),
    }
    const audio: StereoAudio = {
      open: vi.fn(() => new Promise<StereoInput>((r) => (opened = r))),
      list: vi.fn(async () => []),
    }
    const { unmount } = render(<MicCheck audio={audio} />)
    await user.click(button('Start the mic check'))
    expect(button('Opening the mic…')).toBeDisabled()
    // Leaving Settings while Chrome asks to allow the mic.
    unmount()
    await act(async () => opened(late))
    expect(audio.open).toHaveBeenCalledTimes(1)
    expect(late.stop).toHaveBeenCalled()
  })

  it('turns the two-mic face-off on when a check passes, on the input checked', async () => {
    const { record, user } = await setUp()
    await user.selectOptions(screen.getByLabelText('Input'), 'Laptop mic')
    await screen.findByRole('button', { name: 'Record mic 1' })
    await record(1, [apart(20), 0.2])
    await record(2, [0.2, apart(20)])
    expect(readTwoMics(localStorage)).toEqual({ deviceId: 'd1', swapped: true })
    expect(screen.getByText(MicCheckMessage.ON)).toBeInTheDocument()
    await user.click(button('Turn off the two-mic face-off'))
    expect(readTwoMics(localStorage)).toBeNull()
    expect(screen.queryByText(MicCheckMessage.ON)).toBeNull()
    // Turned off by hand: the check didn't fail.
    expect(screen.queryByText(MicCheckMessage.OFF_AFTER_FAIL)).toBeNull()
  })

  it('turns the two-mic face-off off when a check fails', async () => {
    saveTwoMics(localStorage, { deviceId: null, swapped: false })
    const { record } = await setUp()
    expect(screen.getByText(MicCheckMessage.ON)).toBeInTheDocument()
    await record(1, [0.2, apart(GOOD_SEPARATION_DB - 3)])
    await record(2, [apart(30), 0.2])
    expect(readTwoMics(localStorage)).toBeNull()
    expect(screen.getByText(MicCheckMessage.OFF_AFTER_FAIL)).toBeInTheDocument()
  })

  it('notes mics on swapped channels', async () => {
    const { record } = await setUp()
    await record(1, [apart(20), 0.2])
    await record(2, [0.2, apart(20)])
    expect(screen.getByRole('status')).toHaveTextContent(
      MicCheckMessage.SWAPPED,
    )
  })

  it('opens the input picked, and lets go of the mic when done', async () => {
    const { audio, input, user } = await setUp()
    expect(audio.open).toHaveBeenLastCalledWith(undefined)
    await user.selectOptions(screen.getByLabelText('Input'), 'Laptop mic')
    expect(input.stop).toHaveBeenCalledTimes(1)
    expect(audio.open).toHaveBeenLastCalledWith('d1')
    await user.click(button('Stop the mic check'))
    expect(input.stop).toHaveBeenCalledTimes(2)
    expect(button('Start the mic check')).toBeInTheDocument()
  })

  it("says when Chrome can't open the mic", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const refused = new DOMException('Permission denied', 'NotAllowedError')
    const audio: StereoAudio = {
      open: vi.fn(async () => {
        throw refused
      }),
      list: vi.fn(async () => []),
    }
    render(<MicCheck audio={audio} />)
    await user.click(button('Start the mic check'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      /^Chrome couldn't open the mic: it wasn't allowed\./,
    )
    expect(button('Start the mic check')).toBeEnabled()
  })
})
