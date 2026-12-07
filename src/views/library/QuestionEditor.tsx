import { useState } from 'react'
import { blankAnswer } from '../../surveys/library'
import type { SurveyAnswer, SurveyQuestion } from '../../surveys/types'
import { MAX_ANSWERS } from '../../surveys/types'
import { MIN_POINTS, pointsTotal } from '../../surveys/validation'

interface QuestionEditorProps {
  question: SurveyQuestion
  /** What still stops the question being played (from `questionProblems`). */
  problems: string[]
  onChange: (question: SurveyQuestion) => void
  onDone: () => void
}

/** Typed points; empty or too big to store (1e400) counts as none yet. */
function typedPoints(text: string): number {
  const n = Number(text)
  return text === '' || !Number.isFinite(n) ? 0 : n
}

/** One question: its words, then a row per answer (words, points, other wordings). */
export function QuestionEditor({
  question,
  problems,
  onChange,
  onDone,
}: QuestionEditorProps) {
  const { answers } = question
  const total = pointsTotal(answers)
  const setAnswers = (next: SurveyAnswer[]) =>
    onChange({ ...question, answers: next })
  const changeAnswer = (id: string, change: Partial<SurveyAnswer>) =>
    setAnswers(answers.map((a) => (a.id === id ? { ...a, ...change } : a)))

  return (
    <div className="question-editor">
      <label className="question-editor__text">
        Question
        <input
          value={question.text}
          onChange={(e) => onChange({ ...question, text: e.target.value })}
          placeholder="Name something…"
        />
      </label>

      <div className="question-editor__answers">
        <span className="question-editor__head">Answer</span>
        <span className="question-editor__head">Points</span>
        <span className="question-editor__head">Other wordings</span>
        <span />
        {answers.map((answer, i) => {
          const n = i + 1
          return (
            <div className="question-editor__row" key={answer.id}>
              <input
                aria-label={`Answer ${n}`}
                value={answer.text}
                onChange={(e) =>
                  changeAnswer(answer.id, { text: e.target.value })
                }
              />
              <input
                aria-label={`Answer ${n} points`}
                type="number"
                min={MIN_POINTS}
                step={1}
                inputMode="numeric"
                // A new answer has no points yet: show it empty, not "0".
                value={answer.points === 0 ? '' : String(answer.points)}
                onChange={(e) =>
                  changeAnswer(answer.id, {
                    points: typedPoints(e.target.value),
                  })
                }
              />
              <AliasInput
                label={`Answer ${n} other wordings`}
                aliases={answer.aliases}
                onChange={(aliases) => changeAnswer(answer.id, { aliases })}
              />
              <button
                type="button"
                className="button question-editor__remove"
                aria-label={`Remove answer ${n}`}
                onClick={() =>
                  setAnswers(answers.filter((a) => a.id !== answer.id))
                }
              >
                ✕
              </button>
            </div>
          )
        })}
      </div>

      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={answers.length >= MAX_ANSWERS}
          onClick={() => setAnswers([...answers, blankAnswer()])}
        >
          Add answer
        </button>
        <span className="question-editor__total">
          {total} of {question.surveyed} people
        </span>
      </div>

      {problems.length > 0 && (
        <ul className="library__problems">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      <div className="actions">
        <button
          type="button"
          className="button button--primary"
          onClick={onDone}
        >
          Done with this question
        </button>
      </div>
    </div>
  )
}

/**
 * Other wordings, typed as a comma-separated list. The typed text is kept as is
 * (a trailing comma or space survives) while the list is saved on every change.
 */
function AliasInput({
  label,
  aliases,
  onChange,
}: {
  label: string
  aliases: string[]
  onChange: (aliases: string[]) => void
}) {
  const [text, setText] = useState(() => aliases.join(', '))
  return (
    <input
      aria-label={label}
      value={text}
      placeholder="optional, comma separated"
      onChange={(e) => {
        setText(e.target.value)
        onChange(
          e.target.value
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean),
        )
      }}
    />
  )
}
