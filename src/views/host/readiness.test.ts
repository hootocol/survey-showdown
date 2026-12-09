import { describe, expect, it } from 'vitest'
import { ReadyCheck, readyChecks } from './readiness'

const allSet = {
  board: { fullscreen: true, soundOn: true },
  hasKey: true,
  speech: true,
}
const failing = (checks: ReturnType<typeof readyChecks>) =>
  checks.filter((c) => !c.ok).map((c) => c.id)

describe('getting the TV ready', () => {
  it('is all set with the board full screen, sound on, and the mic usable', () => {
    expect(failing(readyChecks(allSet))).toEqual([])
    expect(readyChecks(allSet).map((c) => c.id)).toEqual([
      ReadyCheck.BOARD,
      ReadyCheck.FULLSCREEN,
      ReadyCheck.SOUND,
      ReadyCheck.MIC,
    ])
  })

  it('says how to fix each thing that is not ready', () => {
    const checks = readyChecks({
      board: { fullscreen: false, soundOn: false },
      hasKey: true,
      speech: true,
    })
    expect(failing(checks)).toEqual([ReadyCheck.FULLSCREEN, ReadyCheck.SOUND])
    for (const check of checks.filter((c) => !c.ok)) {
      expect(check.fix).toBeTruthy()
    }
  })

  it('counts nothing on the TV as ready while the board window is closed', () => {
    expect(failing(readyChecks({ ...allSet, board: null }))).toEqual([
      ReadyCheck.BOARD,
      ReadyCheck.FULLSCREEN,
      ReadyCheck.SOUND,
    ])
  })

  it('treats the mic as optional, and says why it is off', () => {
    const noKey = readyChecks({ ...allSet, hasKey: false })
    const mic = noKey.find((c) => c.id === ReadyCheck.MIC)!
    expect(mic).toMatchObject({ ok: false, optional: true })
    expect(mic.fix).toMatch(/key/i)
    const noSpeech = readyChecks({ ...allSet, speech: false })
    expect(noSpeech.find((c) => c.id === ReadyCheck.MIC)!.fix).toMatch(/Chrome/)
  })
})
