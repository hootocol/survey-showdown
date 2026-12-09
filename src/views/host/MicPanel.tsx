import { useEffect, useRef, useState } from 'react'
import type { Heard, Judge } from '../../ai/heard'
import { HeardKind } from '../../ai/heard'
import { routeHref, Route } from '../../app/useHashRoute'
import type { GameEvent } from '../../engine/types'
import { usePersistentChoice } from '../../settings/usePersistentChoice'
import { SpeechMessage, useSpeech } from '../../speech/useSpeech'
import { STORAGE_KEYS } from '../../storage'
import type { SurveyAnswer, SurveyQuestion } from '../../surveys/types'
import { isTypingIn } from './keys'
import { AutoAccept, isAutoAccept, MicLog, MicMessage } from './mic'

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
  /**
   * The bonus round: the mic runs itself while the clock does (D31). Given only
   * when it can: with a judge, in a browser that listens.
   */
  hands?: HandsFree
  /**
   * Listen by itself once for each new value given: the face-off question
   * going up (D35). After that the host clicks Listen for each player.
   */
  listenAt?: unknown
}

const MicButton = { LISTEN: 'Listen', RESTART: 'Restart mic' } as const

/** The mic log keeps this many lines, the newest. */
const LOG_LINES = 40
interface LogLine {
  id: number
  at: number
  text: string
}

/** The key that presses Listen (or Stop listening) for the host. */
const LISTEN_KEY = ' '
const LISTEN_KEY_NAME = 'Space'

/** A mic that ends this soon after starting, with nothing heard… */
const QUICK_END_MS = 1000
/** …this many times in a row isn't working: stop rather than spin. */
const QUICK_ENDS_LIMIT = 3

/**
 * Listening with no one clicking: the mic listens while the clock runs, each
 * call is recorded as it comes, and the next question is listened for at once.
 */
export interface HandsFree {
  /** The clock is running, with time left. */
  running: boolean
  /** No time left: the words being said are judged, then `onTimeUp`. */
  timeUp: boolean
  /**
   * Called once time runs out on a clock this panel saw running, when no answer
   * is still being heard or judged. Not for a turn shown with its time already
   * gone (brought back by an undo): the host ends that one.
   */
  onTimeUp: () => void
}

/** Words heard, with the recognizer's other guesses at them. */
interface Said {
  said: string
  alternatives: string[]
  /** Where the game was when they were finished. */
  at: unknown
}

type Outcome =
  /** `at`: the moment it was made for; once the game moves on, it's withdrawn. */
  | { kind: 'call'; suggestion: Suggestion; at: unknown }
  | { kind: 'note'; text: string }
  | { kind: 'error'; text: string }

/**
 * Listen → what the player said goes to Claude → Claude's call, which the host
 * accepts (or turns down), or which is accepted by itself when the host chooses.
 * Hands-free (the bonus round), it all happens by itself.
 */
export function MicPanel(props: MicPanelProps) {
  const { judge, question, bonus, moment } = props
  // What the mic and Claude did, newest last: to see where the mic stopped.
  const [log, setLog] = useState<LogLine[]>([])
  const logId = useRef(0)
  const addLog = (text: string) => {
    const id = ++logId.current
    setLog((lines) =>
      [...lines, { id, at: Date.now(), text }].slice(-LOG_LINES),
    )
  }
  const speech = useSpeech(addLog)
  const { stop, cancel } = speech
  const hands = props.hands ?? null
  const [auto, setAuto] = usePersistentChoice<AutoAccept>(
    localStorage,
    STORAGE_KEYS.AUTO_ACCEPT,
    isAutoAccept,
    AutoAccept.OFF,
  )
  const [judging, setJudging] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  // The latest props, switch and listen, for a call (or key) that arrives later.
  const listening = speech.listening
  const latest = useRef({ props, auto, listen, toggle, listening, judgeNext })
  useEffect(() => {
    latest.current = { props, auto, listen, toggle, listening, judgeNext }
  })
  // Each listen gets a number: only the newest one's call is used.
  const request = useRef(0)
  useEffect(() => () => void request.current++, [])
  // Hands-free, bumped to listen again: after silence, or words heard.
  const [again, setAgain] = useState(0)
  // Hands-free, the mic stays on while Claude judges: what's said meanwhile
  // waits here, to be judged in order against the question then up.
  const waiting = useRef<Said[]>([])
  const judgingNow = useRef(false)
  // Bumped to drop the calls in flight: the host moved the game on.
  const round = useRef(0)
  useEffect(() => () => void round.current++, [])
  // The mic itself moved the game on (it recorded an answer): it's already
  // listening for the next one, so it isn't restarted (which would cut that
  // answer off).
  const movedByMic = useRef(false)
  const seenMoment = useRef(moment)
  // Claude failed: the mic stays off until the game moves on or the host
  // starts it, even if it was already due to listen again.
  const halted = useRef(false)
  // Bumped when a call is done: the next waiting is judged once the game has
  // caught up with that call (an answer recorded moves to the next question).
  // This effect must come after the one that updates `latest`, so it reads
  // the new question.
  const [judged, setJudged] = useState(0)
  useEffect(() => latest.current.judgeNext(), [judged])
  // Back-to-back silences that came too soon to be anyone thinking.
  const quickEnds = useRef(0)
  const running = hands?.running ?? false
  const timeUp = hands?.timeUp ?? false
  // Whether this panel saw the clock running: only then does it end the turn.
  // (Set as it renders, the way React adjusts state to new props.)
  const [armed, setArmed] = useState(false)
  if (running && !armed) setArmed(true)

  // Hands-free: listen while the clock runs, and again after each thing heard
  // or silence. When the host moves the game on, it starts afresh: what was
  // said is for the last question. An error stops it until the game moves on,
  // so a failing mic or key doesn't spin.
  useEffect(() => {
    const moved = seenMoment.current !== moment
    seenMoment.current = moment
    const byMic = moved && movedByMic.current
    // Clicking (the main rounds), a move is handled where each call lands.
    if (moved && latest.current.props.hands) {
      halted.current = false
      movedByMic.current = false
      if (!byMic) {
        // The host moved on: nothing heard or being judged counts any more,
        // not even words Chrome is slow to hand over (at the buzzer, say).
        waiting.current = []
        judgingNow.current = false
        round.current++
        request.current++
        setJudging(false)
        cancel()
      }
    }
    if (!running || halted.current) return
    if (byMic && latest.current.listening) return
    latest.current.listen()
  }, [running, moment, again, cancel])
  // A new face-off question: listen for whoever answers first (D35).
  const { listenAt } = props
  const canListen = judge !== null && speech.supported
  useEffect(() => {
    if (listenAt !== undefined && listenAt !== null && canListen) {
      latest.current.listen()
    }
  }, [listenAt, canListen])
  // At the buzzer, the words being said are handed over to be judged…
  useEffect(() => {
    if (timeUp) stop()
  }, [timeUp, stop])
  // …and once nothing is being heard or judged, the turn is over.
  const idle = !speech.listening && !judging
  useEffect(() => {
    if (timeUp && idle && armed) latest.current.props.hands?.onTimeUp()
  }, [timeUp, idle, armed])

  // Hands-free, Listen (with the space bar) appears only once an error has
  // stopped the mic (silence just means listening again); until then, the mic
  // button. Restarting it while Claude judges is safe: the words already heard
  // wait their turn. It's hidden at the buzzer of a turn the clock ran (the
  // turn is ending itself).
  const stopped =
    idle &&
    (outcome?.kind === 'error' ||
      (speech.error !== null && speech.error !== SpeechMessage.NOTHING_HEARD))
  const showButtons = !hands || stopped
  const canRestart = running || !armed
  // Space presses whichever of Listen / Stop listening is showing. It also
  // keeps space from pressing again the button last clicked (a second strike).
  const keyWorks = judge !== null && speech.supported && showButtons
  useEffect(() => {
    if (!keyWorks) return
    const ours = (event: KeyboardEvent) =>
      event.key === LISTEN_KEY &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !isTypingIn(event.target)
    const onKeyDown = (event: KeyboardEvent) => {
      if (!ours(event)) return
      event.preventDefault()
      // Held down, it would start and stop the mic over and over.
      if (!event.repeat) latest.current.toggle()
    }
    // A focused button is pressed when space comes up: not this time.
    const onKeyUp = (event: KeyboardEvent) => {
      if (ours(event)) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [keyWorks])

  /** A note for the host, logged too. */
  const tell = (kind: 'note' | 'error', text: string) => {
    addLog(text)
    setOutcome({ kind, text })
  }

  /** Acts on Claude's call on `question`, made for the moment `at`. */
  const decide = (heard: Heard, at: unknown, question: SurveyQuestion) => {
    const now = latest.current
    if (now.props.moment !== at) {
      tell('note', MicMessage.MOVED_ON)
      return
    }
    if (heard.kind === HeardKind.NOTHING) {
      addLog(MicLog.NOTHING)
      // Hands-free, the mic is already listening: nothing for the host to do.
      if (!hands) setOutcome({ kind: 'note', text: MicMessage.NOTHING })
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
    addLog(MicLog.claude(suggestion.text))
    const { event } = suggestion
    const accept = hands !== null || now.auto === AutoAccept.ON
    if (accept && event) {
      if (hands) movedByMic.current = true
      if (now.props.dispatch(event)) {
        addLog(MicLog.RECORDED)
        setOutcome({ kind: 'note', text: `Accepted: ${suggestion.text}` })
        return
      }
      movedByMic.current = false
      addLog(MicLog.REFUSED)
    }
    setOutcome({ kind: 'call', suggestion, at })
  }

  function listen() {
    if (!judge) return
    const ticket = ++request.current
    // Clicking, the call is for this moment and this question: if the game
    // moves on while the player is still talking, it isn't judged at all.
    // (Hands-free, words wait in line: see judgeNext.)
    const at = moment
    // Hands-free, the last call stays up (an answer recorded, or one the game
    // refused, for the host), and an answer may still be being judged.
    setOutcome((o) => (hands && o?.kind !== 'error' ? o : null))
    if (!hands) setJudging(false)
    const startedAt = Date.now()
    const listenAgain = () => {
      if (hands && ticket === request.current) setAgain((n) => n + 1)
    }
    const onSilence = () => {
      if (!hands || ticket !== request.current) return
      const quick = Date.now() - startedAt < QUICK_END_MS
      quickEnds.current = quick ? quickEnds.current + 1 : 0
      if (quickEnds.current >= QUICK_ENDS_LIMIT) {
        tell('error', MicMessage.FAILED)
        return
      }
      listenAgain()
    }
    speech.listen((said, alternatives) => {
      if (ticket !== request.current) return
      quickEnds.current = 0
      if (hands) {
        // Back on at once, so the next answer isn't missed while Claude judges.
        waiting.current.push({
          said,
          alternatives,
          at: latest.current.props.moment,
        })
        listenAgain()
        judgeNext()
        return
      }
      if (latest.current.props.moment !== at) {
        tell('note', MicMessage.MOVED_ON)
        return
      }
      setJudging(true)
      const current = () => ticket === request.current
      judge({ question, said, alternatives, bonus }).then(
        (heard) => {
          if (!current()) return addLog(MicLog.LATE)
          setJudging(false)
          try {
            decide(heard, at, question)
          } catch {
            tell('error', MicMessage.FAILED)
          }
        },
        (e: unknown) => {
          if (!current()) return addLog(MicLog.LATE)
          setJudging(false)
          // The judge's errors are written for the host (AiError, LOAD_FAILED).
          tell('error', e instanceof Error ? e.message : MicMessage.FAILED)
        },
      )
    }, onSilence)
  }

  /**
   * Hands-free: judges the oldest thing said, against the question up now,
   * then the next. One at a time, so each is judged on the question it was
   * said for: the one before may move the game on. Runs from calls made at
   * earlier renders, so it reads only `latest`.
   */
  function judgeNext() {
    if (judgingNow.current) return
    const { judge, question, moment: at, bonus } = latest.current.props
    // Said before the last answer was recorded, it was about that question
    // (a repeat, or "no, coffee"): the next one hadn't been read out yet.
    while (waiting.current.length > 0 && waiting.current[0].at !== at) {
      waiting.current.shift()
      addLog(MicLog.SAID_BEFORE)
    }
    const next = waiting.current.shift()
    if (!next || !judge) {
      setJudging(false)
      return
    }
    judgingNow.current = true
    setJudging(true)
    const ours = round.current
    // Still "judging" while words wait their turn: the buzzer mustn't end the
    // turn on them.
    const finish = () => {
      judgingNow.current = false
      if (waiting.current.length === 0) setJudging(false)
    }
    const { said, alternatives } = next
    judge({ question, bonus, said, alternatives }).then(
      (heard) => {
        if (ours !== round.current) return addLog(MicLog.LATE)
        finish()
        try {
          decide(heard, at, question)
        } catch {
          return fail(MicMessage.FAILED)
        }
        setJudged((n) => n + 1)
      },
      (e: unknown) => {
        if (ours !== round.current) return addLog(MicLog.LATE)
        finish()
        // The judge's errors are written for the host (AiError, LOAD_FAILED).
        fail(e instanceof Error ? e.message : MicMessage.FAILED)
      },
    )
  }

  /** Hands-free, Claude failing stops the mic until the game moves on. */
  function fail(text: string) {
    halted.current = true
    waiting.current = []
    setJudging(false)
    round.current++
    request.current++
    cancel()
    tell('error', text)
  }

  /** The host's own Listen: hands-free, it starts the mic afresh. */
  function listenNow() {
    addLog(MicLog.HOST_START)
    quickEnds.current = 0
    halted.current = false
    listen()
  }

  /** The host's own Stop listening: what was heard so far is judged. */
  function stopNow() {
    addLog(MicLog.HOST_STOP)
    stop()
  }

  /** What the space bar does: Listen, or Stop listening. */
  function toggle() {
    if (speech.listening) stopNow()
    else listenNow()
  }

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

  const call =
    outcome?.kind === 'call' && outcome.at === moment ? outcome : null
  const micButton = speech.listening ? MicButton.RESTART : MicButton.LISTEN

  return (
    <div className="mic">
      <div className="actions">
        {!showButtons ? null : speech.listening ? (
          <button
            type="button"
            className="button"
            onClick={stopNow}
            aria-keyshortcuts={LISTEN_KEY_NAME}
          >
            Stop listening <ListenKey />
          </button>
        ) : (
          <button
            type="button"
            // With Claude's call up, accepting it is the next step.
            className={`button ${call ? '' : 'button--primary'}`}
            onClick={listenNow}
            aria-keyshortcuts={LISTEN_KEY_NAME}
          >
            {MicButton.LISTEN} <ListenKey />
          </button>
        )}
        {/* Hands-free: for a mic that seems stuck, or is off (a turn brought
            back by an undo, with no time left). No space bar: a stray tap
            mustn't cut off an answer. */}
        {!showButtons && canRestart && (
          <button type="button" className="button" onClick={listenNow}>
            {micButton}
          </button>
        )}
        {/* Hands-free, every call is recorded as it comes. */}
        {!hands && (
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
        )}
      </div>
      <div className="mic__result" role="status">
        {/* Hands-free there's no Stop listening to show it: the mic is on. */}
        {hands && speech.listening && !speech.heard && (
          <p>{MicMessage.LISTENING}</p>
        )}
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
      {log.length > 0 && (
        <details className="mic__log">
          <summary>{MicLog.TITLE}</summary>
          <ol aria-label={MicLog.TITLE}>
            {/* Newest first: what just happened, without scrolling. */}
            {log.toReversed().map((line) => (
              <li key={line.id}>{`${clockTime(line.at)} ${line.text}`}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}

/** A log time on the host's clock, to the millisecond: 21:04:09.250. */
const clockTime = (at: number) => {
  const time = new Date(at)
  const ms = String(time.getMilliseconds()).padStart(3, '0')
  return `${time.toTimeString().slice(0, 8)}.${ms}`
}

/** The key's name on the button; its accessible name stays the button's own. */
function ListenKey() {
  return (
    <kbd className="mic__key" aria-hidden="true">
      {LISTEN_KEY_NAME}
    </kbd>
  )
}
