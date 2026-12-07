import { useEffect, useRef, useState } from 'react'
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

interface HostBonusProps {
  state: GameState
  dispatch: (event: GameEvent) => boolean
}

const NOT_ON_SURVEY = 'Not on the survey'

/** One sentence telling the host what to do now. */
function describeBonus(
  state: GameState,
  bonus: BonusState,
  secondsLeft: number | null,
): string {
  const player = bonus.player + 1
  const total = bonusTotal(bonus)
  const { bonusTarget } = state.config
  switch (bonus.phase) {
    case BonusPhase.READY:
      return bonus.player === 0
        ? `${state.config.teamNames[bonus.team]}: pick two players and send player 2 out of earshot. Start player 1's clock as you read the first question.`
        : "Bring player 2 back: player 1's answers are hidden on the board. Start the clock as you read the first question."
    case BonusPhase.ANSWERING:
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
export function HostBonus({ state, dispatch }: HostBonusProps) {
  const bonus = state.bonus!
  const seconds = state.config.bonusSeconds[bonus.player]
  const secondsLeft = useCountdown(bonusClockEndsAt(bonus, state.config))
  const next = nextReveal(bonus)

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
        {describeBonus(state, bonus, secondsLeft)}
      </p>

      {bonus.phase === BonusPhase.READY && (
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
      )}

      {bonus.phase === BonusPhase.ANSWERING && (
        <AnswerControls
          // A fresh "What they said" box for each question (and after an undo).
          key={`${bonus.player}-${bonus.current}`}
          bonus={bonus}
          dispatch={dispatch}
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

function AnswerControls({
  bonus,
  dispatch,
}: {
  bonus: BonusState
  dispatch: HostBonusProps['dispatch']
}) {
  const question = bonus.questions[bonus.current]
  const firstPlayersAnswer = firstPlayersAnswerId(bonus)
  const [words, setWords] = useState('')
  const wordsRef = useRef<HTMLInputElement>(null)
  // Each question starts with the cursor in the words box, ready to type.
  useEffect(() => wordsRef.current?.focus(), [])

  /** Records the answer with what they said (D24): the board shows those words. */
  const record = (answerId: string | null) => {
    const done = dispatch({
      type: GameEventType.BONUS_ANSWER,
      answerId,
      text: words,
    })
    if (done) {
      setWords('')
      wordsRef.current?.focus()
    }
  }

  return (
    <>
      <h2 className="host__question">
        Question {bonus.current + 1} of {BONUS_QUESTIONS}: {question.text}
      </h2>
      {bonus.tryAgain && (
        <p className="host__error" role="alert">
          Same as player 1: ask them to try again.
        </p>
      )}
      {/* Above the answers, so they're in reach however long the list is. */}
      <div className="actions host-bonus__answer-bar">
        <label className="host-bonus__words">
          What they said
          <input
            ref={wordsRef}
            value={words}
            onChange={(e) => setWords(e.target.value)}
            placeholder="type it, then click the answer"
          />
        </label>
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
