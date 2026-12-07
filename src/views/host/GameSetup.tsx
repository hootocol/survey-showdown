import { useState } from 'react'
import type { FormEvent } from 'react'
import type { GameConfig } from '../../engine/types'
import { DEFAULT_CONFIG } from '../../engine/types'
import { SAMPLE_PACKS } from '../../surveys/samples'

interface GameSetupProps {
  packId: string
  onPackChange: (packId: string) => void
  /** Questions in the chosen pack: the rounds plus one sudden-death round must fit. */
  questionCount: number
  onStart: (config: GameConfig) => void
  error: string | null
}

const TARGET_HELP = 'Points to win must be a number above zero'
const BONUS_HELP = 'Bonus round points and seconds must be numbers above zero'

const positiveNumber = (text: string): number | null => {
  const n = Number(text)
  return text.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null
}
const MULTIPLIER_HELP =
  'Round multipliers must be positive numbers separated by commas, like 1, 1, 2, 3'

/** "1, 1, 2, 3" → [1, 1, 2, 3]; null if any entry isn't a positive number. */
function parseMultipliers(text: string): number[] | null {
  const parts = text.split(/[\s,]+/).filter(Boolean)
  const numbers = parts.map(Number)
  const valid =
    numbers.length > 0 && numbers.every((n) => Number.isFinite(n) && n > 0)
  return valid ? numbers : null
}

export function GameSetup({
  packId,
  questionCount,
  onPackChange,
  onStart,
  error,
}: GameSetupProps) {
  const [familyA, setFamilyA] = useState(DEFAULT_CONFIG.teamNames.A)
  const [familyB, setFamilyB] = useState(DEFAULT_CONFIG.teamNames.B)
  const [targetScore, setTargetScore] = useState(
    String(DEFAULT_CONFIG.targetScore),
  )
  const [multipliers, setMultipliers] = useState(
    DEFAULT_CONFIG.multipliers.join(', '),
  )
  const [stealAddsAnswerPoints, setStealAddsAnswerPoints] = useState(
    DEFAULT_CONFIG.stealAddsAnswerPoints,
  )
  const [bonusTarget, setBonusTarget] = useState(
    String(DEFAULT_CONFIG.bonusTarget),
  )
  const [firstSeconds, setFirstSeconds] = useState(
    String(DEFAULT_CONFIG.bonusSeconds[0]),
  )
  const [secondSeconds, setSecondSeconds] = useState(
    String(DEFAULT_CONFIG.bonusSeconds[1]),
  )
  const [formError, setFormError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const target = positiveNumber(targetScore)
    if (target === null) {
      setFormError(TARGET_HELP)
      return
    }
    const parsed = parseMultipliers(multipliers)
    if (!parsed) {
      setFormError(MULTIPLIER_HELP)
      return
    }
    const bonus = [bonusTarget, firstSeconds, secondSeconds].map(positiveNumber)
    const [goal, first, second] = bonus
    if (goal === null || first === null || second === null) {
      setFormError(BONUS_HELP)
      return
    }
    if (parsed.length >= questionCount) {
      setFormError(
        `This survey pack has ${questionCount} questions, so use at most ${questionCount - 1} rounds (one is kept for a sudden-death tie-break).`,
      )
      return
    }
    setFormError(null)
    onStart({
      ...DEFAULT_CONFIG,
      teamNames: {
        A: familyA.trim() || DEFAULT_CONFIG.teamNames.A,
        B: familyB.trim() || DEFAULT_CONFIG.teamNames.B,
      },
      targetScore: target,
      multipliers: parsed,
      stealAddsAnswerPoints,
      bonusTarget: goal,
      bonusSeconds: [first, second],
    })
  }

  const shownError = formError ?? error

  return (
    <form className="setup" onSubmit={submit}>
      <h2>New game</h2>
      <div className="setup__grid">
        <label>
          Family 1 name
          <input value={familyA} onChange={(e) => setFamilyA(e.target.value)} />
        </label>
        <label>
          Family 2 name
          <input value={familyB} onChange={(e) => setFamilyB(e.target.value)} />
        </label>
        <label>
          Survey pack
          <select value={packId} onChange={(e) => onPackChange(e.target.value)}>
            {SAMPLE_PACKS.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Points to win
          <input
            type="number"
            min={1}
            value={targetScore}
            onChange={(e) => setTargetScore(e.target.value)}
          />
        </label>
        <div className="setup__field">
          <label htmlFor="multipliers">Round multipliers</label>
          <input
            id="multipliers"
            value={multipliers}
            onChange={(e) => setMultipliers(e.target.value)}
            aria-describedby="multiplier-help"
          />
          <small id="multiplier-help">
            One per round. After these, a sudden-death round decides it.
          </small>
        </div>
        <label className="setup__check">
          <input
            type="checkbox"
            checked={stealAddsAnswerPoints}
            onChange={(e) => setStealAddsAnswerPoints(e.target.checked)}
          />
          Steal adds the stolen answer's points
        </label>
        <label>
          Bonus points to win
          <input
            type="number"
            min={1}
            value={bonusTarget}
            onChange={(e) => setBonusTarget(e.target.value)}
          />
        </label>
        <label>
          Player 1 seconds
          <input
            type="number"
            min={1}
            value={firstSeconds}
            onChange={(e) => setFirstSeconds(e.target.value)}
          />
        </label>
        <label>
          Player 2 seconds
          <input
            type="number"
            min={1}
            value={secondSeconds}
            onChange={(e) => setSecondSeconds(e.target.value)}
          />
        </label>
      </div>
      {shownError && (
        <p className="host__error" role="alert">
          {shownError}
        </p>
      )}
      <button type="submit" className="button button--primary">
        Start game
      </button>
    </form>
  )
}
