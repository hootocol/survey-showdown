// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { installFakeSpeech } from './fakeSpeech'
import {
  OLD_MIC_WAIT_MS,
  SpeechLog,
  SpeechMessage,
  STOP_WAIT_MS,
  useSpeech,
} from './useSpeech'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('listening with the browser', () => {
  it('says when the browser has no speech recognition', () => {
    const { result } = renderHook(() => useSpeech())
    expect(result.current.supported).toBe(false)
  })

  it('shows words as they come, then hands over what was said', () => {
    const speech = installFakeSpeech()
    const done = vi.fn()
    const { result } = renderHook(() => useSpeech())
    expect(result.current.supported).toBe(true)
    act(() => result.current.listen(done))
    const r = speech.last()
    expect(r.started).toBe(true)
    expect(r.interimResults).toBe(true)
    expect(r.continuous).toBe(false)
    expect(result.current.listening).toBe(true)

    act(() => r.say('a pil', false))
    expect(result.current.heard).toBe('a pil')
    act(() => r.say('a pillow'))
    act(() => r.end())
    expect(result.current.listening).toBe(false)
    expect(done).toHaveBeenCalledWith('a pillow', [])
  })

  it("hands over the recognizer's other guesses too", () => {
    const speech = installFakeSpeech()
    const done = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(done))
    expect(speech.last().maxAlternatives).toBe(3)
    // A short word is easy to mishear: "pens" comes second.
    act(() => speech.last().say('pins', true, ['pens', 'Pins', ' pins ']))
    act(() => speech.last().end())
    expect(result.current.heard).toBe('pins')
    expect(done).toHaveBeenCalledWith('pins', ['pens'])
  })

  it('writes "star" as the word, where Chrome wrote "*"', () => {
    const speech = installFakeSpeech()
    const done = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(done))
    // Seen in play: "a star" came back as "A *". A swear word Chrome hides stays hidden.
    act(() => speech.last().say('A *.', true, ['a * or a *', 'the s***']))
    act(() => speech.last().end())
    expect(result.current.heard).toBe('A star.')
    expect(done).toHaveBeenCalledWith('A star.', [
      'a star or a star',
      'the s***',
    ])

    // Written back, a guess the same as the best one is dropped.
    act(() => result.current.listen(done))
    act(() => speech.last().say('A star', true, ['a *', '*']))
    act(() => speech.last().end())
    expect(done).toHaveBeenLastCalledWith('A star', ['star'])
  })

  it('uses what it has when the host stops it early', () => {
    const speech = installFakeSpeech()
    const done = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(done))
    act(() => speech.last().say('teddy', false))
    act(() => result.current.stop())
    expect(done).toHaveBeenCalledWith('teddy', [])
  })

  it.each([
    ['not-allowed', SpeechMessage.BLOCKED],
    ['audio-capture', SpeechMessage.NO_MIC],
    ['no-speech', SpeechMessage.NOTHING_HEARD],
    ['network', SpeechMessage.OFFLINE],
    ['something-else', SpeechMessage.FAILED],
  ])('explains a %s error, and hands over nothing', (code, message) => {
    const speech = installFakeSpeech()
    const done = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(done))
    act(() => speech.last().fail(code))
    expect(result.current.error).toBe(message)
    expect(result.current.listening).toBe(false)
    expect(done).not.toHaveBeenCalled()
  })

  it('says when it heard nothing at all', () => {
    const speech = installFakeSpeech()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn()))
    act(() => speech.last().end())
    expect(result.current.error).toBe(SpeechMessage.NOTHING_HEARD)
  })

  it('says so to the caller when nothing was said, so it can listen again', () => {
    const speech = installFakeSpeech()
    const silence = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn(), silence))
    act(() => speech.last().end())
    expect(silence).toHaveBeenCalledOnce()
    // Chrome's own "no speech" timeout is silence too.
    act(() => result.current.listen(vi.fn(), silence))
    act(() => speech.last().fail('no-speech'))
    expect(silence).toHaveBeenCalledTimes(2)
  })

  it('takes Chrome stopping the mic by itself as a pause, and notes it', () => {
    const log = vi.fn()
    const speech = installFakeSpeech()
    const done = vi.fn()
    const silence = vi.fn()
    const { result } = renderHook(() => useSpeech(log))
    act(() => result.current.listen(done, silence))
    act(() => speech.last().fail('aborted'))
    expect(silence).toHaveBeenCalledOnce()
    expect(result.current.error).toBe(SpeechMessage.NOTHING_HEARD)
    expect(result.current.listening).toBe(false)
    expect(log).toHaveBeenCalledWith(SpeechLog.ABORTED)
    // Words already heard still count.
    act(() => result.current.listen(done, silence))
    act(() => speech.last().say('a sled', false))
    act(() => speech.last().fail('aborted'))
    expect(done).toHaveBeenCalledWith('a sled', [])
    expect(silence).toHaveBeenCalledOnce()
  })

  it('logs each step, so the host can see where the mic stopped', () => {
    const log = vi.fn()
    const speech = installFakeSpeech()
    const { result } = renderHook(() => useSpeech(log))
    act(() => result.current.listen(vi.fn()))
    act(() => speech.last().say('a sl', false))
    act(() => speech.last().say('a sled'))
    act(() => speech.last().end())
    act(() => result.current.listen(vi.fn()))
    act(() => speech.last().end())
    act(() => result.current.listen(vi.fn()))
    act(() => speech.last().fail('network'))
    expect(log.mock.calls.map(([line]) => line)).toEqual([
      SpeechLog.ON,
      SpeechLog.SOUND,
      SpeechLog.SPEECH,
      'Heard “a sled”',
      SpeechLog.ON,
      SpeechLog.SOUND,
      SpeechLog.NOTHING,
      SpeechLog.ON,
      SpeechLog.SOUND,
      'Chrome error: network',
    ])
  })

  it('is never heard from a dropped recognizer again', () => {
    const speech = installFakeSpeech()
    const log = vi.fn()
    const { result } = renderHook(() => useSpeech(log))
    act(() => result.current.listen(vi.fn()))
    const dropped = speech.last()
    act(() => result.current.listen(vi.fn()))
    // Chrome may still deliver its words, or an error, a moment later.
    act(() => dropped.say('old words', false))
    act(() => dropped.fail('network'))
    expect(result.current.heard).toBe('')
    expect(result.current.error).toBeNull()
    expect(result.current.listening).toBe(true)
    // Only its ending is logged: Chrome may hold the mic until then.
    expect(log.mock.calls.map(([line]) => line)).toEqual([
      SpeechLog.ON,
      SpeechLog.SOUND,
      SpeechLog.OLD_ENDED,
      SpeechLog.ON,
      SpeechLog.SOUND,
    ])
  })

  it("doesn't call a failure, or its own abort, silence", () => {
    const speech = installFakeSpeech()
    const silence = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn(), silence))
    act(() => speech.last().fail('network'))
    act(() => result.current.listen(vi.fn(), silence))
    // A new listen aborts the one before.
    act(() => result.current.listen(vi.fn(), silence))
    act(() => speech.last().say('pillow'))
    act(() => speech.last().end())
    expect(silence).not.toHaveBeenCalled()
  })

  it("isn't left listening when the mic won't start", () => {
    const speech = installFakeSpeech()
    const log = vi.fn()
    const { result } = renderHook(() => useSpeech(log))
    act(() => result.current.listen(vi.fn()))
    const proto = Object.getPrototypeOf(speech.last())
    // Chrome ends an aborted recognizer later, and may refuse a new one meanwhile.
    proto.abort = () => {}
    proto.start = () => {
      throw new Error('busy')
    }
    vi.useFakeTimers()
    act(() => result.current.listen(vi.fn()))
    act(() => vi.advanceTimersByTime(OLD_MIC_WAIT_MS))
    vi.useRealTimers()
    expect(result.current.listening).toBe(false)
    expect(result.current.error).toBe(SpeechMessage.FAILED)
    expect(log).toHaveBeenLastCalledWith(SpeechLog.WONT_START)
  })

  it('waits for the old mic to end before starting a new one: Chrome can lock up otherwise', () => {
    const speech = installFakeSpeech()
    const log = vi.fn()
    const { result } = renderHook(() => useSpeech(log))
    act(() => result.current.listen(vi.fn()))
    const old = speech.last()
    // Seen in play: Chrome ends an aborted mic most of a second later.
    old.abort = () => old.onerror?.({ error: 'aborted' })
    const done = vi.fn()
    act(() => result.current.listen(done))
    const next = speech.last()
    expect(next).not.toBe(old)
    expect(next.started).toBe(false)
    // Listening, as far as the host can tell: it starts the moment it can.
    expect(result.current.listening).toBe(true)
    expect(log).toHaveBeenLastCalledWith(SpeechLog.WAITING)
    act(() => old.end())
    expect(next.started).toBe(true)
    act(() => next.say('pillow'))
    act(() => next.end())
    expect(done).toHaveBeenCalledWith('pillow', [])
  })

  it("starts anyway if the old mic doesn't end in time", () => {
    vi.useFakeTimers()
    const speech = installFakeSpeech()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn()))
    const old = speech.last()
    old.abort = () => {}
    act(() => result.current.listen(vi.fn()))
    const starts = vi.spyOn(speech.last(), 'start' as never)
    act(() => vi.advanceTimersByTime(OLD_MIC_WAIT_MS - 1))
    expect(speech.last().started).toBe(false)
    act(() => vi.advanceTimersByTime(1))
    expect(speech.last().started).toBe(true)
    // Its late end doesn't start anything twice.
    act(() => old.end())
    expect(starts).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it("can be stopped while it waits for the old mic, and doesn't start", () => {
    const speech = installFakeSpeech()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn()))
    const old = speech.last()
    old.abort = () => {}
    const silence = vi.fn()
    act(() => result.current.listen(vi.fn(), silence))
    act(() => result.current.stop())
    expect(result.current.listening).toBe(false)
    expect(silence).toHaveBeenCalled()
    act(() => old.end())
    expect(speech.last().started).toBe(false)
  })

  it("stops when the host says, even when Chrome doesn't", () => {
    vi.useFakeTimers()
    const speech = installFakeSpeech()
    const log = vi.fn()
    const done = vi.fn()
    const { result } = renderHook(() => useSpeech(log))
    act(() => result.current.listen(done))
    const stuck = speech.last()
    // Seen in play: Stop listening pressed four times, and the mic stayed on.
    stuck.stop = () => {}
    stuck.abort = () => {}
    act(() => stuck.say('pas', false))
    act(() => result.current.stop())
    act(() => vi.advanceTimersByTime(STOP_WAIT_MS - 1))
    expect(result.current.listening).toBe(true)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.listening).toBe(false)
    expect(done).toHaveBeenCalledWith('pas', [])
    expect(log).toHaveBeenCalledWith(SpeechLog.FORCED_OFF)
    // Its words handed over, a new listen waits for the stuck mic to end.
    act(() => result.current.listen(vi.fn()))
    expect(speech.last().started).toBe(false)
    expect(log).toHaveBeenLastCalledWith(SpeechLog.WAITING)
    // Chrome catching up later changes nothing.
    act(() => stuck.say('pastry'))
    act(() => stuck.end())
    expect(done).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('makes a listen started from the forced stop wait for the stuck mic', () => {
    vi.useFakeTimers()
    const speech = installFakeSpeech()
    const { result } = renderHook(() => useSpeech())
    // Hands straight to a new listen, as a caller may.
    const done = vi.fn(() => result.current.listen(vi.fn()))
    act(() => result.current.listen(done))
    const stuck = speech.last()
    stuck.stop = () => {}
    stuck.abort = () => {}
    act(() => stuck.say('pastry'))
    act(() => result.current.stop())
    act(() => vi.advanceTimersByTime(STOP_WAIT_MS))
    expect(done).toHaveBeenCalledOnce()
    expect(speech.last()).not.toBe(stuck)
    expect(speech.last().started).toBe(false)
    vi.useRealTimers()
  })

  it('stops listening when the page goes away', () => {
    const speech = installFakeSpeech()
    const done = vi.fn()
    const { result, unmount } = renderHook(() => useSpeech())
    act(() => result.current.listen(done))
    act(() => speech.last().say('pillow', false))
    unmount()
    expect(speech.last().started).toBe(false)
    expect(done).not.toHaveBeenCalled()
  })
})
