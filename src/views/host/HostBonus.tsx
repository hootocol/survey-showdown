import type { Judge } from '../../ai/heard'
import { HeardKind } from '../../ai/heard'
import { CLOCK_WARNING_SECONDS, useCountdown } from '../../clock/countdown'
import {
  bonusClockEndsAt,
  bonusTotal,
  firstPlayersAnswerId,
  nextReveal,
} from '../../engine/bonus'
import type {
  BonusEntry,
  BonusState,
  GameEvent,
  GameState,
} from '../../engine/types'
import {
  BONUS_QUESTIONS,
  BonusEntryStatus,
  BonusPhase,
  GameEventType,
} from '../../engine/types'
import { speechSupported } from '../../speech/useSpeech'
import { bonusIntro } from './bonusIntro'
import type { HeardAnswer, Suggestion } from './MicPanel'
import { MicPanel } from './MicPanel'

interface HostBonusProps {
  state: GameState
  dispatch: (event: GameEvent) => boolean
  /** Claude, to judge what the mic hears; null without an API key. */
  judge?: Judge | null
}

const NOT_ON_SURVEY = 'Not on the survey'
/** The name of the host's script before each turn (D33). */
const READ_ALOUD = 'Read this to the player'

/** One sentence telling the host what to do now. */
function describeBonus(
  state: GameState,
  bonus: BonusState,
  secondsLeft: number | null,
  /** The mic runs the turn by itself (D31). */
  handsFree: boolean,
): string {
  const player = bonus.player + 1
  const total = bonusTotal(bonus)
  const { bonusTarget } = state.config
  const start = handsFree
    ? 'Start the clock: each question shows on the board, and the mic records each answer.'
    : 'Start the clock as you read the first question.'
  switch (bonus.phase) {
    case BonusPhase.READY:
      return bonus.player === 0
        ? `${state.config.teamNames[bonus.team]}: pick two players and send player 2 out of earshot. ${start}`
        : `Bring player 2 back: player 1's answers are hidden on the board. ${start}`
    case BonusPhase.ANSWERING:
      if (handsFree) {
        return secondsLeft === 0
          ? "Time's up! The turn ends once the last answer is in, or click End turn."
          : `Player ${player} is answering question ${bonus.current + 1}. Click an answer yourself if the mic misses one.`
      }
      return secondsLeft === 0
        ? "Time's up! Record an answer given before the buzzer, then end the turn."
        : `Read question ${bonus.current + 1} and click what player ${player} says.`
    case BonusPhase.REVEALING:
      return `Turn over player ${player}'s points one answer at a time.`
    case BonusPhase.SHOWING:
      return `Player ${player} scored ${total}. Hide their answers before player 2 comes back.`
    case BonusPhase.COMPLETE:
      return total >= bonusTarget
        ? `${total} points: ${state.config.teamNames[bonus.team]} win the bonus round!`
        : `${total} points: ${bonusTarget - total} short of ${bonusTarget}.`
  }
}

/** The host's controls for the bonus round: clock, answers, then the reveal. */
export function HostBonus({ state, dispatch, judge = null }: HostBonusProps) {
  const bonus = state.bonus!
  const seconds = state.config.bonusSeconds[bonus.player]
  const secondsLeft = useCountdown(bonusClockEndsAt(bonus, state.config))
  const next = nextReveal(bonus)
  // With Claude and a browser that listens, the mic runs each turn (D31).
  const handsFree = judge !== null && speechSupported()

  return (
    <section className="host-game host-bonus">
      <div className="round-info">
        <span>Bonus round: {state.config.teamNames[bonus.team]}</span>
        <span>Player {bonus.player + 1}</span>
        <span>
          Total {bonusTotal(bonus)} of {state.config.bonusTarget}
        </span>
        {secondsLeft !== null && (
          <span
            className={`host-bonus__clock ${secondsLeft <= CLOCK_WARNING_SECONDS ? 'host-bonus__clock--urgent' : ''}`}
            role="timer"
            aria-label="Seconds left"
          >
            {secondsLeft}
          </span>
        )}
      </div>

      <p className="host__status" role="status">
        {describeBonus(state, bonus, secondsLeft, handsFree)}
      </p>

      {bonus.phase === BonusPhase.READY && (
        <>
          <blockquote
            className="host-bonus__script"
            role="note"
            aria-label={READ_ALOUD}
          >
            {bonusIntro({
              player: bonus.player,
              seconds,
              target: state.config.bonusTarget,
              // Before player 2's clock, only player 1 has points.
              firstPlayerPoints: bonusTotal(bonus),
            })}
          </blockquote>
          <div className="actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() =>
                dispatch({
                  type: GameEventType.BONUS_START_CLOCK,
                  at: Date.now(),
                })
              }
            >
              Start the clock ({seconds} seconds)
            </button>
          </div>
        </>
      )}

      {bonus.phase === BonusPhase.ANSWERING && (
        <AnswerControls
          state={state}
          bonus={bonus}
          dispatch={dispatch}
          judge={judge}
          secondsLeft={secondsLeft}
          handsFree={handsFree}
        />
      )}

      {next !== null && (
        <div className="actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => dispatch({ type: GameEventType.BONUS_REVEAL })}
          >
            Reveal answer {next + 1}'s points
          </button>
        </div>
      )}

      {bonus.phase === BonusPhase.SHOWING && (
        <div className="actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => dispatch({ type: GameEventType.BONUS_NEXT_PLAYER })}
          >
            Hide player {bonus.player + 1}'s answers
          </button>
        </div>
      )}

      <AnswerTable bonus={bonus} />
    </section>
  )
}

/** Claude's call on a heard answer, as what gets recorded (the summary goes on the board: D24). */
function suggestBonus(
  heard: HeardAnswer,
  /** Player 1's answer to this question, for player 2's turn. */
  firstPlayersAnswer: string | null,
): Suggestion {
  switch (heard.kind) {
    case HeardKind.PASS:
      return { text: 'a pass.', event: { type: GameEventType.BONUS_PASS } }
    case HeardKind.NONE:
      return {
        text: `“${heard.summary}”, not on the survey.`,
        event: {
          type: GameEventType.BONUS_ANSWER,
          answerId: null,
          text: heard.summary,
        },
      }
    case HeardKind.ANSWER: {
      const { answer } = heard
      const repeat =
        answer.id === firstPlayersAnswer
          ? ': the same as player 1, so they try again'
          : ''
      return {
        text: `“${heard.summary}”, counted as ${answer.text}${repeat}.`,
        event: {
          type: GameEventType.BONUS_ANSWER,
          answerId: answer.id,
          text: heard.summary,
        },
      }
    }
  }
}

function AnswerControls({
  state,
  bonus,
  dispatch,
  judge,
  secondsLeft,
  handsFree,
}: {
  state: GameState
  bonus: BonusState
  dispatch: HostBonusProps['dispatch']
  judge: Judge | null
  /** Null until the clock is first read. */
  secondsLeft: number | null
  handsFree: boolean
}) {
  const question = bonus.questions[bonus.current]
  const firstPlayersAnswer = firstPlayersAnswerId(bonus)
  // The host picks what was said; the board shows the survey's words (D24).
  const record = (answerId: string | null) =>
    dispatch({ type: GameEventType.BONUS_ANSWER, answerId })

  return (
    <>
      <h2 className="host__question">
        Question {bonus.current + 1} of {BONUS_QUESTIONS}: {question.text}
      </h2>
      <MicPanel
        judge={judge}
        question={question}
        bonus
        moment={state}
        suggest={(heard) => suggestBonus(heard, firstPlayersAnswer)}
        dispatch={dispatch}
        hands={
          handsFree
            ? {
                running: secondsLeft !== null && secondsLeft > 0,
                timeUp: secondsLeft === 0,
                onTimeUp: () =>
                  dispatch({ type: GameEventType.BONUS_END_TURN }),
              }
            : undefined
        }
      />
      {bonus.tryAgain && (
        <p className="host__error" role="alert">
          Same as player 1: ask them to try again.
        </p>
      )}
      {/* Above the answers, so they're in reach however long the list is. */}
      <div className="actions host-bonus__answer-bar">
        <button
          type="button"
          className="button button--primary"
          onClick={() => record(null)}
        >
          {NOT_ON_SURVEY}
        </button>
        <button
          type="button"
          className="button"
          onClick={() => dispatch({ type: GameEventType.BONUS_PASS })}
        >
          Pass
        </button>
        <button
          type="button"
          className="button button--danger"
          onClick={() => dispatch({ type: GameEventType.BONUS_END_TURN })}
        >
          End turn
        </button>
      </div>
      <ol className="answers">
        {question.answers.map((answer) => {
          const repeat = answer.id === firstPlayersAnswer
          return (
            <li key={answer.id}>
              <button
                type="button"
                className={`answer ${repeat ? 'answer--repeat' : ''}`}
                aria-label={`${answer.text}, ${answer.points} points${repeat ? ' — player 1 said this' : ''}`}
                onClick={() => record(answer.id)}
              >
                <span className="answer__text">{answer.text}</span>
                {repeat && <span className="answer__note">Player 1</span>}
                <span className="answer__points">{answer.points}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function AnswerTable({ bonus }: { bonus: BonusState }) {
  const answering = bonus.phase === BonusPhase.ANSWERING
  return (
    <table className="bonus-table">
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">Question</th>
          <th scope="col">Player 1</th>
          <th scope="col">Player 2</th>
        </tr>
      </thead>
      <tbody>
        {bonus.questions.map((question, i) => (
          <tr
            key={question.id}
            aria-label={`Question ${i + 1}`}
            aria-current={answering && i === bonus.current ? 'step' : undefined}
          >
            <td>{i + 1}</td>
            <td>{question.text}</td>
            {bonus.entries.map((entries, player) => (
              <td key={player}>
                <EntryText entry={entries[i]} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function EntryText({ entry }: { entry: BonusEntry }) {
  if (entry.status === BonusEntryStatus.PASSED) return <>Passed</>
  if (entry.status === BonusEntryStatus.EMPTY) return <>—</>
  return (
    <span className={entry.pointsRevealed ? 'bonus-table__revealed' : ''}>
      {entry.text || NOT_ON_SURVEY}{' '}
      <span className="bonus-table__points">{entry.points}</span>
    </span>
  )
}
