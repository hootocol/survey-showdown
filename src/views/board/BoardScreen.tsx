import { isBoardInPlay } from '../../engine/engine'
import type { BoardView } from '../../engine/boardView'
import type { TeamId } from '../../engine/types'
import { Team } from '../../engine/types'
import { DEFAULT_THEME, Theme } from '../../settings/theme'
import type { BoardSnapshot } from '../../sync/boardSync'
import { BoardPanel } from './BoardPanel'
import { HolidayDecor, PanelIcons } from './HolidayDecor'
import { Marquee } from './Marquee'
import './board.css'

interface BoardScreenProps {
  snapshot: BoardSnapshot | null
}

/** The TV board. Pure: draws whatever snapshot the host last sent. */
export function BoardScreen({ snapshot }: BoardScreenProps) {
  const theme = snapshot?.theme ?? DEFAULT_THEME
  const view = snapshot?.view
  const holiday = theme === Theme.HOLIDAY
  const inRound = view !== undefined && view.roundNumber !== null

  return (
    <div className={`stage stage--${theme}`}>
      <div className="stage__frame">
        {holiday && <HolidayDecor />}
        <aside className="stage__side stage__side--left">
          {holiday && <PanelIcons />}
          {view && <FamilyPanel view={view} team={Team.A} />}
        </aside>
        <main className="stage__center">
          {inRound ? (
            <BoardPanel view={view} />
          ) : (
            <Marquee holiday={holiday}>
              {!snapshot && (
                <p className="marquee__note">
                  Waiting for the host… open this window from the host console.
                </p>
              )}
            </Marquee>
          )}
        </main>
        <aside className="stage__side stage__side--right">
          {holiday && <PanelIcons />}
          {view && <FamilyPanel view={view} team={Team.B} />}
        </aside>
        <div className="stage__floor" aria-hidden="true" />
      </div>
    </div>
  )
}

function FamilyPanel({ view, team }: { view: BoardView; team: TeamId }) {
  const playing =
    view.controllingTeam === team && isBoardInPlay(view.roundPhase)
  const winner = view.winner === team
  return (
    <div
      className={`family ${playing ? 'family--playing' : ''} ${winner ? 'family--winner' : ''}`}
    >
      <span className="family__name">{view.teamNames[team]}</span>
      <span className="family__score">{view.scores[team]}</span>
      {winner && <span className="family__badge">Winners!</span>}
    </div>
  )
}
