// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AiError, AiMessage } from '../../ai/errors'
import type { Heard, Judge } from '../../ai/heard'
import { HeardKind } from '../../ai/heard'
import { applyEvent, canApply } from '../../engine/engine'
import {
  bonusP2Ready,
  buzz,
  faceoffWon,
  gameWonByA,
  makeQuestion,
  play,
  reveal,
  run,
  startBonus,
  startClock,
  startGame,
  startRound,
  strike,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { DEFAULT_CONFIG, GameEventType } from '../../engine/types'
import { installFakeSpeech } from '../../speech/fakeSpeech'
import { STOP_WAIT_MS } from '../../speech/useSpeech'
import { HostBonus } from './HostBonus'
import { Team } from '../../engine/types'
import { MicPanel } from './MicPanel'
import { HostGame } from './HostGame'
import { saveTwoMics } from '../../speech/twoMics'
import type { Frame } from '../../speech/micCheck'
import type { StereoAudio } from '../../speech/stereoInput'
import { MicLog, MicMessage } from './mic'

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const AUTO = "Accept Claude's call automatically"
/** The mic log's lines, oldest first (it shows newest first), without times. */
const logLines = () =>
  within(screen.getByRole('list', { name: MicLog.TITLE }))
    .getAllByRole('listitem')
    .reverse()
    .map((li) => li.textContent?.replace(/^\S+ /, ''))
const judging = (heard: Heard) => vi.fn<Judge>(async () => heard)
const nothingHeard: Heard = { kind: HeardKind.NOTHING }

function mainRound(judge: Judge | null, events: GameEvent[] = []) {
  const speech = installFakeSpeech()
  const dispatch = vi.fn((_event: GameEvent) => true)
  const props = {
    upcoming: null,
    bonusQuestions: null,
    dispatch,
    judge,
  }
  const view = render(
    <HostGame state={run([...afterAMiss, ...events])} {...props} />,
  )
  return { speech, dispatch, user: userEvent.setup(), view, props }
}

/**
 * The face-off after one miss: the mic waits for the host's Listen. (As the
 * question goes up, it listens by itself: D35.)
 */
const afterAMiss = [startGame(), startRound(), strike()]

/** The player says `words`, and the mic stops at the pause. */
async function hear(
  user: ReturnType<typeof userEvent.setup>,
  speech: ReturnType<typeof installFakeSpeech>,
  words: string,
) {
  await user.click(button('Listen'))
  act(() => speech.last().say(words))
  await act(async () => speech.last().end())
}

describe('the mic in the main rounds', () => {
  it("keeps the first face-off answer when its player's buzz-in comes mid-answer (D35)", async () => {
    const speech = installFakeSpeech()
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-blanket',
      summary: 'Blanket',
    })
    const props = {
      upcoming: null,
      bonusQuestions: null,
      dispatch: vi.fn(() => true),
      judge,
    }
    const { rerender } = render(
      <HostGame state={run([startGame(), startRound()])} {...props} />,
    )
    act(() => speech.last().say('a blanket'))
    // Talking is what buzzes in: the game state changes as the player speaks.
    rerender(
      <HostGame
        state={run([startGame(), startRound(), buzz(Team.A)])}
        {...props}
      />,
    )
    await act(async () => speech.last().end())
    expect(
      await screen.findByText("Claude's call: Blanket, 25 points."),
    ).toBeInTheDocument()
    expect(screen.queryByText(MicMessage.MOVED_ON)).toBeNull()
  })

  it('listens by itself as the face-off question goes up, once (D35)', async () => {
    const speech = installFakeSpeech()
    const judge = judging(nothingHeard)
    const props = {
      upcoming: null,
      bonusQuestions: null,
      dispatch: vi.fn(() => true),
      judge,
    }
    const { rerender } = render(
      <HostGame state={run([startGame(), startRound()])} {...props} />,
    )
    expect(speech.last().started).toBe(true)
    act(() => speech.last().say('blanket'))
    await act(async () => speech.last().end())
    expect(judge).toHaveBeenCalledTimes(1)
    // The next player: the host clicks Listen.
    rerender(
      <HostGame
        state={run([startGame(), startRound(), strike()])}
        {...props}
      />,
    )
    expect(button('Listen')).toBeInTheDocument()
    expect(speech.last().started).toBe(false)
  })

  it("sends what was heard to Claude, and Accept reveals Claude's call", async () => {
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-blanket',
      summary: 'A quilt',
    })
    const { speech, dispatch, user } = mainRound(judge)
    await user.click(button('Listen'))
    expect(button('Stop listening')).toBeInTheDocument()
    act(() => speech.last().say('a qui', false))
    expect(screen.getByText('Heard: “a qui”')).toBeInTheDocument()
    act(() => speech.last().say('a quilt', true, ['a quote']))
    await act(async () => speech.last().end())

    // With Chrome's other guesses at the words.
    expect(judge).toHaveBeenCalledWith(
      expect.objectContaining({
        said: 'a quilt',
        alternatives: ['a quote'],
        bonus: false,
      }),
    )
    expect(judge.mock.calls[0][0].question.id).toBe('q1')
    expect(
      await screen.findByText("Claude's call: Blanket, 25 points."),
    ).toBeInTheDocument()
    expect(dispatch).not.toHaveBeenCalled()
    // Accepting is the next step, not listening again.
    expect(
      [...document.querySelectorAll('.button--primary')].map((b) =>
        b.textContent?.trim(),
      ),
    ).toEqual(['Accept'])
    await user.click(button('Accept'))
    expect(dispatch).toHaveBeenCalledWith({
      type: GameEventType.REVEAL,
      answerId: 'q1-blanket',
    })
  })

  it('suggests a wrong answer for one not on the board', async () => {
    const judge = judging({ kind: HeardKind.NONE, summary: 'Toothbrush' })
    const { speech, dispatch, user } = mainRound(judge)
    await hear(user, speech, 'a toothbrush')
    await screen.findByText("Claude's call: “Toothbrush”, not on the board.")
    await user.click(button('Accept'))
    expect(dispatch).toHaveBeenCalledWith({ type: GameEventType.STRIKE })
  })

  it('lets the host turn the call down', async () => {
    const judge = judging({ kind: HeardKind.NONE, summary: 'Toothbrush' })
    const { speech, dispatch, user } = mainRound(judge)
    await hear(user, speech, 'a toothbrush')
    await user.click(await screen.findByRole('button', { name: 'Not it' }))
    expect(screen.queryByText(/^Claude's call:/)).toBeNull()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('waits for the face-off mics to lock in before listening by itself (D47)', async () => {
    saveTwoMics(localStorage, { deviceId: null })
    const speech = installFakeSpeech()
    const quiet: Frame = [0, 0]
    const audio: StereoAudio = {
      open: vi.fn(async () => ({
        channels: 2,
        label: 'DJI Mic',
        read: () => quiet,
        stop: vi.fn(),
      })),
      list: vi.fn(async () => []),
    }
    render(
      <HostGame
        state={run([startGame(), startRound()])}
        upcoming={null}
        bonusQuestions={null}
        dispatch={vi.fn(() => true)}
        judge={judging(nothingHeard)}
        stereoAudio={audio}
      />,
    )
    expect(speech.instances).toHaveLength(0)
    // The host skips the lock-in: the question goes up, and the mic listens.
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Skip the lock-in' }))
    expect(speech.last().started).toBe(true)
  })

  it('accepts the call by itself when the host turns that on, and remembers it', async () => {
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-blanket',
      summary: 'Blanket',
    })
    const { speech, dispatch, user, view, props } = mainRound(judge)
    await user.click(screen.getByRole('checkbox', { name: AUTO }))
    await hear(user, speech, 'blanket')
    expect(
      await screen.findByText('Accepted: Blanket, 25 points.'),
    ).toBeInTheDocument()
    expect(dispatch).toHaveBeenCalledWith({
      type: GameEventType.REVEAL,
      answerId: 'q1-blanket',
    })
    view.unmount()
    render(<HostGame state={run([startGame(), startRound()])} {...props} />)
    expect(screen.getByRole('checkbox', { name: AUTO })).toBeChecked()
  })

  it("logs it when the game won't take Claude's call, and leaves the call up", async () => {
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-blanket',
      summary: 'Blanket',
    })
    const { speech, dispatch, user } = mainRound(judge)
    dispatch.mockReturnValue(false)
    await user.click(screen.getByRole('checkbox', { name: AUTO }))
    await hear(user, speech, 'blanket')
    await screen.findByText("Claude's call: Blanket, 25 points.")
    expect(logLines()).toContain(MicLog.REFUSED)
  })

  it('logs a call that comes back after the host listened again, and drops it', async () => {
    let answer: (heard: Heard) => void = () => {}
    const judge = vi
      .fn<Judge>()
      .mockImplementationOnce(() => new Promise((r) => (answer = r)))
      .mockImplementation(() => new Promise(() => {}))
    const { speech, user } = mainRound(judge)
    await hear(user, speech, 'blanket')
    await user.click(button('Listen'))
    await act(async () =>
      answer({
        kind: HeardKind.ANSWER,
        answerId: 'q1-blanket',
        summary: 'Blanket',
      }),
    )
    expect(logLines()).toContain(MicLog.LATE)
    expect(screen.queryByText(/^Claude's call:/)).toBeNull()
  })

  it("doesn't accept an answer already on the board", async () => {
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-blanket',
      summary: 'Blanket',
    })
    // In play: Blanket came out in the face-off.
    const { speech, dispatch, user } = mainRound(judge, [
      reveal('q1-blanket'),
      faceoffWon(Team.A),
      play,
    ])
    await user.click(screen.getByRole('checkbox', { name: AUTO }))
    await hear(user, speech, 'blanket')
    await screen.findByText(
      "Claude's call: Blanket, which is already on the board.",
    )
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('drops a call that arrives after the game moved on', async () => {
    let answer: (heard: Heard) => void = () => {}
    const judge = vi.fn<Judge>(
      () => new Promise((resolve) => (answer = resolve)),
    )
    const { speech, dispatch, user, view, props } = mainRound(judge)
    await user.click(screen.getByRole('checkbox', { name: AUTO }))
    await hear(user, speech, 'blanket')
    expect(screen.getByText('Claude is judging…')).toBeInTheDocument()
    // The host clicks an answer meanwhile.
    view.rerender(
      <HostGame
        state={run([startGame(), startRound(), reveal('q1-chips')])}
        {...props}
      />,
    )
    await act(async () =>
      answer({ kind: HeardKind.ANSWER, answerId: 'q1-blanket', summary: 'x' }),
    )
    expect(
      screen.getByText('The game moved on, so that answer was left out.'),
    ).toBeInTheDocument()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('withdraws a call once the host moves the game on', async () => {
    const judge = judging({ kind: HeardKind.NONE, summary: 'Toothbrush' })
    const { speech, user, view, props } = mainRound(judge)
    await hear(user, speech, 'a toothbrush')
    await screen.findByRole('button', { name: 'Accept' })
    view.rerender(
      <HostGame
        state={run([startGame(), startRound(), reveal('q1-chips')])}
        {...props}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    expect(screen.queryByText(/^Claude's call:/)).toBeNull()
  })

  it("doesn't judge an answer when the game moves on while the player talks", async () => {
    const judge = judging({ kind: HeardKind.NONE, summary: 'x' })
    const { speech, user, view, props } = mainRound(judge)
    await user.click(button('Listen'))
    act(() => speech.last().say('blanket'))
    // The host clicks an answer before the pause ends the listening.
    view.rerender(
      <HostGame
        state={run([startGame(), startRound(), reveal('q1-chips')])}
        {...props}
      />,
    )
    await act(async () => speech.last().end())
    expect(judge).not.toHaveBeenCalled()
    expect(
      screen.getByText('The game moved on, so that answer was left out.'),
    ).toBeInTheDocument()
  })

  it("explains when Claude can't judge", async () => {
    const judge = vi.fn<Judge>(async () => {
      throw new Error('Claude is busy right now. Try again in a minute.')
    })
    const { speech, user } = mainRound(judge)
    await hear(user, speech, 'blanket')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Claude is busy right now.',
    )
  })

  it('says when no answer was caught', async () => {
    const { speech, user } = mainRound(judging({ kind: HeardKind.NOTHING }))
    await hear(user, speech, 'um')
    expect(
      await screen.findByText("Claude didn't catch an answer. Listen again."),
    ).toBeInTheDocument()
  })

  it('listens, then stops, with the space bar', async () => {
    const judge = judging({ kind: HeardKind.NONE, summary: 'Toothbrush' })
    const { speech, user } = mainRound(judge)
    expect(button('Listen')).toHaveAttribute('aria-keyshortcuts', 'Space')
    // Only space.
    await user.keyboard('l{Enter}')
    expect(speech.instances).toHaveLength(0)
    await user.keyboard(' ')
    expect(speech.last().started).toBe(true)
    // Stop listening says the mic is on: no line for it here.
    expect(screen.queryByText(MicMessage.LISTENING)).toBeNull()
    act(() => speech.last().say('a toothbrush', false))
    await user.keyboard(' ')
    expect(judge).toHaveBeenCalledWith(
      expect.objectContaining({ said: 'a toothbrush' }),
    )
    expect(logLines()).toContain(MicLog.HOST_STOP)
  })

  // Key down and key up are both cancelled, since browsers differ on which one
  // presses a button; this test's browser stops the press if either is.
  it("doesn't press the button last clicked when space starts the mic", async () => {
    const { speech, dispatch, user } = mainRound(judging(nothingHeard))
    await user.click(button(/wrong answer/i))
    expect(dispatch).toHaveBeenCalledOnce()
    await user.keyboard(' ')
    expect(speech.last().started).toBe(true)
    expect(dispatch).toHaveBeenCalledOnce()
  })

  it('leaves space alone in a field, and ignores a held-down key', async () => {
    const { speech, user } = mainRound(judging(nothingHeard))
    await user.click(screen.getByRole('checkbox', { name: AUTO }))
    await user.keyboard(' ')
    expect(speech.instances).toHaveLength(0)
    // The space toggled the checkbox back, as it should.
    expect(screen.getByRole('checkbox', { name: AUTO })).not.toBeChecked()
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: ' ', repeat: true }),
      )
    })
    expect(speech.instances).toHaveLength(0)
  })

  it('needs a Claude key, and a browser that can listen', () => {
    const { view } = mainRound(null)
    expect(screen.queryByRole('button', { name: 'Listen' })).toBeNull()
    expect(screen.getByText(/needs Claude/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '#/settings',
    )
    view.unmount()
    vi.unstubAllGlobals()
    render(
      <HostGame
        state={run([startGame(), startRound()])}
        upcoming={null}
        bonusQuestions={null}
        dispatch={() => true}
        judge={judging({ kind: HeardKind.NOTHING })}
      />,
    )
    expect(screen.getByText(/needs Chrome or Edge/)).toBeInTheDocument()
  })
})

describe('the mic in the bonus round (D31)', () => {
  /**
   * The host console with a real game behind it, the clock started `ago` ms
   * before now; every event the console sends is logged.
   */
  function live(
    judge: Judge,
    { player2 = false, ago = 0 }: { player2?: boolean; ago?: number } = {},
  ) {
    const speech = installFakeSpeech()
    const sent: GameEvent[] = []
    const clock = startClock(Date.now() - ago)
    const start = player2
      ? [...bonusP2Ready(), clock]
      : [...gameWonByA(), startBonus(), clock]
    function LiveBonus() {
      const game = useRef(run(start))
      const [state, setState] = useState(game.current)
      const dispatch = (event: GameEvent) => {
        sent.push(event)
        if (!canApply(game.current, event)) return false
        game.current = applyEvent(game.current, event)
        setState(game.current)
        return true
      }
      return <HostBonus state={state} dispatch={dispatch} judge={judge} />
    }
    render(<LiveBonus />)
    /** Waits until the mic is on, `n` listens in. */
    const listening = (n: number) =>
      waitFor(() => {
        expect(speech.instances).toHaveLength(n)
        expect(speech.last().started).toBe(true)
      })
    /** The player says `words`, then pauses. */
    const says = async (words: string) => {
      act(() => speech.last().say(words))
      await act(async () => speech.last().end())
    }
    return { speech, sent, listening, says, user: userEvent.setup() }
  }
  const question = (n: number) =>
    screen.findByRole('heading', {
      name: new RegExp(`question ${n} of 5`, 'i'),
    })
  const heard = (...calls: Heard[]) => {
    const judge = vi.fn<Judge>()
    calls.forEach((h) => judge.mockResolvedValueOnce(h))
    return judge
  }

  it('listens by itself, records what Claude heard, and moves to the next question', async () => {
    const judge = heard(
      { kind: HeardKind.ANSWER, answerId: 'b1-drinks', summary: 'Lemonade' },
      { kind: HeardKind.NONE, summary: 'Frisbee' },
    )
    const { speech, sent, listening, says } = live(judge)
    await listening(1)
    expect(
      screen.getByText(/player 1 is answering question 1/i),
    ).toBeInTheDocument()
    // Nothing to accept: every call is recorded as it comes.
    expect(screen.queryByRole('checkbox', { name: AUTO })).toBeNull()
    // Nor anything to stop: the mic runs the turn, and space is left alone.
    expect(screen.queryByRole('button', { name: /stop listening/i })).toBeNull()
    expect(button('Restart mic')).toBeInTheDocument()
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
    })
    expect(speech.instances).toHaveLength(1)
    // The host can see the mic is on, until words come.
    expect(screen.getByText(MicMessage.LISTENING)).toBeInTheDocument()
    act(() => speech.last().say('lemon', false))
    expect(screen.queryByText(MicMessage.LISTENING)).toBeNull()

    await says('lemonade')
    expect(judge).toHaveBeenCalledWith(
      expect.objectContaining({ said: 'lemonade', bonus: true }),
    )
    expect(judge.mock.calls[0][0].question.id).toBe('b1')
    await question(2)
    expect(sent).toContainEqual({
      type: GameEventType.BONUS_ANSWER,
      answerId: 'b1-drinks',
      text: 'Lemonade',
    })
    expect(
      screen.getByText('Accepted: “Lemonade”, counted as Drinks.'),
    ).toBeInTheDocument()

    // And straight on to question 2; an answer not on the survey, in their words.
    await listening(2)
    await says('a frisbee')
    expect(judge.mock.calls[1][0].question.id).toBe('b2')
    await question(3)
    expect(sent).toContainEqual({
      type: GameEventType.BONUS_ANSWER,
      answerId: null,
      text: 'Frisbee',
    })
    await listening(3)
  })

  it("keeps listening while Claude judges, and doesn't cut off the next answer", async () => {
    let answer1: (heard: Heard) => void = () => {}
    const judge = vi
      .fn<Judge>()
      .mockImplementationOnce(() => new Promise((r) => (answer1 = r)))
      .mockResolvedValueOnce({ kind: HeardKind.NONE, summary: 'Frisbee' })
    const { speech, sent, listening, says } = live(judge)
    await listening(1)
    await says('lemonade')
    // Claude is still judging question 1, and the mic is already back on.
    expect(screen.getByText(MicMessage.JUDGING)).toBeInTheDocument()
    await listening(2)
    const second = speech.last()
    act(() => second.say('a fris', false))
    await act(async () =>
      answer1({
        kind: HeardKind.ANSWER,
        answerId: 'b1-drinks',
        summary: 'Lemonade',
      }),
    )
    await question(2)
    // Recording question 1's answer leaves the player's next answer alone.
    expect(second.started).toBe(true)
    expect(speech.instances).toHaveLength(2)
    await says('a frisbee')
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(2))
    expect(judge.mock.calls[1][0]).toMatchObject({
      said: 'a frisbee',
      question: expect.objectContaining({ id: 'b2' }),
    })
    await question(3)
    expect(sent).toContainEqual({
      type: GameEventType.BONUS_ANSWER,
      answerId: null,
      text: 'Frisbee',
    })
  })

  it('leaves out what was said before the last answer was recorded', async () => {
    let answer1: (heard: Heard) => void = () => {}
    const judge = vi
      .fn<Judge>()
      .mockImplementationOnce(() => new Promise((r) => (answer1 = r)))
      .mockResolvedValueOnce({ kind: HeardKind.PASS })
    const { listening, says } = live(judge)
    await listening(1)
    await says('lemonade')
    await listening(2)
    // Said while Claude judged question 1, before question 2 was read out:
    // about question 1, so it isn't judged on question 2.
    await says('no, coffee')
    expect(judge).toHaveBeenCalledTimes(1)
    await act(async () =>
      answer1({
        kind: HeardKind.ANSWER,
        answerId: 'b1-drinks',
        summary: 'Lemonade',
      }),
    )
    await question(2)
    expect(logLines()).toContain(MicLog.SAID_BEFORE)
    expect(judge).toHaveBeenCalledTimes(1)
    await listening(3)
    await says('pass')
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(2))
    expect(judge.mock.calls[1][0]).toMatchObject({
      said: 'pass',
      question: expect.objectContaining({ id: 'b2' }),
    })
    await question(3)
  })

  it('judges what was said while Claude was busy, if the game is still there', async () => {
    let answer1: (heard: Heard) => void = () => {}
    const judge = vi
      .fn<Judge>()
      .mockImplementationOnce(() => new Promise((r) => (answer1 = r)))
      .mockResolvedValueOnce({
        kind: HeardKind.ANSWER,
        answerId: 'b1-chips',
        summary: 'Chips',
      })
    const { sent, listening, says } = live(judge)
    await listening(1)
    await says('um')
    await listening(2)
    await says('chips')
    expect(judge).toHaveBeenCalledTimes(1)
    await act(async () => answer1({ kind: HeardKind.NOTHING }))
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(2))
    expect(judge.mock.calls[1][0]).toMatchObject({
      said: 'chips',
      question: expect.objectContaining({ id: 'b1' }),
    })
    await question(2)
    expect(sent).toContainEqual({
      type: GameEventType.BONUS_ANSWER,
      answerId: 'b1-chips',
      text: 'Chips',
    })
  })

  it('keeps a log of what the mic and Claude did, to see where it stopped', async () => {
    const judge = heard({
      kind: HeardKind.ANSWER,
      answerId: 'b1-drinks',
      summary: 'Lemonade',
    })
    const { listening, says, user } = live(judge)
    await listening(1)
    await says('lemonade')
    await question(2)
    await listening(2)
    await user.click(button('Restart mic'))
    await listening(3)
    await user.click(screen.getByText(MicLog.TITLE))
    expect(logLines()).toEqual([
      'Mic on',
      'Chrome hears sound',
      'Chrome hears speech',
      'Heard “lemonade”',
      'Claude: “Lemonade”, counted as Drinks.',
      'Recorded',
      'Mic on',
      'Chrome hears sound',
      'Host started the mic',
      'Old mic ended',
      'Mic on',
      'Chrome hears sound',
    ])
  })

  it('hears a pass, and moves on', async () => {
    const { sent, listening, says } = live(heard({ kind: HeardKind.PASS }))
    await listening(1)
    await says('pass')
    await question(2)
    expect(sent).toContainEqual({ type: GameEventType.BONUS_PASS })
    await listening(2)
  })

  it("asks player 2 to try again on player 1's answer, and listens again", async () => {
    // Player 1 said sandwiches to question 1.
    const { listening, says } = live(
      heard({
        kind: HeardKind.ANSWER,
        answerId: 'b1-sandwiches',
        summary: 'Subs',
      }),
      { player2: true },
    )
    await listening(1)
    await says('subs')
    expect(
      await screen.findByText('Same as player 1: ask them to try again.'),
    ).toBeInTheDocument()
    await listening(2)
    expect(
      screen.getByRole('heading', { name: /question 1 of 5/i }),
    ).toBeInTheDocument()
  })

  it('listens again after silence, or when Claude caught no answer', async () => {
    const judge = heard({ kind: HeardKind.NOTHING })
    const { speech, listening, says } = live(judge)
    await listening(1)
    await act(async () => speech.last().end())
    await listening(2)
    await says('um')
    await listening(3)
    expect(screen.queryByText(MicMessage.NOTHING)).toBeNull()
    expect(logLines()).toContain(MicLog.NOTHING)
  })

  it('starts afresh on the new question when the host clicks an answer', async () => {
    const judge = heard({
      kind: HeardKind.ANSWER,
      answerId: 'b2-chips',
      summary: 'Chips',
    })
    const { speech, user, listening, says } = live(judge)
    await listening(1)
    const first = speech.last()
    act(() => first.say('sandw', false))
    await user.click(button('Not on the survey'))
    await question(2)
    await listening(2)
    expect(first.started).toBe(false)
    await says('chips')
    expect(judge).toHaveBeenCalledOnce()
    expect(judge.mock.calls[0][0].question.id).toBe('b2')
  })

  it('stops listening when Claude fails, until the game moves on', async () => {
    const judge = vi
      .fn<Judge>()
      .mockRejectedValueOnce(new AiError(AiMessage.BAD_KEY))
      .mockResolvedValue({ kind: HeardKind.PASS })
    const { speech, user, listening, says } = live(judge)
    await listening(1)
    await says('blanket')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      AiMessage.BAD_KEY,
    )
    expect(logLines()).toContain(AiMessage.BAD_KEY)
    // The mic is off (whether or not it was back on while Claude judged);
    // give a wrongly restarted one the chance to show itself.
    const mics = speech.instances.length
    await act(() => new Promise((r) => setTimeout(r, 150)))
    expect(speech.instances).toHaveLength(mics)
    expect(speech.last().started).toBe(false)
    await user.click(button(/^Blanket/))
    await question(2)
    await listening(mics + 1)
  })

  it('switches the mic off when Claude fails after it was back on', async () => {
    let fail: (e: Error) => void = () => {}
    const judge = vi.fn<Judge>(
      () => new Promise((_, reject) => (fail = reject)),
    )
    const { speech, listening, says } = live(judge)
    await listening(1)
    await says('blanket')
    await listening(2)
    await act(async () => fail(new AiError(AiMessage.BAD_KEY)))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      AiMessage.BAD_KEY,
    )
    expect(speech.last().started).toBe(false)
    expect(screen.queryByText(MicMessage.LISTENING)).toBeNull()
  })

  it('listens again when Chrome stops the mic by itself', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { speech, listening } = live(heard())
    await listening(1)
    // Seen in play: the mic went quiet, with nothing on screen to say so.
    await act(async () => speech.last().fail('aborted'))
    await listening(2)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  const micButton = () =>
    screen.queryByRole('button', { name: /^(restart mic|listen)$/i })

  it('lets the host restart the mic while Claude judges, keeping the answer heard', async () => {
    let answer1: (heard: Heard) => void = () => {}
    const judge = vi.fn<Judge>(() => new Promise((r) => (answer1 = r)))
    const { sent, user, listening, says } = live(judge)
    await listening(1)
    await says('chips')
    expect(screen.getByText(MicMessage.JUDGING)).toBeInTheDocument()
    await listening(2)
    await user.click(button('Restart mic'))
    await listening(3)
    await act(async () =>
      answer1({
        kind: HeardKind.ANSWER,
        answerId: 'b1-chips',
        summary: 'Chips',
      }),
    )
    await question(2)
    expect(sent).toContainEqual({
      type: GameEventType.BONUS_ANSWER,
      answerId: 'b1-chips',
      text: 'Chips',
    })
  })

  it("doesn't end the turn at the buzzer while words still wait for Claude", async () => {
    let answer1: (heard: Heard) => void = () => {}
    const judge = vi
      .fn<Judge>()
      .mockImplementationOnce(() => new Promise((r) => (answer1 = r)))
      .mockResolvedValueOnce({
        kind: HeardKind.ANSWER,
        answerId: 'b1-chips',
        summary: 'Chips',
      })
    const ago = DEFAULT_CONFIG.bonusSeconds[0] * 1000 - 2500
    const { speech, sent, listening, says } = live(judge, { ago })
    await listening(1)
    await says('um')
    await listening(2)
    // Still talking at the buzzer, with Claude still on the first.
    act(() => speech.last().say('chips', false))
    expect(
      await screen.findByText(
        /time's up/i,
        { selector: '[role=status]' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    await act(async () => answer1({ kind: HeardKind.NOTHING }))
    await waitFor(() =>
      expect(sent).toContainEqual({ type: GameEventType.BONUS_END_TURN }),
    )
    const answered = sent.findIndex(
      (e) => e.type === GameEventType.BONUS_ANSWER,
    )
    expect(answered).toBeGreaterThanOrEqual(0)
    expect(answered).toBeLessThan(
      sent.findIndex((e) => e.type === GameEventType.BONUS_END_TURN),
    )
  })

  it('drops words Chrome hands over late, once the host has clicked the answer', async () => {
    const judge = heard({ kind: HeardKind.NONE, summary: 'Chips' })
    const ago = DEFAULT_CONFIG.bonusSeconds[0] * 1000 - 1500
    const { speech, sent, user, listening } = live(judge, { ago })
    await listening(1)
    // Seen in play: Chrome slow to stop the mic at the buzzer.
    const slow = speech.last()
    slow.stop = () => {}
    act(() => slow.say('chips', false))
    expect(
      await screen.findByText(
        /time's up/i,
        { selector: '[role=status]' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
    await user.click(button(/^Chips/))
    // Time's up and nothing left to hear: the turn ends.
    await waitFor(() =>
      expect(sent).toContainEqual({ type: GameEventType.BONUS_END_TURN }),
    )
    // Long past when the stop would have been forced.
    await act(() => new Promise((r) => setTimeout(r, STOP_WAIT_MS + 200)))
    expect(judge).not.toHaveBeenCalled()
    expect(
      sent.filter((e) => e.type === GameEventType.BONUS_ANSWER),
    ).toHaveLength(1)
  })

  it('judges again after the host moves on while Claude was still judging', async () => {
    const judge = vi
      .fn<Judge>()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce({ kind: HeardKind.PASS })
    const { user, listening, says } = live(judge)
    await listening(1)
    await says('sandwiches')
    await user.click(button(/^Sandwiches/))
    await question(2)
    await listening(3)
    await says('pass')
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(2))
    expect(judge.mock.calls[1][0].question.id).toBe('b2')
  })

  it('leaves a call the game refused up for the host, as the mic listens on', async () => {
    const speech = installFakeSpeech()
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-chips',
      summary: 'Chips',
    })
    render(
      <MicPanel
        judge={judge}
        question={makeQuestion()}
        bonus
        moment={1}
        suggest={() => ({
          text: 'Chips',
          event: { type: GameEventType.BONUS_PASS },
        })}
        dispatch={() => false}
        hands={{ running: true, timeUp: false, onTimeUp: vi.fn() }}
      />,
    )
    act(() => speech.last().say('chips'))
    await act(async () => speech.last().end())
    expect(await screen.findByText("Claude's call: Chips")).toBeInTheDocument()
    // The mic, back on, hears silence and listens again: the call stays.
    await act(async () => speech.last().end())
    await waitFor(() => expect(speech.instances.length).toBeGreaterThan(2))
    expect(screen.getByText("Claude's call: Chips")).toBeInTheDocument()
  })

  it('hides the mic button at the buzzer, while the turn ends itself', async () => {
    const ago = DEFAULT_CONFIG.bonusSeconds[0] * 1000 - 300
    const { speech, listening } = live(heard(), { ago })
    await listening(1)
    // Chrome ends a stopped mic a moment later, not at once.
    Object.getPrototypeOf(speech.last()).stop = () => {}
    expect(
      await screen.findByText(/time's up/i, { selector: '[role=status]' }),
    ).toBeInTheDocument()
    expect(speech.last().started).toBe(true)
    expect(micButton()).toBeNull()
  })

  it('lets the host restart the mic while it runs', async () => {
    const { speech, user, listening } = live(heard())
    await listening(1)
    const first = speech.last()
    await user.click(button('Restart mic'))
    await listening(2)
    expect(first.started).toBe(false)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('lets the host start the mic again after it stops on an error', async () => {
    const { speech, user, listening } = live(heard())
    await listening(1)
    act(() => speech.last().fail('network'))
    expect(screen.queryByText(MicMessage.LISTENING)).toBeNull()
    await user.click(await screen.findByRole('button', { name: 'Listen' }))
    await listening(2)
  })

  it('gives up on a mic that keeps stopping the moment it starts', async () => {
    const { speech, listening } = live(heard())
    for (let n = 1; n <= 3; n++) {
      await listening(n)
      await act(async () => speech.last().end())
    }
    expect(await screen.findByRole('alert')).toHaveTextContent(
      MicMessage.FAILED,
    )
    await act(() => new Promise((r) => setTimeout(r, 150)))
    expect(speech.instances).toHaveLength(3)
  })

  it("when time's up, records the words said before the buzzer, then ends the turn", async () => {
    const judge = heard({
      kind: HeardKind.ANSWER,
      answerId: 'b1-chips',
      summary: 'Chips',
    })
    // 0.3 s left on player 1's clock.
    const ago = DEFAULT_CONFIG.bonusSeconds[0] * 1000 - 300
    const { speech, sent, listening } = live(judge, { ago })
    await listening(1)
    // Still talking at the buzzer: what was said so far counts.
    act(() => speech.last().say('chips', false))
    await waitFor(() =>
      expect(sent.at(-1)).toEqual({ type: GameEventType.BONUS_END_TURN }),
    )
    expect(sent).toEqual([
      {
        type: GameEventType.BONUS_ANSWER,
        answerId: 'b1-chips',
        text: 'Chips',
      },
      { type: GameEventType.BONUS_END_TURN },
    ])
  })

  it("doesn't end a turn whose clock ran out before it was shown (an undo)", async () => {
    // Undoing the turn's end brings back a turn with no time left.
    const ago = DEFAULT_CONFIG.bonusSeconds[0] * 1000 + 5_000
    const judge = heard({
      kind: HeardKind.ANSWER,
      answerId: 'b1-chips',
      summary: 'Chips',
    })
    const { speech, sent, user, listening, says } = live(judge, { ago })
    expect(
      await screen.findByText(/time's up/i, { selector: '[role=status]' }),
    ).toBeInTheDocument()
    await act(() => new Promise((r) => setTimeout(r, 150)))
    expect(sent).toEqual([])
    expect(speech.instances).toHaveLength(0)

    // The host can still listen for an answer given before the buzzer.
    await user.click(button('Listen'))
    await listening(1)
    await says('chips')
    await question(2)
    expect(sent).toEqual([
      { type: GameEventType.BONUS_ANSWER, answerId: 'b1-chips', text: 'Chips' },
    ])
    // With no time left, the next one waits for the host too.
    await act(() => new Promise((r) => setTimeout(r, 150)))
    expect(speech.instances).toHaveLength(1)
    expect(button('Listen')).toBeInTheDocument()
  })

  it("ends the turn when time's up and nothing is being said", async () => {
    const ago = DEFAULT_CONFIG.bonusSeconds[0] * 1000 - 300
    const { speech, sent, listening } = live(heard(), { ago })
    await listening(1)
    await waitFor(() =>
      expect(sent).toEqual([{ type: GameEventType.BONUS_END_TURN }]),
    )
    // Silence at the buzzer doesn't start the mic again.
    expect(speech.instances).toHaveLength(1)
  })
})
