import { GAME_TITLE } from '../../app/brand'
import { turnRole } from '../../engine/engine'
import { TURN_LABELS } from '../turnLabels'
import type { BoardView } from '../../engine/boardView'
import type { TeamId } from '../../engine/types'
import { Team } from '../../engine/types'
import { DEFAULT_THEME } from '../../settings/theme'
import type { BoardSnapshot, MicLockView } from '../../sync/boardSync'
import { BoardPanel } from './BoardPanel'
import { BonusPanel } from './BonusPanel'
import { Marquee } from './Marquee'
import type { RoundTitle } from './roundTitle'
import { THEME_ART } from './themeArt'
import { useCountUp } from './useCountUp'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/bungee/400.css'
import '@fontsource/bungee-inline/400.css'
import './board.css'

/** Big ✕ marks flashed over the board after a wrong answer. */
export interface StrikeFlash {
  marks: number
  /** Changes with every flash, so a repeat plays its animation again. */
  id: number
}

/** A round's title card, shown over the board as the round opens. */
export interface RoundCard extends RoundTitle {
  /** Changes with every card, so a repeat plays its animation again. */
  id: number
}

interface BoardScreenProps {
  snapshot: BoardSnapshot | null
  strikeFlash?: StrikeFlash | null
  onStrikeFlashEnd?: () => void
  roundCard?: RoundCard | null
  onRoundCardEnd?: () => void
  /** Seconds left on the bonus round's running clock; null when stopped. */
  clockSeconds?: number | null
}

/** The TV board. Pure: draws whatever snapshot the host last sent. */
export function BoardScreen({
  snapshot,
  strikeFlash = null,
  onStrikeFlashEnd,
  roundCard = null,
  onRoundCardEnd,
  clockSeconds = null,
}: BoardScreenProps) {
  const theme = snapshot?.theme ?? DEFAULT_THEME
  const mics = snapshot?.mics ?? null
  // The face-off question waits for the first pair's mics (D47).
  const view =
    snapshot && mics?.holdQuestion
      ? { ...snapshot.view, questionText: null }
      : snapshot?.view
  // The dressed stages fill the top of the screen; Classic puts the title there.
  const art = THEME_ART[theme]
  const sideIcons = art && <art.Icons />
  const inRound = view !== undefined && view.roundNumber !== null

  return (
    <div className={`stage stage--${theme}`}>
      <div className="stage__frame">
        {art && <art.Decor />}
        {!art && inRound && (
          <p className="stage__wordmark" aria-hidden="true">
            {GAME_TITLE}
          </p>
        )}
        <aside className="stage__side stage__side--left">
          {sideIcons}
          {view && <FamilyPanel view={view} team={Team.A} mics={mics} />}
        </aside>
        <main className="stage__center">
          {inRound && view.bonus ? (
            <BonusPanel bonus={view.bonus} clockSeconds={clockSeconds} />
          ) : inRound ? (
            <BoardPanel view={view} />
          ) : (
            <Marquee theme={theme}>
              {!snapshot && (
                <p className="marquee__note">
                  Waiting for the host… open this window from the host console.
                </p>
              )}
            </Marquee>
          )}
        </main>
        <aside className="stage__side stage__side--right">
          {sideIcons}
          {view && <FamilyPanel view={view} team={Team.B} mics={mics} />}
        </aside>
        <div className="stage__floor" aria-hidden="true" />
        {roundCard && (
          <div
            key={roundCard.id}
            className="round-card"
            data-testid="round-card"
            role="status"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) onRoundCardEnd?.()
            }}
          >
            <p className="round-card__title">{roundCard.title}</p>
            {roundCard.detail && (
              <p className="round-card__detail">{roundCard.detail}</p>
            )}
          </div>
        )}
        {strikeFlash && (
          <div
            key={strikeFlash.id}
            className="strike-flash"
            data-testid="strike-flash"
            aria-hidden="true"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) onStrikeFlashEnd?.()
            }}
          >
            {Array.from({ length: strikeFlash.marks }, (_, i) => (
              <span key={i} className="strike-flash__mark">
                ✕
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** A family's score: it counts up as a won bank arrives (D42). */
function Score({ score }: { score: number }) {
  const { shown, settled } = useCountUp(score)
  // Keyed by the score it settles on, so it pops once, when it gets there.
  return (
    <span key={settled} className="family__score">
      {shown}
    </span>
  )
}

/** A face-off player's mic, while the pair locks in (D47). */
function micNote(mics: MicLockView | null, view: BoardView, team: TeamId) {
  if (mics === null) return null
  if (mics.locked.includes(team)) return 'Mic locked in'
  if (mics.waitingFor === team) return `Say “${view.teamNames[team]}”`
  return null
}

function FamilyPanel({
  view,
  team,
  mics,
}: {
  view: BoardView
  team: TeamId
  mics: MicLockView | null
}) {
  const role = turnRole(view, team)
  const mic = micNote(mics, view, team)
  const turnLabel = role && TURN_LABELS[role]
  const winner = view.winner === team
  return (
    <div
      className={`family ${role ? `family--${role}` : ''} ${winner ? 'family--winner' : ''}`}
    >
      {turnLabel && <span className="family__turn">{turnLabel}</span>}
      <span className="family__name">{view.teamNames[team]}</span>
      {view.up[team] && (
        <span
          className="family__up"
          aria-label={`${view.teamNames[team]}: up now`}
        >
          {view.up[team]}
        </span>
      )}
      {mic && <span className="family__mic">{mic}</span>}
      <Score score={view.scores[team]} />
      {winner && <span className="family__badge">Winners!</span>}
    </div>
  )
}
