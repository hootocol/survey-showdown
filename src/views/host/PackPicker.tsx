import { SAMPLE_PACKS } from '../../surveys/samples'
import type { SurveyPack } from '../../surveys/types'
import { MIN_PLAYABLE_QUESTIONS, packTitle } from '../../surveys/validation'
import { playableCount } from './packFit'

function PackOption({ pack }: { pack: SurveyPack }) {
  const ready = playableCount(pack) >= MIN_PLAYABLE_QUESTIONS
  return (
    <option value={pack.id}>
      {packTitle(pack)}
      {ready ? '' : ' (not ready)'}
    </option>
  )
}

/** The question set to play: the samples, then the host's own sets. */
export function PackPicker({
  ownPacks,
  pack,
  onPackChange,
}: {
  /** Your own sets (made by Claude, or copied), listed after the samples. */
  ownPacks: SurveyPack[]
  /** The chosen set. Only its complete questions are played. */
  pack: SurveyPack
  onPackChange: (packId: string) => void
}) {
  return (
    <label>
      Question set
      <select value={pack.id} onChange={(e) => onPackChange(e.target.value)}>
        <optgroup label="Samples">
          {SAMPLE_PACKS.map((p) => (
            <PackOption key={p.id} pack={p} />
          ))}
        </optgroup>
        {ownPacks.length > 0 && (
          <optgroup label="Your sets">
            {ownPacks.map((p) => (
              <PackOption key={p.id} pack={p} />
            ))}
          </optgroup>
        )}
      </select>
    </label>
  )
}
