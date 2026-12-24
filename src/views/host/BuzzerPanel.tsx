import type { HostBuzzers } from '../../buzzers/useHostBuzzers'
import type { TeamId } from '../../engine/types'
import { QrCode } from '../QrCode'
import { BuzzerPanelText } from './buzzerPanelText'

/**
 * The host's view of the phone buzzers (D50): the code for each family's phone
 * to scan, and whose phone is in. Optional: the host's own buttons always work.
 */
export function BuzzerPanel({
  buzzers,
  names,
  open,
}: {
  buzzers: HostBuzzers
  names: Record<TeamId, string>
  /** Opened before the first round, when the families scan in. */
  open: boolean
}) {
  const { connected, joinUrl, phones } = buzzers
  return (
    <details className="host__buzzers" open={open}>
      <summary>{BuzzerPanelText.SUMMARY}</summary>
      <p className="host__note">{BuzzerPanelText.FALLBACK}</p>
      {connected ? (
        <div className="host__buzzer-join">
          <QrCode text={joinUrl} label={BuzzerPanelText.CODE} />
          <div>
            <p>{BuzzerPanelText.status(names, phones)}</p>
            <p className="host__note">
              {BuzzerPanelText.LINK}{' '}
              <a href={joinUrl} target="_blank" rel="noreferrer">
                {joinUrl}
              </a>
            </p>
          </div>
        </div>
      ) : (
        <p className="host__note">{BuzzerPanelText.NO_RELAY}</p>
      )}
    </details>
  )
}
