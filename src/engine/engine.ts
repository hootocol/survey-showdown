import type { SurveyPack, SurveyQuestion } from '../surveys/types'
import { readPack } from '../surveys/storedPack'
import * as bonusRules from './bonus'
import { assertPlayableQuestion } from './questionRules'
import type {
  GameConfig,
  GameEvent,
  GameState,
  RoundState,
  TeamId,
} from './types'
import {
  BONUS_PLAYERS,
  DEFAULT_CONFIG,
  GameEventType,
  GamePhase,
  GameRuleError,
  MAX_STRIKES,
  MAX_TEAM_MEMBERS,
  PlayChoice,
  RoundPhase,
  Team,
  TEAMS,
} from './types'

const TEAM_IDS: readonly unknown[] = TEAMS
const PLAY_CHOICES: readonly unknown[] = Object.values(PlayChoice)

/** What a family is doing right now in the round, so both screens can show it. */
export const TurnRole = {
  /** Both families: one player each is up for the face-off. */
  FACEOFF: 'faceoff',
  /** This family's face-off player is answering (D35). */
  ANSWERING: 'answering',
  /** The face-off winner is choosing to play or pass. */
  DECIDING: 'deciding',
  /** This family is answering for the bank. */
  PLAYING: 'playing',
  /** Three strikes: this family gets one answer to steal the bank. */
  STEALING: 'stealing',
  /** The other family has the turn. */
  WAITING: 'waiting',
} as const
export type TurnRoleId = (typeof TurnRole)[keyof typeof TurnRole]

/** The round facts that decide whose turn it is (from the game or the board view). */
export interface TurnInfo {
  roundPhase: RoundPhase | null
  controllingTeam: TeamId | null
  faceoffWinner: TeamId | null
  faceoffTurn: TeamId | null
}

/** `team`'s part in the round right now; null when nobody is answering. */
export function turnRole(turn: TurnInfo, team: TeamId): TurnRoleId | null {
  switch (turn.roundPhase) {
    case RoundPhase.FACEOFF:
      if (turn.faceoffTurn === null) return TurnRole.FACEOFF
      return team === turn.faceoffTurn ? TurnRole.ANSWERING : TurnRole.WAITING
    case RoundPhase.PLAY_OR_PASS:
      return team === turn.faceoffWinner ? TurnRole.DECIDING : TurnRole.WAITING
    case RoundPhase.PLAYING:
      return team === turn.controllingTeam ? TurnRole.PLAYING : TurnRole.WAITING
    case RoundPhase.STEAL:
      return team === turn.controllingTeam
        ? TurnRole.WAITING
        : TurnRole.STEALING
    default:
      return null
  }
}

export const initialGameState: GameState = {
  phase: GamePhase.NOT_STARTED,
  config: DEFAULT_CONFIG,
  scores: { A: 0, B: 0 },
  round: null,
  completedRounds: [],
  winner: null,
  bonus: null,
  pack: null,
}

export function otherTeam(team: TeamId): TeamId {
  return team === Team.A ? Team.B : Team.A
}

/**
 * Applies one event and returns the new state. Pure: the input is never mutated.
 * Throws GameRuleError when the event is not allowed in the current state.
 */
export function applyEvent(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case GameEventType.START_GAME:
      return startGame(state, event.config, event.pack)
    case GameEventType.START_ROUND:
      return startRound(state, event.question)
    case GameEventType.SHOW_QUESTION:
      return showQuestion(state)
    case GameEventType.REVEAL:
      return reveal(state, event.answerId)
    case GameEventType.STRIKE:
      return strike(state)
    case GameEventType.FACEOFF_WON:
      return faceoffWon(state, event.team)
    case GameEventType.FACEOFF_BUZZ:
      return faceoffBuzz(state, event.team)
    case GameEventType.REVEAL_REST:
      return revealRest(state)
    case GameEventType.CHOOSE_PLAY_OR_PASS:
      return choosePlayOrPass(state, event.choice)
    case GameEventType.START_BONUS:
      return bonusRules.startBonus(state, event.questions, event.players)
    case GameEventType.BONUS_START_CLOCK:
      return bonusRules.startClock(state, event.at)
    case GameEventType.BONUS_ANSWER:
      return bonusRules.answer(state, event.answerId, event.text)
    case GameEventType.BONUS_PASS:
      return bonusRules.pass(state)
    case GameEventType.BONUS_END_TURN:
      return bonusRules.endTurn(state)
    case GameEventType.BONUS_REVEAL:
      return bonusRules.revealNext(state)
    case GameEventType.BONUS_SHOW_TOP:
      return bonusRules.showTop(state)
    case GameEventType.BONUS_NEXT_PLAYER:
      return bonusRules.nextPlayer(state)
    default:
      // Unreachable for well-typed events; guards replays of corrupt saves.
      throw new GameRuleError(
        `Unknown event type: ${String((event as { type?: unknown }).type)}`,
      )
  }
}

/** True if the rules allow `event` right now. Lets the UI offer only legal actions. */
export function canApply(state: GameState, event: GameEvent): boolean {
  try {
    applyEvent(state, event)
    return true
  } catch (error) {
    if (error instanceof GameRuleError) return false
    throw error
  }
}

function startGame(
  state: GameState,
  config: GameConfig,
  pack: SurveyPack | undefined,
): GameState {
  if (state.phase !== GamePhase.NOT_STARTED)
    throw new GameRuleError('The game has already started')
  // Games saved before the bonus round existed have no bonus settings.
  // The full shape is checked by assertValidConfig, so the cast is safe.
  const full = (
    typeof config === 'object' && config !== null
      ? {
          bonusTarget: DEFAULT_CONFIG.bonusTarget,
          bonusSeconds: DEFAULT_CONFIG.bonusSeconds,
          // …and older still, no family members.
          teamMembers: DEFAULT_CONFIG.teamMembers,
          ...(config as Partial<GameConfig>),
        }
      : config
  ) as GameConfig
  assertValidConfig(full)
  // Games saved before the set was kept with the game have none.
  if (pack !== undefined && readPack(pack) === null) {
    throw new GameRuleError('The question set is unreadable')
  }
  return {
    ...initialGameState,
    phase: GamePhase.IN_PROGRESS,
    config: full,
    pack: pack ?? null,
  }
}

function assertValidConfig(config: GameConfig | undefined): void {
  const isPositive = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) && n > 0
  const valid =
    typeof config === 'object' &&
    config !== null &&
    typeof config.teamNames?.A === 'string' &&
    typeof config.teamNames?.B === 'string' &&
    isPositive(config.targetScore) &&
    Array.isArray(config.multipliers) &&
    config.multipliers.length > 0 &&
    config.multipliers.every(isPositive) &&
    isPositive(config.suddenDeathMultiplier) &&
    typeof config.stealAddsAnswerPoints === 'boolean' &&
    isPositive(config.bonusTarget) &&
    Array.isArray(config.bonusSeconds) &&
    config.bonusSeconds.length === BONUS_PLAYERS &&
    config.bonusSeconds.every(isPositive) &&
    TEAMS.every((team) => isMemberList(config.teamMembers?.[team]))
  if (!valid) throw new GameRuleError('The game settings are not valid')
}

/**
 * Up to MAX_TEAM_MEMBERS names, none blank or padded with spaces, and no two
 * the same ignoring case (D34).
 */
export function isMemberList(members: unknown): members is string[] {
  if (!Array.isArray(members) || members.length > MAX_TEAM_MEMBERS) return false
  const names = members.filter(
    (m): m is string => typeof m === 'string' && m !== '' && m.trim() === m,
  )
  const distinct = new Set(names.map((name) => name.toLowerCase()))
  return names.length === members.length && distinct.size === names.length
}

function startRound(state: GameState, question: SurveyQuestion): GameState {
  if (state.phase !== GamePhase.IN_PROGRESS) {
    throw new GameRuleError(
      'A round can only start while the game is in progress',
    )
  }
  if (state.round && state.round.awardedTo === null) {
    throw new GameRuleError('Finish the current round before starting another')
  }
  assertPlayableQuestion(question)
  const number = state.completedRounds.length + 1
  // Each face-off sends the next in line after the last who went up (D52).
  const before = state.round
  const faceoffFrom = before
    ? {
        A: before.faceoffFrom.A + before.faceoffSteps.A + 1,
        B: before.faceoffFrom.B + before.faceoffSteps.B + 1,
      }
    : { A: 0, B: 0 }
  const { multipliers, suddenDeathMultiplier } = state.config
  const isSuddenDeath = number > multipliers.length
  // Stable sort keeps entry order for ties.
  const ranked = [...question.answers].sort((a, b) => b.points - a.points)
  return {
    ...state,
    round: {
      number,
      question: {
        ...question,
        answers: isSuddenDeath ? ranked.slice(0, 1) : ranked,
      },
      multiplier: isSuddenDeath
        ? suddenDeathMultiplier
        : multipliers[number - 1],
      isSuddenDeath,
      phase: RoundPhase.FACEOFF,
      revealedIds: [],
      shownIds: [],
      bank: 0,
      strikes: 0,
      faceoffMisses: 0,
      playTurns: 0,
      faceoffTurn: null,
      questionShown: false,
      faceoffAnswers: 0,
      faceoffSteps: { A: 0, B: 0 },
      faceoffFrom,
      faceoffWinner: null,
      controllingTeam: null,
      awardedTo: null,
      pointsAwarded: 0,
    },
  }
}

function reveal(state: GameState, answerId: string): GameState {
  const round = requireRound(state)
  const answer = round.question.answers.find((a) => a.id === answerId)
  if (!answer) throw new GameRuleError('That answer is not on the board')
  if (
    round.revealedIds.includes(answerId) ||
    round.shownIds.includes(answerId)
  ) {
    throw new GameRuleError('That answer is already revealed')
  }

  switch (round.phase) {
    case RoundPhase.FACEOFF: {
      requireFaceoffOpen(round)
      requireFaceoffTurn(round)
      // The top answer (or one tied with it) wins outright; otherwise the
      // other player answers.
      const top = answer.points === round.question.answers[0].points
      const answering = round.faceoffTurn
      const answered = {
        ...banked(round, answerId, answer.points),
        ...faceoffAnswered(round, top),
      }
      // One at a time (D48): the first answer on the board gives the other
      // family's next player one try to beat it.
      const next = withRound(
        state,
        answering !== null &&
          !top &&
          round.faceoffAnswers === 0 &&
          isFaceoffSingles(round)
          ? stepUp(answered, otherTeam(answering))
          : answered,
      )
      if (answering === null) return next
      if (top) return faceoffWon(next, answering)
      if (round.faceoffAnswers === 0) return next
      // The second answer: the higher one wins, a tie goes to the first.
      const first = round.revealedIds[0]
      const firstPoints = first === undefined ? -1 : pointsOf(round, first)
      return faceoffWon(
        next,
        answer.points > firstPoints ? answering : otherTeam(answering),
      )
    }
    case RoundPhase.PLAYING: {
      const next = withRound(state, {
        ...banked(round, answerId, answer.points),
        playTurns: round.playTurns + 1,
      })
      return isBoardCleared(next.round!)
        ? award(next, round.controllingTeam!)
        : next
    }
    case RoundPhase.STEAL: {
      const points = state.config.stealAddsAnswerPoints ? answer.points : 0
      return award(
        withRound(state, banked(round, answerId, points)),
        otherTeam(round.controllingTeam!),
      )
    }
    case RoundPhase.REVEAL_REMAINING: {
      const shown = { ...round, shownIds: [...round.shownIds, answerId] }
      return withRound(
        state,
        isBoardCleared(shown)
          ? { ...shown, phase: RoundPhase.COMPLETE }
          : shown,
      )
    }
    default:
      throw new GameRuleError('Answers cannot be revealed right now')
  }
}

function strike(state: GameState): GameState {
  const round = requireRound(state)
  switch (round.phase) {
    case RoundPhase.FACEOFF: {
      requireFaceoffOpen(round)
      requireFaceoffTurn(round)
      const answering = round.faceoffTurn
      const next = {
        ...round,
        faceoffMisses: round.faceoffMisses + 1,
        ...faceoffAnswered(round, false),
      }
      // Nothing on the board after the opening pair: one player at a time,
      // back and forth, from the family that answered first (D48). Without
      // knowing who that was, the host says which family goes next.
      if (round.revealedIds.length === 0 && isFaceoffSingles(next)) {
        const missed = { ...next, faceoffAnswers: 0, faceoffTurn: null }
        return withRound(
          state,
          answering === null ? missed : stepUp(missed, otherTeam(answering)),
        )
      }
      const after = withRound(state, next)
      // The second answer missed after the first got one on the board.
      return answering !== null && isFaceoffOver(next)
        ? faceoffWon(after, otherTeam(answering))
        : after
    }
    case RoundPhase.PLAYING: {
      const strikes = round.strikes + 1
      const phase =
        strikes >= MAX_STRIKES ? RoundPhase.STEAL : RoundPhase.PLAYING
      return withRound(state, {
        ...round,
        strikes,
        phase,
        playTurns: round.playTurns + 1,
      })
    }
    case RoundPhase.STEAL:
      // Failed steal: the family that built the bank keeps it.
      return award(state, round.controllingTeam!)
    default:
      throw new GameRuleError('A strike cannot be given right now')
  }
}

/** Each face-off pair is two players, one per family. */
const FACEOFF_PAIR = 2

const pointsOf = (round: RoundState, answerId: string) =>
  round.question.answers.find((a) => a.id === answerId)!.points

/**
 * The face-off is decided: the top answer is up, or both players have answered
 * and one of them is on the board. When the engine knows who answered first it
 * picks the winner then; otherwise the host does, and no more answers are
 * taken (D46).
 */
export function isFaceoffOver(round: RoundState): boolean {
  if (round.revealedIds.length === 0) return false
  const top = round.question.answers[0].points
  return (
    round.faceoffAnswers >= FACEOFF_PAIR ||
    round.revealedIds.some((id) => pointsOf(round, id) === top)
  )
}

/**
 * The opening pair both missed: the face-off goes one player at a time now
 * (D48). The opening pair gives at most two answers, so two misses are theirs.
 */
export function isFaceoffSingles(round: RoundState): boolean {
  return round.faceoffMisses >= FACEOFF_PAIR
}

/** `team`'s next player steps up to answer, one at a time (D48). */
function stepUp(round: RoundState, team: TeamId): RoundState {
  const steps = round.faceoffSteps
  return {
    ...round,
    faceoffTurn: team,
    faceoffSteps: { ...steps, [team]: steps[team] + 1 },
  }
}

/** What the host is told when the face-off waits to hear who goes next (D48). */
export const FACEOFF_WHO_NEXT = 'Both missed: pick which family answers next'

/** One at a time, the game has to know whose try it is (D48). */
function requireFaceoffTurn(round: RoundState) {
  if (round.faceoffTurn === null && isFaceoffSingles(round))
    throw new GameRuleError(FACEOFF_WHO_NEXT)
}

/** What the host is told when a decided face-off waits for its winner (D46). */
export const FACEOFF_OVER = 'The face-off is over: pick who won it'

function requireFaceoffOpen(round: RoundState) {
  if (!round.questionShown) throw new GameRuleError(SHOW_QUESTION_FIRST)
  if (isFaceoffOver(round)) throw new GameRuleError(FACEOFF_OVER)
}

export const SHOW_QUESTION_FIRST = 'Show the question first'
export const QUESTION_ALREADY_UP = 'The question is already up'

/** The host puts the round's question up on the TV (D51). */
export const SHOW_QUESTION: GameEvent = { type: GameEventType.SHOW_QUESTION }

/** The host puts the question up on the TV: the face-off can start (D51). */
function showQuestion(state: GameState): GameState {
  const round = requireRound(state)
  if (round.phase !== RoundPhase.FACEOFF || round.questionShown) {
    throw new GameRuleError(QUESTION_ALREADY_UP)
  }
  return withRound(state, { ...round, questionShown: true })
}

/** After a face-off answer: the other player's turn, or nobody's once done. */
function faceoffAnswered(round: RoundState, done: boolean) {
  const faceoffAnswers = round.faceoffAnswers + 1
  const next =
    !done && faceoffAnswers < FACEOFF_PAIR && round.faceoffTurn !== null
      ? otherTeam(round.faceoffTurn)
      : null
  return { faceoffAnswers, faceoffTurn: next }
}

/** A face-off player buzzed in first: their answer comes first (D35). */
function faceoffBuzz(state: GameState, team: TeamId): GameState {
  if (!TEAM_IDS.includes(team)) throw new GameRuleError('Unknown family')
  const round = requireRound(state)
  if (round.phase !== RoundPhase.FACEOFF)
    throw new GameRuleError('There is no face-off in progress')
  if (!round.questionShown) throw new GameRuleError(SHOW_QUESTION_FIRST)
  if (round.faceoffTurn !== null || round.faceoffAnswers > 0) {
    throw new GameRuleError(
      'A family can only buzz in before its face-off answer',
    )
  }
  // One at a time, the host's pick sends that family's next player (D48).
  return withRound(
    state,
    isFaceoffSingles(round)
      ? stepUp(round, team)
      : { ...round, faceoffTurn: team },
  )
}

function faceoffWon(state: GameState, team: TeamId): GameState {
  if (!TEAM_IDS.includes(team)) throw new GameRuleError('Unknown family')
  const round = requireRound(state)
  if (round.phase !== RoundPhase.FACEOFF)
    throw new GameRuleError('There is no face-off in progress')
  if (round.revealedIds.length === 0) {
    throw new GameRuleError(
      'A face-off is won by revealing an answer on the board',
    )
  }
  if (round.isSuddenDeath) return award(state, team)
  // The host ended it while a player sent up one at a time was still to
  // answer: they never tried, so they aren't counted (D48).
  const turn = round.faceoffTurn
  const steps =
    turn !== null && isFaceoffSingles(round)
      ? { ...round.faceoffSteps, [turn]: round.faceoffSteps[turn] - 1 }
      : round.faceoffSteps
  return withRound(state, {
    ...round,
    faceoffSteps: steps,
    faceoffWinner: team,
    phase: RoundPhase.PLAY_OR_PASS,
  })
}

function choosePlayOrPass(state: GameState, choice: PlayChoice): GameState {
  if (!PLAY_CHOICES.includes(choice)) {
    throw new GameRuleError('The choice must be play or pass')
  }
  const round = requireRound(state)
  if (round.phase !== RoundPhase.PLAY_OR_PASS) {
    throw new GameRuleError('Play or pass is chosen right after the face-off')
  }
  const winner = round.faceoffWinner!
  const controllingTeam =
    choice === PlayChoice.PLAY ? winner : otherTeam(winner)
  // The face-off reveals at most two answers, and a board has at least four.
  return withRound(state, {
    ...round,
    controllingTeam,
    phase: RoundPhase.PLAYING,
  })
}

/** Adds the bank × multiplier to a family, records the round, and checks for a winner. */
function award(state: GameState, team: TeamId): GameState {
  const round = state.round!
  const points = round.bank * round.multiplier
  const scores = { ...state.scores, [team]: state.scores[team] + points }
  const awarded: RoundState = {
    ...round,
    awardedTo: team,
    pointsAwarded: points,
    phase: isBoardCleared(round)
      ? RoundPhase.COMPLETE
      : RoundPhase.REVEAL_REMAINING,
  }
  const won = round.isSuddenDeath || scores[team] >= state.config.targetScore
  return {
    ...state,
    scores,
    round: awarded,
    completedRounds: [
      ...state.completedRounds,
      {
        number: round.number,
        questionId: round.question.id,
        awardedTo: team,
        points,
      },
    ],
    phase: won ? GamePhase.GAME_OVER : state.phase,
    winner: won ? team : state.winner,
  }
}

function banked(
  round: RoundState,
  answerId: string,
  points: number,
): RoundState {
  return {
    ...round,
    revealedIds: [...round.revealedIds, answerId],
    bank: round.bank + points,
  }
}

function isBoardCleared(round: RoundState): boolean {
  return (
    round.revealedIds.length + round.shownIds.length ===
    round.question.answers.length
  )
}

/** After a round is won: shows every answer still hidden, for no points. */
function revealRest(state: GameState): GameState {
  const round = requireRound(state)
  if (round.phase !== RoundPhase.REVEAL_REMAINING) {
    throw new GameRuleError('The rest is shown once the round is won')
  }
  const hidden = round.question.answers
    .map((a) => a.id)
    .filter(
      (id) => !round.revealedIds.includes(id) && !round.shownIds.includes(id),
    )
  return withRound(state, {
    ...round,
    shownIds: [...round.shownIds, ...hidden],
    phase: RoundPhase.COMPLETE,
  })
}

function requireRound(state: GameState): RoundState {
  if (!state.round) throw new GameRuleError('No round is in progress')
  return state.round
}

function withRound(state: GameState, round: RoundState): GameState {
  return { ...state, round }
}
