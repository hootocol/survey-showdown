// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Heard, Judge } from '../../ai/heard'
import { HeardKind } from '../../ai/heard'
import {
  bonusP1Answering,
  bonusP2Answering,
  reveal,
  run,
  startGame,
  startRound,
} from '../../engine/testFixtures'
import type { GameEvent } from '../../engine/types'
import { GameEventType } from '../../engine/types'
import { installFakeSpeech } from '../../speech/fakeSpeech'
import { HostBonus } from './HostBonus'
import { HostGame } from './HostGame'

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const AUTO = "Accept Claude's call automatically"
const judging = (heard: Heard) => vi.fn<Judge>(async () => heard)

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
    <HostGame state={run([startGame(), startRound(), ...events])} {...props} />,
  )
  return { speech, dispatch, user: userEvent.setup(), view, props }
}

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

  it("doesn't accept an answer already on the board", async () => {
    const judge = judging({
      kind: HeardKind.ANSWER,
      answerId: 'q1-blanket',
      summary: 'Blanket',
    })
    const { speech, dispatch, user } = mainRound(judge, [reveal('q1-blanket')])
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

describe('the mic in the bonus round', () => {
  function answering(heard: Heard, events = bonusP1Answering()) {
    const speech = installFakeSpeech()
    const judge = judging(heard)
    const dispatch = vi.fn((_event: GameEvent) => true)
    render(<HostBonus state={run(events)} dispatch={dispatch} judge={judge} />)
    return { speech, judge, dispatch, user: userEvent.setup() }
  }

  it("records Claude's summary of what was said, for the board", async () => {
    const { speech, judge, dispatch, user } = answering({
      kind: HeardKind.ANSWER,
      answerId: 'b1-drinks',
      summary: 'Lemonade',
    })
    await hear(user, speech, 'name something people bring to a picnic lemonade')
    expect(judge).toHaveBeenCalledWith(expect.objectContaining({ bonus: true }))
    await screen.findByText("Claude's call: “Lemonade”, counted as Drinks.")
    await user.click(button('Accept'))
    expect(dispatch).toHaveBeenCalledWith({
      type: GameEventType.BONUS_ANSWER,
      answerId: 'b1-drinks',
      text: 'Lemonade',
    })
  })

  it('records an answer not on the survey, in their words', async () => {
    const { speech, dispatch, user } = answering({
      kind: HeardKind.NONE,
      summary: 'Frisbee',
    })
    await hear(user, speech, 'a frisbee')
    await screen.findByText("Claude's call: “Frisbee”, not on the survey.")
    await user.click(button('Accept'))
    expect(dispatch).toHaveBeenCalledWith({
      type: GameEventType.BONUS_ANSWER,
      answerId: null,
      text: 'Frisbee',
    })
  })

  it('records the call by itself when the host turns that on', async () => {
    const { speech, dispatch, user } = answering({
      kind: HeardKind.ANSWER,
      answerId: 'b1-chips',
      summary: 'Crisps',
    })
    await user.click(screen.getByRole('checkbox', { name: AUTO }))
    await hear(user, speech, 'crisps')
    await screen.findByText('Accepted: “Crisps”, counted as Chips.')
    expect(dispatch).toHaveBeenCalledWith({
      type: GameEventType.BONUS_ANSWER,
      answerId: 'b1-chips',
      text: 'Crisps',
    })
  })

  it("says when player 2 repeats player 1's answer", async () => {
    // Player 1 said sandwiches to question 1.
    const { speech, user } = answering(
      { kind: HeardKind.ANSWER, answerId: 'b1-sandwiches', summary: 'Subs' },
      bonusP2Answering(),
    )
    await hear(user, speech, 'subs')
    await screen.findByText(
      "Claude's call: “Subs”, counted as Sandwiches: the same as player 1, so they try again.",
    )
  })

  it('hears a pass', async () => {
    const { speech, dispatch, user } = answering({ kind: HeardKind.PASS })
    await hear(user, speech, 'pass')
    await screen.findByText("Claude's call: a pass.")
    await user.click(button('Accept'))
    expect(dispatch).toHaveBeenCalledWith({ type: GameEventType.BONUS_PASS })
  })
})
