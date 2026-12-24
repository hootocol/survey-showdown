import { useApiKey } from '../../ai/useApiKey'
import { GAME_TITLE } from '../../app/brand'
import { useEffect, useMemo, useRef, useState } from 'react'
import { routeHref, Route } from '../../app/useHashRoute'
import { toBoardView } from '../../engine/boardView'
import { canApply } from '../../engine/engine'
import type { GameHistory } from '../../engine/history'
import type { GameConfig } from '../../engine/types'
import { BonusPhase, GameEventType, GamePhase } from '../../engine/types'
import { bonusQuestionsFor, nextQuestion } from '../../game/questions'
import { useGame } from '../../game/useGame'
import type { ThemeId } from '../../settings/theme'
import {
  DEFAULT_THEME,
  isTheme,
  Theme,
  THEME_LABELS,
} from '../../settings/theme'
import { usePersistentChoice } from '../../settings/usePersistentChoice'
import { STORAGE_KEYS } from '../../storage'
import { SAMPLE_PACKS } from '../../surveys/samples'
import { useLibrary } from '../../surveys/useLibrary'
import { playablePack } from '../../surveys/validation'
import { useHostSync } from '../../sync/useSync'
import { useHostBuzzers } from '../../buzzers/useHostBuzzers'
import { BuzzerPanel } from './BuzzerPanel'
import { GameSetup } from './GameSetup'
import { HostBonus } from './HostBonus'
import { HostGame } from './HostGame'
import { loadJudge } from './mic'
import { PlayAgain } from './PlayAgain'
import { speechSupported } from '../../speech/useSpeech'
import { OPEN_BOARD } from '../board/controls'
import { readyChecks } from './readiness'
import { ReadyList, TvWarning } from './ReadyList'
import { useUndoShortcuts } from './useUndoShortcuts'
import './host.css'

const BOARD_WINDOW_NAME = 'survey-showdown-board'

const isString = (value: unknown): value is string => typeof value === 'string'

export function HostConsole() {
  const game = useGame(localStorage)
  const [theme, setTheme] = usePersistentChoice<ThemeId>(
    localStorage,
    STORAGE_KEYS.THEME,
    isTheme,
    DEFAULT_THEME,
  )
  const library = useLibrary(localStorage)
  const { apiKey } = useApiKey(localStorage)
  const judge = useMemo(() => (apiKey ? loadJudge(apiKey) : null), [apiKey])
  const [packId, setPackId] = usePersistentChoice<string>(
    localStorage,
    STORAGE_KEYS.SURVEY_PACK,
    isString,
    SAMPLE_PACKS[0].id,
  )
  // The game the "end this game?" question was asked about. Any later change
  // (play, undo, another tab) withdraws the question, so a stale confirm button
  // can't sit armed next to Undo.
  const [confirmingFor, setConfirmingFor] = useState<GameHistory | null>(null)
  const confirmingNewGame = confirmingFor === game.history
  const cancelRef = useRef<HTMLButtonElement>(null)
  const newGameRef = useRef<HTMLButtonElement>(null)
  const returnFocusToNewGame = useRef(false)
  // The chosen set (a deleted one falls back to the first sample).
  const chosen =
    library.allPacks.find((p) => p.id === packId) ?? SAMPLE_PACKS[0]
  const { state } = game
  // A game plays the copy of the set it started with; older saves have none.
  const pack = state.pack ?? playablePack(chosen)

  useEffect(() => {
    if (confirmingNewGame) {
      cancelRef.current?.focus()
    } else if (returnFocusToNewGame.current) {
      returnFocusToNewGame.current = false
      newGameRef.current?.focus()
    }
  }, [confirmingNewGame])

  // Phones as face-off buzzers (D50): optional, the host's buttons always work.
  const buzzers = useHostBuzzers(state, game.dispatch)
  const { connected, joinUrl, phones, buzzed } = buzzers
  const snapshot = useMemo(
    () => ({
      view: toBoardView(state),
      theme,
      buzzers: {
        joinUrl: connected ? joinUrl : null,
        phones,
        buzzed,
      },
    }),
    [state, theme, connected, joinUrl, phones, buzzed],
  )
  const boardStatus = useHostSync(snapshot)
  const checks = readyChecks({
    board: boardStatus,
    hasKey: Boolean(apiKey),
    speech: speechSupported(),
  })
  // Until the first round starts, the whole list; after, only what's wrong.
  const beforePlay = state.round === null && !state.bonus
  useUndoShortcuts(game.undo, game.redo)

  // The first question waits for the host's Start round, so the board can
  // be put on the TV first: the face-off is fair from its first word (D36).
  const startGame = (config: GameConfig) =>
    game.dispatch({
      type: GameEventType.START_GAME,
      config,
      pack: playablePack(chosen),
    })

  const openBoard = () =>
    window.open(
      `${window.location.pathname}${routeHref(Route.BOARD)}`,
      BOARD_WINDOW_NAME,
      'popup',
    )

  const notStarted = state.phase === GamePhase.NOT_STARTED
  const bonusQuestions = bonusQuestionsFor(pack, state)
  // Play again once the game is won, unless the bonus round is under way (D44).
  const bonusDone = state.bonus?.phase === BonusPhase.COMPLETE
  const canPlayAgain =
    state.phase === GamePhase.GAME_OVER && (state.bonus === null || bonusDone)
  const playAgain = () => {
    const { config } = state
    game.newGame()
    startGame(config)
  }

  return (
    <div className="host">
      <header className="host__bar">
        <h1>{GAME_TITLE}</h1>
        <label className="host__theme">
          Board theme
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemeId)}
          >
            {Object.values(Theme).map((id) => (
              <option key={id} value={id}>
                {THEME_LABELS[id]}
              </option>
            ))}
          </select>
        </label>
        <a className="button" href={routeHref(Route.LIBRARY)}>
          Question sets
        </a>
        <a className="button" href={routeHref(Route.SETTINGS)}>
          Settings
        </a>
        <button type="button" className="button" onClick={openBoard}>
          {OPEN_BOARD}
        </button>
        <button
          type="button"
          className="button"
          onClick={game.undo}
          disabled={!game.canUndo}
          title="Ctrl+Z"
          aria-keyshortcuts="Control+Z Meta+Z"
        >
          Undo
        </button>
        <button
          type="button"
          className="button"
          onClick={game.redo}
          disabled={!game.canRedo}
          title="Ctrl+Shift+Z or Ctrl+Y"
          aria-keyshortcuts="Control+Shift+Z Control+Y Meta+Shift+Z"
        >
          Redo
        </button>
        {!notStarted &&
          (confirmingNewGame ? (
            <span className="host__confirm">
              <button
                type="button"
                className="button button--danger"
                onClick={() => {
                  game.newGame()
                  // A new game: its own room, leaving this one's phones behind
                  // (D50). Play again and an undone start keep the room.
                  buzzers.newRoom()
                  setConfirmingFor(null)
                }}
              >
                Yes, end this game
              </button>
              <button
                ref={cancelRef}
                type="button"
                className="button"
                onClick={() => {
                  returnFocusToNewGame.current = true
                  setConfirmingFor(null)
                }}
              >
                Cancel
              </button>
            </span>
          ) : (
            <button
              ref={newGameRef}
              type="button"
              className="button"
              onClick={() => setConfirmingFor(game.history)}
            >
              New game
            </button>
          ))}
      </header>

      <main className="host__main">
        {beforePlay ? (
          <ReadyList checks={checks} />
        ) : (
          <TvWarning checks={checks} />
        )}
        {notStarted ? (
          <GameSetup
            ownPacks={library.packs}
            pack={chosen}
            onPackChange={setPackId}
            onStart={startGame}
            error={game.error ?? library.error}
          />
        ) : (
          <>
            {game.error && (
              <p className="host__error" role="alert">
                {game.error}
              </p>
            )}
            {state.bonus ? (
              <HostBonus state={state} dispatch={game.dispatch} judge={judge} />
            ) : (
              <HostGame
                state={state}
                upcoming={nextQuestion(pack, state)}
                bonusQuestions={bonusQuestions}
                dispatch={game.dispatch}
                judge={judge}
              />
            )}
            {!state.bonus && (
              <BuzzerPanel
                buzzers={buzzers}
                names={state.config.teamNames}
                open={beforePlay}
              />
            )}
            {canPlayAgain && (
              <PlayAgain
                ownPacks={library.packs}
                pack={chosen}
                onPackChange={setPackId}
                rounds={state.config.multipliers.length}
                onPlay={playAgain}
                onGenerated={(generated) => {
                  library.savePack(generated)
                  setPackId(generated.id)
                }}
                // After the bonus round, or with none to play, it's what's next,
                // once the last answers are up.
                primary={
                  (bonusDone || bonusQuestions === null) &&
                  !canApply(state, { type: GameEventType.REVEAL_REST })
                }
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}
