import { GAME_TITLE } from '../../app/brand'
import { turnRole } from '../../engine/engine'
import { TURN_LABELS } from '../turnLabels'
import type { BoardView } from '../../engine/boardView'
import type { TeamId } from '../../engine/types'
import { GamePhase, Team } from '../../engine/types'
import { BuzzerWords } from '../../buzzers/buzzerWords'
import { QrCode } from '../QrCode'
import { DEFAULT_THEME } from '../../settings/theme'
import type { BoardSnapshot } from '../../sync/boardSync'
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

/** A family's panel lit up as its phone buzzes in first (D50). */
export interface BuzzFlash {
  team: TeamId
  /** Changes with every flash, so a repeat plays its animation again. */
  id: number
}

/** The TV's words for the phone buzzers (D50); the host's buttons always work too. */
export const BUZZER_INVITE =
  'Phone buzzers: scan this with one phone per family'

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
  buzzFlash?: BuzzFlash | null
  onBuzzFlashEnd?: () => void
}

/** The TV board. Pure: draws whatever snapshot the host last sent. */
export function BoardScreen({
  snapshot,
  strikeFlash = null,
  onStrikeFlashEnd,
  roundCard = null,
  onRoundCardEnd,
  clockSeconds = null,
  buzzFlash = null,
  onBuzzFlashEnd,
}: BoardScreenProps) {
  const theme = snapshot?.theme ?? DEFAULT_THEME
  const view = snapshot?.view
  // The dressed stages fill the top of the screen; Classic puts the title there.
  const art = THEME_ART[theme]
  const sideIcons = art && <art.Icons />
  const inRound = view !== undefined && view.roundNumber !== null
  // The code to scan shows until the first round starts (D50).
  const buzzers = snapshot?.buzzers ?? null
  const joinUrl =
    view?.gamePhase === GamePhase.IN_PROGRESS && !inRound
      ? (buzzers?.joinUrl ?? null)
      : null
  const panel = (team: TeamId) =>
    view && (
      <FamilyPanel
        view={view}
        team={team}
        phoneReady={joinUrl !== null && (buzzers?.phones[team] ?? 0) > 0}
        flash={buzzFlash?.team === team ? buzzFlash.id : null}
        onFlashEnd={onBuzzFlashEnd}
      />
    )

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
          {panel(Team.A)}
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
              {joinUrl && (
                <div className="buzzer-join">
                  <QrCode text={joinUrl} label={BuzzerWords.JOIN_CODE} />
                  <p className="buzzer-join__note">{BUZZER_INVITE}</p>
                </div>
              )}
            </Marquee>
          )}
        </main>
        <aside className="stage__side stage__side--right">
          {sideIcons}
          {panel(Team.B)}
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

function FamilyPanel({
  view,
  team,
  phoneReady = false,
  flash = null,
  onFlashEnd,
}: {
  view: BoardView
  team: TeamId
  /** Before the first round: this family's phone buzzer has joined (D50). */
  phoneReady?: boolean
  /** Its phone just buzzed in first: the panel flashes (D50). */
  flash?: number | null
  onFlashEnd?: () => void
}) {
  const role = turnRole(view, team)
  const turnLabel = role && TURN_LABELS[role]
  const winner = view.winner === team
  return (
    <div
      className={`family ${role ? `family--${role}` : ''} ${winner ? 'family--winner' : ''} ${flash !== null ? 'family--buzzed' : ''}`}
    >
      {flash !== null && (
        <span
          key={flash}
          className="family__flash"
          aria-hidden="true"
          onAnimationEnd={onFlashEnd}
        />
      )}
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
      {phoneReady && (
        <span className="family__phone">{BuzzerWords.PHONE_READY}</span>
      )}
      <Score score={view.scores[team]} />
      {winner && <span className="family__badge">Winners!</span>}
    </div>
  )
}
