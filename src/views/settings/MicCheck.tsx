import { useEffect, useRef, useState } from 'react'
import type { CheckResult, Frame, StepResult } from '../../speech/micCheck'
import {
  CheckVerdict,
  judgeCheck,
  measureStep,
  SILENT_LEVEL,
} from '../../speech/micCheck'
import type {
  AudioInputOption,
  StereoAudio,
  StereoInput,
} from '../../speech/stereoInput'
import { browserAudio } from '../../speech/stereoInput'
import { clearTwoMics, readTwoMics, saveTwoMics } from '../../speech/twoMics'
import { FRAME_MS, MicCheckMessage, STEP_SECONDS } from './micCheckText'

/** The meters show the last this-many decibels above silence. */
const METER_RANGE_DB = 60
const MICS = [1, 2] as const

/** A channel's live level, on a decibel scale like a mixer's. */
function Meter({ label, level }: { label: string; level: number }) {
  const shown = Math.max(
    0,
    1 + (20 * Math.log10(Math.max(level, 1e-6))) / METER_RANGE_DB,
  )
  return (
    <div className="mic-check__meter">
      <span>{label}</span>
      <div
        role="meter"
        aria-label={`${label} channel`}
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={level}
        aria-valuetext={
          level < SILENT_LEVEL
            ? 'silent'
            : `${Math.round(20 * Math.log10(level))} dB`
        }
        className="mic-check__bar"
      >
        <div style={{ width: `${shown * 100}%` }} />
      </div>
    </div>
  )
}

/**
 * The Mic check (PLAN Phase 9): tests the room, not the players. Do the two
 * mics reach Chrome on separate channels, and does each pick up little enough
 * of the other player's voice to tell who spoke first?
 */
export function MicCheck({ audio = browserAudio }: { audio?: StereoAudio }) {
  const [input, setInput] = useState<StereoInput | null>(null)
  const [inputs, setInputs] = useState<AudioInputOption[]>([])
  const [deviceId, setDeviceId] = useState<string | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [levels, setLevels] = useState<Frame>([0, 0])
  const [recording, setRecording] = useState<number | null>(null)
  const [results, setResults] = useState<(StepResult | undefined)[]>([])
  // Frames of the step being recorded; null between steps.
  const frames = useRef<Frame[] | null>(null)
  const stepTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [opening, setOpening] = useState(false)
  const [twoMics, setTwoMics] = useState(() => readTwoMics(localStorage))
  // Each open counts up; a mic that opens after a newer open, or after the
  // page closed, is let go at once rather than left on.
  const opens = useRef(0)
  useEffect(
    () => () => {
      opens.current++
    },
    [],
  )

  // Read the levels while the mic is open, keeping them during a step.
  useEffect(() => {
    if (!input) return
    const timer = setInterval(() => {
      const frame = input.read()
      frames.current?.push(frame)
      setLevels(frame)
    }, FRAME_MS)
    return () => {
      clearInterval(timer)
      clearTimeout(stepTimer.current)
      frames.current = null
      input.stop()
    }
  }, [input])

  const openInput = async (id: string | undefined) => {
    const open = ++opens.current
    const current = () => open === opens.current
    setInput(null)
    setError(null)
    setResults([])
    setRecording(null)
    setOpening(true)
    try {
      const opened = await audio.open(id)
      if (!current()) return opened.stop()
      setInput(opened)
      const found = await audio.list()
      if (current()) setInputs(found)
    } catch (e) {
      if (current()) setError(MicCheckMessage.cantOpen(e))
    } finally {
      if (current()) setOpening(false)
    }
  }

  const stopCheck = () => {
    opens.current++
    setOpening(false)
    setInput(null)
  }

  const record = (mic: number) => {
    if (!input) return
    frames.current = []
    setRecording(mic)
    stepTimer.current = setTimeout(() => {
      const heard = measureStep(frames.current ?? [])
      frames.current = null
      setRecording(null)
      // Mic 2 can only be recorded once mic 1's result is in, so it's here.
      const next = MICS.map((m) => (m === mic ? heard : results[m - 1]))
      setResults(next)
      const [one, two] = next
      if (one && two) decide(judgeCheck(input.channels, [one, two]))
    }, STEP_SECONDS * 1000)
  }

  /** A passing check turns the two-mic face-off on; a failing one, off. */
  const decide = ({ verdict, swapped }: CheckResult) => {
    if (verdict === CheckVerdict.GOOD) {
      saveTwoMics(localStorage, { deviceId: deviceId ?? null, swapped })
    } else {
      clearTwoMics(localStorage)
    }
    setTwoMics(readTwoMics(localStorage))
  }

  const [first, second] = results
  const check =
    input && first && second
      ? judgeCheck(input.channels, [first, second])
      : null

  const twoMicsState = (
    <TwoMicsState
      on={twoMics !== null}
      failed={check !== null && check.verdict !== CheckVerdict.GOOD}
      onTurnOff={() => {
        clearTwoMics(localStorage)
        setTwoMics(null)
      }}
    />
  )

  if (!input) {
    return (
      <div className="mic-check">
        {twoMicsState}
        <button
          type="button"
          className="button button--primary"
          disabled={opening}
          onClick={() => void openInput(deviceId)}
        >
          {opening ? 'Opening the mic…' : 'Start the mic check'}
        </button>
        {error && (
          <p className="host__error" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="mic-check">
      {twoMicsState}
      {inputs.length > 1 && (
        <label>
          Input
          <select
            value={deviceId ?? inputs[0].deviceId}
            onChange={(e) => {
              setDeviceId(e.target.value)
              void openInput(e.target.value)
            }}
          >
            {inputs.map((option) => (
              <option key={option.deviceId} value={option.deviceId}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="host__note">
        {MicCheckMessage.listeningTo(input.label, input.channels)}
      </p>
      <Meter label="Left" level={levels[0]} />
      <Meter label="Right" level={levels[1]} />
      <div className="actions">
        {MICS.map((mic) => (
          <button
            key={mic}
            type="button"
            className="button"
            disabled={recording !== null || (mic === 2 && !first)}
            onClick={() => record(mic)}
          >
            Record mic {mic}
          </button>
        ))}
        <button type="button" className="button" onClick={stopCheck}>
          Stop the mic check
        </button>
      </div>
      {recording !== null && (
        <p className="host__status">
          Talk into mic {recording} for the whole {STEP_SECONDS} seconds: count
          to ten, slowly. Leave the other mic on, where its player will stand.
        </p>
      )}
      {results.some(Boolean) && (
        <ul className="mic-check__steps">
          {MICS.map((mic) => {
            const step = results[mic - 1]
            return (
              step && (
                <li key={mic}>
                  {step.channel === null
                    ? MicCheckMessage.notHeard(mic)
                    : MicCheckMessage.heard(mic, step.channel)}
                </li>
              )
            )
          })}
        </ul>
      )}
      {check?.verdict === CheckVerdict.GOOD && (
        <p className="host__status" role="status">
          {MicCheckMessage.good(check.separationDb)}
          {check.swapped && ` ${MicCheckMessage.SWAPPED}`}
        </p>
      )}
      {check && check.verdict !== CheckVerdict.GOOD && (
        <p className="host__error" role="alert">
          {verdictMessage(check.verdict, check.separationDb, check.mic)}
        </p>
      )}
    </div>
  )
}

/** Whether the face-off listens on both mics, and the way to turn it off. */
function TwoMicsState({
  on,
  failed,
  onTurnOff,
}: {
  on: boolean
  failed: boolean
  onTurnOff: () => void
}) {
  if (!on) {
    return failed ? (
      <p className="host__note">{MicCheckMessage.OFF_AFTER_FAIL}</p>
    ) : null
  }
  return (
    <p className="host__note mic-check__on">
      {MicCheckMessage.ON}{' '}
      <button type="button" className="button" onClick={onTurnOff}>
        Turn off the two-mic face-off
      </button>
    </p>
  )
}

function verdictMessage(
  verdict: CheckVerdict,
  separation: number,
  mic: number | null,
): string {
  switch (verdict) {
    case CheckVerdict.ONE_CHANNEL:
      return MicCheckMessage.ONE_CHANNEL
    case CheckVerdict.NOT_HEARD:
      return MicCheckMessage.notHeard(mic ?? 1)
    case CheckVerdict.OTHER_OFF:
      return MicCheckMessage.otherOff(mic ?? 1)
    case CheckVerdict.SAME_SOUND:
      return MicCheckMessage.SAME_SOUND
    case CheckVerdict.TOO_CLOSE:
      return MicCheckMessage.tooClose(separation)
    default:
      return MicCheckMessage.good(separation)
  }
}
