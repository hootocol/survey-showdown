import { GAME_TITLE } from '../../app/brand'
import { turnRole } from '../../engine/engine'
import { TURN_LABELS } from '../turnLabels'
import type { BoardView } from '../../engine/boardView'
import type { TeamId } from '../../engine/types'
import { Team } from '../../engine/types'
import { DEFAULT_THEME, Theme } from '../../settings/theme'
import type { BoardSnapshot } from '../../sync/boardSync'
import { BoardPanel } from './BoardPanel'
import { BonusPanel } from './BonusPanel'
import { HarvestDecor, HarvestIcons } from './HarvestDecor'
import { HolidayDecor, PanelIcons } from './HolidayDecor'
import { Marquee } from './Marquee'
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

interface BoardScreenProps {
  snapshot: BoardSnapshot | null
  strikeFlash?: StrikeFlash | null
  onStrikeFlashEnd?: () => void
  /** Seconds left on the bonus round's running clock; null when stopped. */
  clockSeconds?: number | null
}

/** The TV board. Pure: draws whatever snapshot the host last sent. */
export function BoardScreen({
  snapshot,
  strikeFlash = null,
  onStrikeFlashEnd,
  clockSeconds = null,
}: BoardScreenProps) {
  const theme = snapshot?.theme ?? DEFAULT_THEME
  const view = snapshot?.view
  const holiday = theme === Theme.HOLIDAY
  const harvest = theme === Theme.THANKSGIVING
  // The dressed stages fill the top of the screen; Classic puts the title there.
  const dressed = holiday || harvest
  const sideIcons = holiday ? <PanelIcons /> : harvest ? <HarvestIcons /> : null
  const inRound = view !== undefined && view.roundNumber !== null

  return (
    <div className={`stage stage--${theme}`}>
      <div className="stage__frame">
        {holiday && <HolidayDecor />}
        {harvest && <HarvestDecor />}
        {!dressed && inRound && (
          <p className="stage__wordmark" aria-hidden="true">
            {GAME_TITLE}
          </p>
        )}
        <aside className="stage__side stage__side--left">
          {sideIcons}
          {view && <FamilyPanel view={view} team={Team.A} />}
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
          {view && <FamilyPanel view={view} team={Team.B} />}
        </aside>
        <div className="stage__floor" aria-hidden="true" />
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

function FamilyPanel({ view, team }: { view: BoardView; team: TeamId }) {
  const role = turnRole(view, team)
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
      {/* Keyed by score so the number pops each time it changes. */}
      <span key={view.scores[team]} className="family__score">
        {view.scores[team]}
      </span>
      {winner && <span className="family__badge">Winners!</span>}
    </div>
  )
}
