import { GAME_TITLE } from '../../app/brand'
import { useEffect, useMemo, useRef, useState } from 'react'
import { routeHref, Route } from '../../app/useHashRoute'
import { toBoardView } from '../../engine/boardView'
import type { GameHistory } from '../../engine/history'
import type { GameConfig } from '../../engine/types'
import { GameEventType, GamePhase } from '../../engine/types'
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
import {
  findSamplePack,
  isSamplePackId,
  SAMPLE_PACKS,
} from '../../surveys/samples'
import { useHostSync } from '../../sync/useSync'
import { GameSetup } from './GameSetup'
import { HostBonus } from './HostBonus'
import { HostGame } from './HostGame'
import { useUndoShortcuts } from './useUndoShortcuts'
import './host.css'

const BOARD_WINDOW_NAME = 'survey-showdown-board'

export function HostConsole() {
  const game = useGame(localStorage)
  const [theme, setTheme] = usePersistentChoice<ThemeId>(
    localStorage,
    STORAGE_KEYS.THEME,
    isTheme,
    DEFAULT_THEME,
  )
  const [packId, setPackId] = usePersistentChoice<string>(
    localStorage,
    STORAGE_KEYS.SURVEY_PACK,
    isSamplePackId,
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
  const pack = findSamplePack(packId)
  const { state } = game

  useEffect(() => {
    if (confirmingNewGame) {
      cancelRef.current?.focus()
    } else if (returnFocusToNewGame.current) {
      returnFocusToNewGame.current = false
      newGameRef.current?.focus()
    }
  }, [confirmingNewGame])

  const snapshot = useMemo(
    () => ({ view: toBoardView(state), theme }),
    [state, theme],
  )
  useHostSync(snapshot)
  useUndoShortcuts(game.undo, game.redo)

  const startGame = (config: GameConfig) => {
    if (!game.dispatch({ type: GameEventType.START_GAME, config })) return
    const first = nextQuestion(pack, state)
    if (first)
      game.dispatch({ type: GameEventType.START_ROUND, question: first })
  }

  const openBoard = () =>
    window.open(
      `${window.location.pathname}${routeHref(Route.BOARD)}`,
      BOARD_WINDOW_NAME,
      'popup',
    )

  const notStarted = state.phase === GamePhase.NOT_STARTED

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
        <button type="button" className="button" onClick={openBoard}>
          Open board window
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
        {notStarted ? (
          <GameSetup
            packId={packId}
            questionCount={pack.questions.length}
            onPackChange={(id) => isSamplePackId(id) && setPackId(id)}
            onStart={startGame}
            error={game.error}
          />
        ) : (
          <>
            {game.error && (
              <p className="host__error" role="alert">
                {game.error}
              </p>
            )}
            {state.bonus ? (
              <HostBonus state={state} dispatch={game.dispatch} />
            ) : (
              <HostGame
                state={state}
                upcoming={nextQuestion(pack, state)}
                bonusQuestions={bonusQuestionsFor(pack, state)}
                dispatch={game.dispatch}
              />
            )}
          </>
        )}
      </main>
    </div>
  )
}
