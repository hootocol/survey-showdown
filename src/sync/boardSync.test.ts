import { afterEach, describe, expect, it, vi } from 'vitest'
import { toBoardView } from '../engine/boardView'
import { run, startGame, startRound } from '../engine/testFixtures'
import { Theme } from '../settings/theme'
import type { BoardSnapshot } from './boardSync'
import { createBoardSync, createHostSync } from './boardSync'

const channelName = () => `test-${Math.random()}`

function snapshot(): BoardSnapshot {
  return {
    view: toBoardView(run([startGame(), startRound()])),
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
})
