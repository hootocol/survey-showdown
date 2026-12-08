// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { installFakeSpeech } from './fakeSpeech'
import { SpeechMessage, useSpeech } from './useSpeech'

afterEach(() => vi.unstubAllGlobals())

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
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const speech = installFakeSpeech()
    const done = vi.fn()
    const silence = vi.fn()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(done, silence))
    act(() => speech.last().fail('aborted'))
    expect(silence).toHaveBeenCalledOnce()
    expect(result.current.error).toBe(SpeechMessage.NOTHING_HEARD)
    expect(result.current.listening).toBe(false)
    expect(warn).toHaveBeenCalledOnce()
    // Words already heard still count.
    act(() => result.current.listen(done, silence))
    act(() => speech.last().say('a sled', false))
    act(() => speech.last().fail('aborted'))
    expect(done).toHaveBeenCalledWith('a sled', [])
    expect(silence).toHaveBeenCalledOnce()
    warn.mockRestore()
  })

  it('is never heard from a dropped recognizer again', () => {
    const speech = installFakeSpeech()
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn()))
    const dropped = speech.last()
    act(() => result.current.listen(vi.fn()))
    // Chrome may still deliver its words, or an error, a moment later.
    act(() => dropped.say('old words', false))
    act(() => dropped.fail('network'))
    expect(result.current.heard).toBe('')
    expect(result.current.error).toBeNull()
    expect(result.current.listening).toBe(true)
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
    const { result } = renderHook(() => useSpeech())
    act(() => result.current.listen(vi.fn()))
    const proto = Object.getPrototypeOf(speech.last())
    // Chrome ends an aborted recognizer later, and may refuse a new one meanwhile.
    proto.abort = () => {}
    proto.start = () => {
      throw new Error('busy')
    }
    act(() => result.current.listen(vi.fn()))
    expect(result.current.listening).toBe(false)
    expect(result.current.error).toBe(SpeechMessage.FAILED)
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
