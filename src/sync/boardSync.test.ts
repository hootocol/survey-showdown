import { afterEach, describe, expect, it, vi } from 'vitest'
import { toBoardView } from '../engine/boardView'
import {
  run,
  startGame,
  startRound,
  showQuestion,
} from '../engine/testFixtures'
import { Theme } from '../settings/theme'
import type { BoardSnapshot } from './boardSync'
import { createBoardSync, createHostSync } from './boardSync'

const channelName = () => `test-${Math.random()}`

function snapshot(): BoardSnapshot {
  return {
    view: toBoardView(run([startGame(), startRound(), showQuestion])),
    theme: Theme.HOLIDAY,
  }
}

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((close) => close())
})

describe('host ↔ board sync', () => {
  it('sends the current board to a board window when it opens', async () => {
    const name = channelName()
    const current = snapshot()
    const host = createHostSync(new BroadcastChannel(name), () => current)
    const onSnapshot = vi.fn()
    const board = createBoardSync(new BroadcastChannel(name), onSnapshot)
    cleanups.push(host.close, board.close)

    await vi.waitFor(() => expect(onSnapshot).toHaveBeenCalledWith(current))
  })

  it('pushes every published change to the board', async () => {
    const name = channelName()
    const host = createHostSync(new BroadcastChannel(name), () => null)
    const onSnapshot = vi.fn()
    const board = createBoardSync(new BroadcastChannel(name), onSnapshot)
    cleanups.push(host.close, board.close)

    const next = snapshot()
    host.publish(next)
    await vi.waitFor(() => expect(onSnapshot).toHaveBeenCalledWith(next))
  })

  it('sends nothing to a new board window before a game exists', async () => {
    const name = channelName()
    const getSnapshot = vi.fn(() => null)
    const host = createHostSync(new BroadcastChannel(name), getSnapshot)
    const onSnapshot = vi.fn()
    const board = createBoardSync(new BroadcastChannel(name), onSnapshot)
    cleanups.push(host.close, board.close)

    await vi.waitFor(() => expect(getSnapshot).toHaveBeenCalled())
    expect(onSnapshot).not.toHaveBeenCalled()
  })

  it('ignores messages it does not understand', async () => {
    const name = channelName()
    const onSnapshot = vi.fn()
    const board = createBoardSync(new BroadcastChannel(name), onSnapshot)
    const stranger = new BroadcastChannel(name)
    cleanups.push(board.close, () => stranger.close())

    stranger.postMessage({ type: 'boardState' }) // no snapshot
    stranger.postMessage('hello')
    const host = createHostSync(new BroadcastChannel(name), () => null)
    cleanups.push(host.close)
    const next = snapshot()
    host.publish(next)
    await vi.waitFor(() => expect(onSnapshot).toHaveBeenCalledTimes(1))
    expect(onSnapshot).toHaveBeenCalledWith(next)
  })

  it("tells the host the board's state, as it opens and as it changes", async () => {
    const name = channelName()
    const onStatus = vi.fn()
    const host = createHostSync(
      new BroadcastChannel(name),
      () => null,
      onStatus,
    )
    let status = { fullscreen: false, soundOn: false }
    const board = createBoardSync(
      new BroadcastChannel(name),
      vi.fn(),
      () => status,
    )
    cleanups.push(host.close, board.close)

    await vi.waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(status))
    status = { fullscreen: true, soundOn: true }
    board.sendStatus()
    await vi.waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith({
        fullscreen: true,
        soundOn: true,
      }),
    )
  })

  it('hears from a board that was already open when the host started', async () => {
    const name = channelName()
    const status = { fullscreen: true, soundOn: false }
    const board = createBoardSync(
      new BroadcastChannel(name),
      vi.fn(),
      () => status,
    )
    const onStatus = vi.fn()
    const host = createHostSync(
      new BroadcastChannel(name),
      () => null,
      onStatus,
    )
    cleanups.push(host.close, board.close)
    await vi.waitFor(() => expect(onStatus).toHaveBeenCalledWith(status))
  })

  it('tells the host when the board window closes', async () => {
    const name = channelName()
    const onStatus = vi.fn()
    const host = createHostSync(
      new BroadcastChannel(name),
      () => null,
      onStatus,
    )
    const board = createBoardSync(new BroadcastChannel(name), vi.fn(), () => ({
      fullscreen: false,
      soundOn: false,
    }))
    cleanups.push(host.close)
    await vi.waitFor(() => expect(onStatus).toHaveBeenCalled())
    board.close()
    await vi.waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(null))
    // Closing again (the page going away, then the window unmounting) is fine.
    expect(() => board.close()).not.toThrow()
  })

  it('hears from a second board window that stays open when one closes', async () => {
    const name = channelName()
    const onStatus = vi.fn()
    const host = createHostSync(
      new BroadcastChannel(name),
      () => null,
      onStatus,
    )
    const stray = createBoardSync(new BroadcastChannel(name), vi.fn())
    const tv = { fullscreen: true, soundOn: true }
    const board = createBoardSync(new BroadcastChannel(name), vi.fn(), () => tv)
    cleanups.push(host.close, board.close)
    await vi.waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(tv))
    stray.close()
    await vi.waitFor(() => expect(onStatus).toHaveBeenCalledWith(null))
    await vi.waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(tv))
  })

  it("asks again whenever the host wants the board's state", async () => {
    const name = channelName()
    const onStatus = vi.fn()
    const host = createHostSync(
      new BroadcastChannel(name),
      () => null,
      onStatus,
    )
    const board = createBoardSync(new BroadcastChannel(name), vi.fn())
    cleanups.push(host.close, board.close)
    await vi.waitFor(() => expect(onStatus).toHaveBeenCalled())
    onStatus.mockClear()
    host.requestStatus()
    await vi.waitFor(() =>
      expect(onStatus).toHaveBeenCalledWith({
        fullscreen: false,
        soundOn: false,
      }),
    )
  })
})
