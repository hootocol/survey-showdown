import type Anthropic from '@anthropic-ai/sdk'
import { lazy, Suspense, useId, useState } from 'react'
import type { ComponentType } from 'react'
import type { SurveyPack } from '../../surveys/types'
import { CLAUDE_LOAD_FAILED } from './mic'
import { packFitProblem } from './packFit'
import { PackPicker } from './PackPicker'

interface NewSetFormProps {
  onGenerated: (pack: SurveyPack) => void
  claude?: Anthropic | null
}

/** Says so when Claude's code can't be fetched (offline, say). */
function NewSetUnavailable() {
  return (
    <p className="host__error" role="alert">
      {CLAUDE_LOAD_FAILED}
    </p>
  )
}

const LOADING = 'Loading…'

// Fetched when first asked for: it brings the Claude SDK (see App.tsx).
const NewSetForm = lazy<ComponentType<NewSetFormProps>>(() =>
  import('../library/NewSetForm').catch(() => ({ default: NewSetUnavailable })),
)

/**
 * After a game (D44): the next game with the same families and settings, on
 * the set the host picks here, or one Claude writes for it.
 */
export function PlayAgain({
  ownPacks,
  pack,
  onPackChange,
  rounds,
  onPlay,
  onGenerated,
  primary,
  claude,
}: {
  ownPacks: SurveyPack[]
  /** The set the next game would play. */
  pack: SurveyPack
  onPackChange: (packId: string) => void
  /** How many rounds the game is set up for. */
  rounds: number
  onPlay: () => void
  /** A set Claude wrote: to save and pick. */
  onGenerated: (pack: SurveyPack) => void
  /** Whether playing again is the host's next step. */
  primary: boolean
  /** For tests: a stand-in client, or null for none. */
  claude?: Anthropic | null
}) {
  // Why the set couldn't be played, while that set is still the one picked.
  const [refused, setRefused] = useState<{
    packId: string
    problem: string
  } | null>(null)
  const problem = refused?.packId === pack.id ? refused.problem : null
  const [writing, setWriting] = useState(false)
  const titleId = useId()

  const play = () => {
    const misfit = packFitProblem(pack, rounds)
    setRefused(misfit ? { packId: pack.id, problem: misfit } : null)
    if (!misfit) onPlay()
  }

  return (
    <section className="play-again" aria-labelledby={titleId}>
      <h2 id={titleId}>Play again</h2>
      <p className="host__note">
        Same families and settings. Pick the question set for the next game.
      </p>
      <div className="play-again__row">
        <PackPicker
          ownPacks={ownPacks}
          pack={pack}
          onPackChange={onPackChange}
        />
        <button
          type="button"
          className={primary ? 'button button--primary' : 'button'}
          onClick={play}
        >
          Play again
        </button>
      </div>
      {problem && (
        <p className="host__error" role="alert">
          {problem}
        </p>
      )}
      {writing ? (
        <Suspense fallback={<p className="host__note">{LOADING}</p>}>
          <NewSetForm onGenerated={onGenerated} claude={claude} />
        </Suspense>
      ) : (
        <button
          type="button"
          className="button"
          onClick={() => setWriting(true)}
        >
          Have Claude write a new set
        </button>
      )}
    </section>
  )
}
