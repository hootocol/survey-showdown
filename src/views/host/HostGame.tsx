import type { Judge } from '../../ai/heard'
import { HeardKind } from '../../ai/heard'
import { AnswerStatus, answerStatus } from '../../engine/boardView'
import {
  canApply,
  FACEOFF_OVER,
  FACEOFF_WHO_NEXT,
  isFaceoffOver,
  isFaceoffSingles,
  otherTeam,
  turnRole,
} from '../../engine/engine'
import { upNow } from '../../engine/lineup'
import { TURN_LABELS } from '../turnLabels'
import type {
  GameConfig,
  GameEvent,
  GameState,
  RoundState,
  TeamId,
} from '../../engine/types'
import { useEffect, useState } from 'react'
import {
  BONUS_PLAYERS,
  GameEventType,
  GamePhase,
  MAX_STRIKES,
  PlayChoice,
  RoundPhase,
  Team,
  TEAMS,
} from '../../engine/types'
import type { SurveyQuestion } from '../../surveys/types'
import type { HeardAnswer, Suggestion } from './MicPanel'
import { MicPanel } from './MicPanel'
import { micMoment } from './mic'
import { MicLockIn } from './MicLockIn'
import { lockInPrompt } from './micLockText'
import { useFaceoffMics } from './useFaceoffMics'
import type { StereoAudio } from '../../speech/stereoInput'
import { browserAudio } from '../../speech/stereoInput'
import { readTwoMics } from '../../speech/twoMics'
import type { MicLockView } from '../../sync/boardSync'

interface HostGameProps {
  state: GameState
  upcoming: SurveyQuestion | null
  /** The bonus round's questions, or null if the pack can't supply five. */
  bonusQuestions: SurveyQuestion[] | null
  dispatch: (event: GameEvent) => boolean
  /** Claude, to judge what the mic hears; null without an API key. */
  judge?: Judge | null
  /** The two-mic face-off's mics (D35): the browser's, unless a test's. */
  stereoAudio?: StereoAudio
  /** Hears where the face-off mics' lock-in is, for the TV (D47). */
  onMicLock?: (view: MicLockView | null) => void
}

/** The round phases where an answer is being given. */
const ANSWERING: ReadonlySet<string> = new Set([
  RoundPhase.FACEOFF,
  RoundPhase.PLAYING,
  RoundPhase.STEAL,
])

/**
 * The face-off player whose try it is, as the host says it: "Al (Smiths)",
 * or the family's name when it gave none (D48). Null between tries.
 */
function faceoffAnswering(
  config: GameConfig,
  round: RoundState | null,
): string | null {
  const turn: TeamId | null =
    round?.phase === RoundPhase.FACEOFF ? round.faceoffTurn : null
  if (!turn) return null
  return named(upNow(config, round)[turn], config.teamNames[turn])
}

/** A player as the host says them: "Al (Smiths)"; the family alone without names. */
const named = (name: string | undefined, family: string) =>
  name ? `${name} (${family})` : family

/** One sentence telling the host what happens next. */
function describePhase(state: GameState): string {
  const names = state.config.teamNames
  if (state.phase === GamePhase.GAME_OVER && state.winner) {
    return `${names[state.winner]} win the game!`
  }
  const round = state.round
  if (!round) {
    return 'Open the board window and put it on the TV, then start the round.'
  }
  const playing = round.controllingTeam && names[round.controllingTeam]
  // Who's up, by name, when the families gave names (D34).
  const up = upNow(state.config, round)
  switch (round.phase) {
    case RoundPhase.FACEOFF: {
      // Nobody buzzed in, so the engine can't tell who won (D46).
      if (isFaceoffOver(round)) return `${FACEOFF_OVER}.`
      const answering = faceoffAnswering(state.config, round)
      if (answering) {
        return `Face-off: ${answering} to answer. Reveal their answer if it's on the board, or mark it missed.`
      }
      if (isFaceoffSingles(round)) return `${FACEOFF_WHO_NEXT}.`
      const facing = TEAMS.filter((team) => up[team])
        .map((team) => named(up[team], names[team]))
        .join(' vs ')
      const lead = facing ? `Face-off: ${facing}. ` : ''
      if (round.isSuddenDeath) {
        return `${lead}Sudden death: only the top answer counts. Reveal it, then pick who said it.`
      }
      return facing
        ? `${lead}Reveal the answer given, or mark it wrong. Then pick who won.`
        : 'Face-off: reveal the answer given, or mark it wrong. Then pick who won.'
    }
    case RoundPhase.PLAY_OR_PASS:
      return `${names[round.faceoffWinner!]} won the face-off. Play or pass?`
    case RoundPhase.PLAYING: {
      const asker = up[round.controllingTeam!]
      return `${playing} are playing${asker ? `: ask ${asker}` : ''}. Strikes: ${round.strikes} of ${MAX_STRIKES}.`
    }
    case RoundPhase.STEAL: {
      const stealers = otherTeam(round.controllingTeam!)
      const captain = up[stealers]
      return captain
        ? `${names[stealers]} can steal: they talk it over, then ${captain} answers. Reveal their answer if it's on the board, or mark it wrong.`
        : `${names[stealers]} can steal: reveal their answer if it's on the board, or mark it wrong.`
    }
    case RoundPhase.REVEAL_REMAINING:
      return `${names[round.awardedTo!]} win ${round.pointsAwarded} points. Reveal the rest, or click the answers nobody gave one by one, or start the next round.`
    case RoundPhase.COMPLETE:
      return `${names[round.awardedTo!]} win ${round.pointsAwarded} points. Start the next round when ready.`
  }
}

/**
 * Play the bonus round. A family that gave names picks its two players first
 * (D34).
 */
function BonusStart({
  line,
  questions,
  dispatch,
  next,
}: {
  line: string[]
  questions: SurveyQuestion[] | null
  dispatch: (event: GameEvent) => boolean
  /** Whether it's the host's next step (not while answers wait to go up). */
  next: boolean
}) {
  const [picked, setPicked] = useState<(string | undefined)[]>([])
  const named = line.length >= BONUS_PLAYERS
  // Until picked, player 1 is first in line, player 2 the first who isn't
  // player 1. (This is only shown once a game is won, so picks start fresh.)
  const first = picked[0] ?? line[0]
  const players = [first, picked[1] ?? line.find((name) => name !== first)]
  const same = named && players[0] === players[1]
  const pick = (slot: number, name: string) =>
    setPicked((now) => PLAYER_SLOTS.map((i) => (i === slot ? name : now[i])))
  return (
    <>
      {named &&
        PLAYER_SLOTS.map((slot) => (
          <label key={slot} className="host-game__pick">
            Bonus player {slot + 1}
            <select
              value={players[slot]}
              onChange={(e) => pick(slot, e.target.value)}
            >
              {line.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        ))}
      <button
        type="button"
        className={`button ${next && questions ? 'button--primary' : ''}`}
        disabled={!questions || same}
        onClick={() =>
          questions &&
          dispatch({
            type: GameEventType.START_BONUS,
            questions,
            ...(named && { players: [players[0]!, players[1]!] }),
          })
        }
      >
        Play the bonus round
      </button>
      {same && (
        <p className="host__error" role="alert">
          Pick two different players.
        </p>
      )}
    </>
  )
}

/** Bonus player 1 and 2, by index. */
const PLAYER_SLOTS = Array.from({ length: BONUS_PLAYERS }, (_, i) => i)

export function HostGame({
  state,
  upcoming,
  bonusQuestions,
  dispatch,
  judge = null,
  stereoAudio = browserAudio,
  onMicLock,
}: HostGameProps) {
  const { round, config } = state
  const names = config.teamNames
  const up = upNow(config, round)
  const can = (event: GameEvent) => canApply(state, event)
  const act = (event: GameEvent) => () => dispatch(event)

  // The face-off question has just gone up: the mic listens by itself (D35).
  const faceoffStart =
    round?.phase === RoundPhase.FACEOFF &&
    round.revealedIds.length === 0 &&
    round.faceoffMisses === 0
      ? round.number
      : null
  // With two mics, each face-off player locks in their mic by saying their
  // family's name; then whoever talks first answers first (D35, D47).
  const mics = readTwoMics(localStorage)
  const canBuzz =
    round !== null && can({ type: GameEventType.FACEOFF_BUZZ, team: Team.A })
  const micsNow = useFaceoffMics(
    canBuzz
      ? `${round.number}:${round.question.id}:${round.faceoffMisses}`
      : null,
    mics,
    stereoAudio,
    (team) => dispatch({ type: GameEventType.FACEOFF_BUZZ, team }),
  )
  const lockIn = { lock: micsNow.lock, levels: micsNow.levels, names, up }
  const locking =
    micsNow.on &&
    micsNow.note === null &&
    // Until the buzz is listening: the end of the last name isn't an answer.
    (micsNow.lock === null ||
      micsNow.lock.waitingFor !== null ||
      !micsNow.lock.ready)
  // The first pair locks in before the question goes up on the TV.
  const holdQuestion = locking && faceoffStart !== null
  const micLock: MicLockView | null =
    micsNow.on && micsNow.note === null
      ? {
          // The TV asks for a name only once the mics are listening for it.
          waitingFor: micsNow.lock?.ready ? micsNow.lock.waitingFor : null,
          locked: TEAMS.filter((t) => micsNow.lock?.channels[t] !== undefined),
          holdQuestion,
        }
      : null
  const micLockKey = JSON.stringify(micLock)
  useEffect(() => {
    onMicLock?.(JSON.parse(micLockKey) as MicLockView | null)
  }, [micLockKey, onMicLock])
  useEffect(() => () => onMicLock?.(null), [onMicLock])
  const roundOver = !round || round.awardedTo !== null
  const gameOver = state.phase === GamePhase.GAME_OVER
  const wrongAnswer: GameEvent = { type: GameEventType.STRIKE }
  // In the face-off, the miss button names whose try it is (D48).
  const missing = faceoffAnswering(config, round)
  const revealRest: GameEvent = { type: GameEventType.REVEAL_REST }
  // Claude's call on a heard answer, as a reveal or a wrong answer.
  const suggest = (heard: HeardAnswer): Suggestion => {
    if (heard.kind !== HeardKind.ANSWER) {
      const said = heard.kind === HeardKind.NONE ? heard.summary : 'a pass'
      return { text: `“${said}”, not on the board.`, event: wrongAnswer }
    }
    const { answer } = heard
    if (answerStatus(round!, answer.id) !== AnswerStatus.HIDDEN) {
      return {
        text: `${answer.text}, which is already on the board.`,
        event: null,
      }
    }
    return {
      text: `${answer.text}, ${answer.points} points.`,
      event: { type: GameEventType.REVEAL, answerId: answer.id },
    }
  }
  const nextRound: GameEvent | null = upcoming && {
    type: GameEventType.START_ROUND,
    question: upcoming,
  }

  return (
    <section className="host-game">
      <div className="scores">
        {TEAMS.map((team) => {
          const role = round
            ? turnRole(
                {
                  roundPhase: round.phase,
                  controllingTeam: round.controllingTeam,
                  faceoffWinner: round.faceoffWinner,
                  faceoffTurn: round.faceoffTurn,
                },
                team,
              )
            : null
          const turnLabel = role && TURN_LABELS[role]
          const name = up[team]
          return (
            <div
              key={team}
              role="group"
              aria-label={`${names[team]} score`}
              className={`score ${role ? `score--${role}` : ''}`}
            >
              <span className="score__who">
                <span className="score__name">{names[team]}</span>
                {turnLabel && <span className="score__turn">{turnLabel}</span>}
                {name && (
                  <span
                    className="score__up"
                    aria-label={`${names[team]}: up now`}
                  >
                    {name}
                  </span>
                )}
              </span>
              <span className="score__value" data-testid="score">
                {state.scores[team]}
              </span>
            </div>
          )
        })}
        {round && (
          <div className="round-info">
            <span>Round {round.number}</span>
            <span>
              {round.isSuddenDeath ? 'Sudden death' : `×${round.multiplier}`}
            </span>
            <span>Bank {round.bank}</span>
            <span>
              Strikes {round.strikes}/{MAX_STRIKES}
            </span>
            {round.phase === RoundPhase.FACEOFF && (
              <span>Face-off misses {round.faceoffMisses}</span>
            )}
          </div>
        )}
      </div>

      <p className="host__status" role="status">
        {(locking && lockInPrompt(lockIn)) || describePhase(state)}
      </p>

      {round && (
        <>
          <h2 className="host__question">{round.question.text}</h2>
          <ol className="answers">
            {round.question.answers.map((answer, index) => {
              const status = answerStatus(round, answer.id)
              const label = `Answer ${index + 1}: ${answer.text}, ${answer.points} points${status === AnswerStatus.HIDDEN ? '' : ` — ${status}`}`
              const event: GameEvent = {
                type: GameEventType.REVEAL,
                answerId: answer.id,
              }
              return (
                <li key={answer.id}>
                  <button
                    type="button"
                    className={`answer answer--${status}`}
                    aria-label={label}
                    disabled={!can(event)}
                    onClick={act(event)}
                  >
                    <span className="answer__rank">{index + 1}</span>
                    <span className="answer__text">{answer.text}</span>
                    <span className="answer__points">{answer.points}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          {ANSWERING.has(round.phase) && (
            <MicPanel
              judge={judge}
              question={round.question}
              bonus={false}
              moment={micMoment(state)}
              suggest={suggest}
              dispatch={dispatch}
              listenAt={holdQuestion ? null : faceoffStart}
            />
          )}
        </>
      )}

      {micsNow.on && micsNow.note === null && (
        <MicLockIn {...lockIn} onSkip={micsNow.skip} />
      )}
      {micsNow.note && <p className="host__note">{micsNow.note}</p>}
      <div className="actions">
        {round &&
          TEAMS.map((team) => {
            const event: GameEvent = { type: GameEventType.FACEOFF_BUZZ, team }
            return (
              can(event) && (
                <button
                  key={team}
                  type="button"
                  className="button"
                  onClick={act(event)}
                >
                  {names[team]} answer{' '}
                  {isFaceoffSingles(round) ? 'next' : 'first'}
                </button>
              )
            )
          })}
        {round?.phase === RoundPhase.FACEOFF &&
          TEAMS.map((team) => {
            const event: GameEvent = { type: GameEventType.FACEOFF_WON, team }
            return (
              <button
                key={team}
                type="button"
                className="button"
                disabled={!can(event)}
                onClick={act(event)}
              >
                {names[team]} won the face-off
              </button>
            )
          })}

        {round?.phase === RoundPhase.PLAY_OR_PASS &&
          [PlayChoice.PLAY, PlayChoice.PASS].map((choice) => {
            const event: GameEvent = {
              type: GameEventType.CHOOSE_PLAY_OR_PASS,
              choice,
            }
            return (
              <button
                key={choice}
                type="button"
                // One main next step: Play, the usual choice.
                className={`button ${choice === PlayChoice.PLAY ? 'button--primary' : ''}`}
                disabled={!can(event)}
                onClick={act(event)}
              >
                {choice === PlayChoice.PLAY ? 'Play' : 'Pass'}
              </button>
            )
          })}

        {can(wrongAnswer) && (
          <button
            type="button"
            className="button button--danger"
            onClick={act(wrongAnswer)}
          >
            <span aria-hidden="true">✕ </span>
            {missing ? `${missing} missed` : 'Wrong answer'}
          </button>
        )}

        {/* The answers nobody gave, on the board for everyone to see. */}
        {can(revealRest) && (
          <button
            type="button"
            className="button button--primary"
            onClick={act(revealRest)}
          >
            Reveal the rest
          </button>
        )}
        {roundOver && !gameOver && (
          <button
            type="button"
            // The rest of the answers come first, when there are any.
            className={`button ${can(revealRest) ? '' : 'button--primary'}`}
            disabled={!nextRound || !can(nextRound)}
            onClick={() => nextRound && dispatch(nextRound)}
          >
            {round ? 'Next round' : 'Start round'}
          </button>
        )}
        {gameOver && state.winner && (
          <BonusStart
            line={config.teamMembers[state.winner]}
            questions={bonusQuestions}
            dispatch={dispatch}
            next={!can(revealRest)}
          />
        )}
        {gameOver && !bonusQuestions && (
          <p className="host__note">
            This pack doesn't have five questions left for the bonus round.
          </p>
        )}
        {roundOver && !gameOver && !upcoming && (
          <p className="host__note">
            No more questions in this pack. Start a new game to play again.
          </p>
        )}
      </div>
    </section>
  )
}
