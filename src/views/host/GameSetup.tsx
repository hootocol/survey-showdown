import { useState } from 'react'
import { isMemberList } from '../../engine/engine'
import type { FormEvent } from 'react'
import type { GameConfig } from '../../engine/types'
import { DEFAULT_CONFIG, MAX_TEAM_MEMBERS } from '../../engine/types'
import { SAMPLE_PACKS } from '../../surveys/samples'
import type { SurveyPack } from '../../surveys/types'
import {
  MIN_PLAYABLE_QUESTIONS,
  packTitle,
  playablePack,
} from '../../surveys/validation'

interface GameSetupProps {
  /** Your own sets (made by Claude, or copied), listed after the samples. */
  ownPacks: SurveyPack[]
  /** The chosen set. Only its complete questions are played. */
  pack: SurveyPack
  onPackChange: (packId: string) => void
  onStart: (config: GameConfig) => void
  error: string | null
}

const playableCount = (pack: SurveyPack) => playablePack(pack).questions.length

function PackOption({ pack }: { pack: SurveyPack }) {
  const ready = playableCount(pack) >= MIN_PLAYABLE_QUESTIONS
  return (
    <option value={pack.id}>
      {packTitle(pack)}
      {ready ? '' : ' (not ready)'}
    </option>
  )
}

const TARGET_HELP = 'Points to win must be a number above zero'
export const MEMBERS_HELP = `Each family can name up to ${MAX_TEAM_MEMBERS} people, each one once`

/** "Ann, Al ,Amy," → ['Ann', 'Al', 'Amy']; null if too many or one twice. */
function parseMembers(text: string): string[] | null {
  const names = text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  return isMemberList(names) ? names : null
}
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

/** A family's members, captain first (D34): optional. */
function MembersField({
  id,
  family,
  value,
  onChange,
}: {
  id: string
  family: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="setup__field">
      <label htmlFor={id}>{family} members</label>
      <input
        id={id}
        value={value}
        placeholder="Captain first: Ann, Al, Amy"
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-help`}
      />
      <small id={`${id}-help`}>
        Optional. In line order, separated by commas: the game says who's up.
      </small>
    </div>
  )
}

export function GameSetup({
  ownPacks,
  pack,
  onPackChange,
  onStart,
  error,
}: GameSetupProps) {
  // The rounds plus one sudden-death round must fit in the set's complete questions.
  const questionCount = playableCount(pack)
  const [familyA, setFamilyA] = useState(DEFAULT_CONFIG.teamNames.A)
  const [familyB, setFamilyB] = useState(DEFAULT_CONFIG.teamNames.B)
  const [membersA, setMembersA] = useState('')
  const [membersB, setMembersB] = useState('')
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
    const teamMembers = { A: parseMembers(membersA), B: parseMembers(membersB) }
    if (teamMembers.A === null || teamMembers.B === null) {
      setFormError(MEMBERS_HELP)
      return
    }
    const bonus = [bonusTarget, firstSeconds, secondSeconds].map(positiveNumber)
    const [goal, first, second] = bonus
    if (goal === null || first === null || second === null) {
      setFormError(BONUS_HELP)
      return
    }
    if (questionCount < MIN_PLAYABLE_QUESTIONS) {
      setFormError(
        `"${packTitle(pack)}" needs at least ${MIN_PLAYABLE_QUESTIONS} complete questions. Finish it under Question sets.`,
      )
      return
    }
    if (parsed.length >= questionCount) {
      setFormError(
        `This question set has ${questionCount} complete questions, so use at most ${questionCount - 1} rounds (one is kept for a sudden-death tie-break).`,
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
      teamMembers: { A: teamMembers.A, B: teamMembers.B },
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
        <MembersField
          id="members-a"
          family={familyA.trim() || DEFAULT_CONFIG.teamNames.A}
          value={membersA}
          onChange={setMembersA}
        />
        <MembersField
          id="members-b"
          family={familyB.trim() || DEFAULT_CONFIG.teamNames.B}
          value={membersB}
          onChange={setMembersB}
        />
        <label>
          Question set
          <select
            value={pack.id}
            onChange={(e) => onPackChange(e.target.value)}
          >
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
          Player 1's bonus seconds
          <input
            type="number"
            min={1}
            value={firstSeconds}
            onChange={(e) => setFirstSeconds(e.target.value)}
          />
        </label>
        <label>
          Player 2's bonus seconds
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
