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

/** The members boxes' shared help. */
const MEMBERS_HELP_ID = 'members-help'

/** One family's name, and its members captain first (D34: optional). */
function FamilyFields({
  number,
  name,
  onNameChange,
  members,
  onMembersChange,
  fallback,
}: {
  number: number
  name: string
  onNameChange: (name: string) => void
  members: string
  onMembersChange: (members: string) => void
  /** The family's name when the box is left empty. */
  fallback: string
}) {
  return (
    <fieldset className="setup__family">
      <legend>Family {number}</legend>
      <label>
        Name
        <input
          aria-label={`Family ${number} name`}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
        />
      </label>
      <label>
        Members
        <input
          aria-label={`${name.trim() || fallback} members`}
          aria-describedby={MEMBERS_HELP_ID}
          value={members}
          placeholder="Ann, Al, Amy"
          onChange={(e) => onMembersChange(e.target.value)}
        />
      </label>
    </fieldset>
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
      <fieldset className="setup__section">
        <legend>Families</legend>
        <div className="setup__families">
          <FamilyFields
            number={1}
            name={familyA}
            onNameChange={setFamilyA}
            members={membersA}
            onMembersChange={setMembersA}
            fallback={DEFAULT_CONFIG.teamNames.A}
          />
          <FamilyFields
            number={2}
            name={familyB}
            onNameChange={setFamilyB}
            members={membersB}
            onMembersChange={setMembersB}
            fallback={DEFAULT_CONFIG.teamNames.B}
          />
        </div>
        <small id={MEMBERS_HELP_ID} className="setup__help">
          Members are optional. List them captain first, separated by commas,
          and the game says who's up.
        </small>
      </fieldset>

      <fieldset className="setup__section">
        <legend>Main game</legend>
        <div className="setup__grid">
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
        </div>
      </fieldset>

      <fieldset className="setup__section">
        <legend>Bonus round</legend>
        <div className="setup__grid setup__grid--three">
          <label>
            Points needed
            <input
              type="number"
              min={1}
              aria-label="Bonus points needed"
              value={bonusTarget}
              onChange={(e) => setBonusTarget(e.target.value)}
            />
          </label>
          <label>
            Seconds for player 1
            <input
              type="number"
              min={1}
              aria-label="Bonus seconds for player 1"
              value={firstSeconds}
              onChange={(e) => setFirstSeconds(e.target.value)}
            />
          </label>
          <label>
            Seconds for player 2
            <input
              type="number"
              min={1}
              aria-label="Bonus seconds for player 2"
              value={secondSeconds}
              onChange={(e) => setSecondSeconds(e.target.value)}
            />
          </label>
        </div>
      </fieldset>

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
