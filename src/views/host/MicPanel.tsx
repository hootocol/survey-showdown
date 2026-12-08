import { useEffect, useRef, useState } from 'react'
import type { Heard, Judge } from '../../ai/heard'
import { HeardKind } from '../../ai/heard'
import { routeHref, Route } from '../../app/useHashRoute'
import type { GameEvent } from '../../engine/types'
import { usePersistentChoice } from '../../settings/usePersistentChoice'
import { useSpeech } from '../../speech/useSpeech'
import { STORAGE_KEYS } from '../../storage'
import type { SurveyAnswer, SurveyQuestion } from '../../surveys/types'
import { AutoAccept, isAutoAccept, MicMessage } from './mic'

/** Claude's call, in words for the host, and the event that accepts it (if any). */
export interface Suggestion {
  text: string
  event: GameEvent | null
}

/** Something was heard: a survey answer, an answer not on the survey, or a pass. */
export type HeardAnswer =
  | { kind: typeof HeardKind.ANSWER; answer: SurveyAnswer; summary: string }
  | { kind: typeof HeardKind.NONE; summary: string }
  | { kind: typeof HeardKind.PASS }

interface MicPanelProps {
  /** Null without an API key: the mic needs Claude to judge (D29). */
  judge: Judge | null
  question: SurveyQuestion
  bonus: boolean
  /** Changes whenever the game moves on: a call made for an earlier moment is dropped. */
  moment: unknown
  suggest: (heard: HeardAnswer) => Suggestion
  /** Applies an event; false if the game refused it. */
  dispatch: (event: GameEvent) => boolean
}

type Outcome =
  /** `at`: the moment it was made for; once the game moves on, it's withdrawn. */
  | { kind: 'call'; suggestion: Suggestion; at: unknown }
  | { kind: 'note'; text: string }
  | { kind: 'error'; text: string }

/**
 * Listen → what the player said goes to Claude → Claude's call, which the host
 * accepts (or turns down), or which is accepted by itself when the host chooses.
 */
export function MicPanel(props: MicPanelProps) {
  const { judge, question, bonus, moment } = props
  const speech = useSpeech()
  const [auto, setAuto] = usePersistentChoice<AutoAccept>(
    localStorage,
    STORAGE_KEYS.AUTO_ACCEPT,
    isAutoAccept,
    AutoAccept.OFF,
  )
  const [judging, setJudging] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  // The latest props and switch, for a call that arrives later.
  const latest = useRef({ props, auto })
  useEffect(() => {
    latest.current = { props, auto }
  })
  // Each listen gets a number: only the newest one's call is used.
  const request = useRef(0)
  useEffect(() => () => void request.current++, [])

  if (!speech.supported) {
    return (
      <p className="host__note">
        The mic needs Chrome or Edge. Click the answers instead.
      </p>
    )
  }
  if (!judge) {
    return (
      <p className="host__note">
        Listening needs Claude: add your API key in{' '}
        <a href={routeHref(Route.SETTINGS)}>Settings</a>.
      </p>
    )
  }

  const decide = (heard: Heard, at: unknown) => {
    const now = latest.current
    if (now.props.moment !== at) {
      setOutcome({ kind: 'note', text: MicMessage.MOVED_ON })
      return
    }
    if (heard.kind === HeardKind.NOTHING) {
      setOutcome({ kind: 'note', text: MicMessage.NOTHING })
      return
    }
    let found: HeardAnswer
    if (heard.kind === HeardKind.ANSWER) {
      // The question listened for: the moment hasn't changed, so it's current.
      const answer = question.answers.find((a) => a.id === heard.answerId)
      if (!answer) throw new Error('Not an answer to this question')
      found = { kind: HeardKind.ANSWER, answer, summary: heard.summary }
    } else {
      found = heard
    }
    const suggestion = now.props.suggest(found)
    const { event } = suggestion
    if (now.auto === AutoAccept.ON && event && now.props.dispatch(event)) {
      setOutcome({ kind: 'note', text: `Accepted: ${suggestion.text}` })
      return
    }
    setOutcome({ kind: 'call', suggestion, at })
  }

  const listen = () => {
    const ticket = ++request.current
    // The call is for this moment and this question: if the game moves on
    // while the player is still talking, it isn't judged at all.
    const at = moment
    setOutcome(null)
    setJudging(false)
    speech.listen((said, alternatives) => {
      if (ticket !== request.current) return
      if (latest.current.props.moment !== at) {
        setOutcome({ kind: 'note', text: MicMessage.MOVED_ON })
        return
      }
      setJudging(true)
      const current = () => ticket === request.current
      judge({ question, said, alternatives, bonus }).then(
        (heard) => {
          if (!current()) return
          setJudging(false)
          try {
            decide(heard, at)
          } catch {
            setOutcome({ kind: 'error', text: MicMessage.FAILED })
          }
        },
        (e: unknown) => {
          if (!current()) return
          setJudging(false)
          // The judge's errors are written for the host (AiError, LOAD_FAILED).
          setOutcome({
            kind: 'error',
            text: e instanceof Error ? e.message : MicMessage.FAILED,
          })
        },
      )
    })
  }

  const call =
    outcome?.kind === 'call' && outcome.at === moment ? outcome : null

  return (
    <div className="mic">
      <div className="actions">
        {speech.listening ? (
          <button type="button" className="button" onClick={speech.stop}>
            Stop listening
          </button>
        ) : (
          <button
            type="button"
            className="button button--primary"
            onClick={listen}
          >
            Listen
          </button>
        )}
        <label className="mic__auto">
          <input
            type="checkbox"
            checked={auto === AutoAccept.ON}
            onChange={(e) =>
              setAuto(e.target.checked ? AutoAccept.ON : AutoAccept.OFF)
            }
          />
          Accept Claude's call automatically
        </label>
      </div>
      <div className="mic__result" role="status">
        {speech.heard && <p className="mic__heard">Heard: “{speech.heard}”</p>}
        {judging && <p>{MicMessage.JUDGING}</p>}
        {outcome?.kind === 'note' && <p>{outcome.text}</p>}
        {call && <p>Claude's call: {call.suggestion.text}</p>}
      </div>
      {call && (
        <div className="actions">
          {call.suggestion.event && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => {
                const { text, event } = call.suggestion
                if (event && props.dispatch(event)) {
                  setOutcome({ kind: 'note', text: `Accepted: ${text}` })
                }
              }}
            >
              Accept
            </button>
          )}
          <button
            type="button"
            className="button"
            onClick={() => setOutcome(null)}
          >
            Not it
          </button>
        </div>
      )}
      {(speech.error || outcome?.kind === 'error') && (
        <p className="host__error" role="alert">
          {outcome?.kind === 'error' ? outcome.text : speech.error}
        </p>
      )}
    </div>
  )
}
