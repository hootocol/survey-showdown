import { TEAMS } from '../../engine/types'
import { MicProblem } from '../../speech/faceoffMics'
import type { LockInProps } from './micLockText'
import { SAME_SOUND_NOTE } from './micLockText'

const CHANNELS = [0, 1] as const

/** A meter's reading: the level over the 60 dB below full scale. */
const meterValue = (level: number) =>
  Math.min(1, Math.max(0, 1 + Math.log10(Math.max(level, 1e-6)) / 3))

/** The face-off pair's two mics: how loud each is, and whose it is (D47). */
export function MicLockIn(props: LockInProps & { onSkip: () => void }) {
  const { lock, levels, names, onSkip } = props
  const locked = lock?.waitingFor === null
  return (
    <section className="mic-lock" aria-label="Face-off mics">
      {CHANNELS.map((channel) => {
        const owner = TEAMS.find((t) => lock?.channels[t] === channel)
        const label = `Mic ${channel + 1}`
        return (
          <div key={channel} className="mic-lock__mic">
            <span className="mic-lock__label">{label}</span>
            <meter
              className="mic-lock__meter"
              aria-label={`${label} level`}
              min={0}
              max={1}
              value={meterValue(levels[channel])}
            />
            <span className="mic-lock__owner">
              {owner ? `${names[owner]}: locked in` : 'Not locked'}
            </span>
          </div>
        )
      })}
      {!locked && (
        <button type="button" className="button" onClick={onSkip}>
          Skip the lock-in
        </button>
      )}
      {/* During the lock-in it's the prompt; after, the mics can still merge. */}
      {locked && !lock.ready && (
        <p className="host__note">
          Both mics locked in. Once it's quiet, the first mic to talk answers
          first.
        </p>
      )}
      {locked && lock.problem === MicProblem.SAME_SOUND && (
        <p className="host__error" role="alert">
          {SAME_SOUND_NOTE}
        </p>
      )}
    </section>
  )
}
