import { useState } from 'react'
import { BONUS_QUESTIONS } from '../../engine/types'
import { blankQuestion } from '../../surveys/library'
import type { SurveyPack, SurveyQuestion } from '../../surveys/types'
import {
  packNotes,
  packProblems,
  questionProblems,
} from '../../surveys/validation'
import { QuestionEditor } from './QuestionEditor'

interface PackEditorProps {
  pack: SurveyPack
  /** Every change is saved straight away. */
  onChange: (pack: SurveyPack) => void
  onDone: () => void
}

/** A question set: its title and description, its questions and bonus questions. */
export function PackEditor({ pack, onChange, onDone }: PackEditorProps) {
  // One question is open for editing at a time.
  const [openId, setOpenId] = useState<string | null>(null)
  const problems = packProblems(pack)
  const notes = packNotes(pack)

  return (
    <section className="library__editor">
      <div className="library__fields">
        <label>
          Title
          <input
            value={pack.title}
            onChange={(e) => onChange({ ...pack, title: e.target.value })}
          />
        </label>
        <label>
          Description
          <input
            value={pack.description ?? ''}
            placeholder="optional"
            onChange={(e) => onChange({ ...pack, description: e.target.value })}
          />
        </label>
      </div>

      {/* Not a live region: it changes with every keystroke in the title. */}
      <div className="host__status">
        {problems.length === 0 ? 'Ready to play.' : 'Not ready to play yet:'}
        {[...problems, ...notes].length > 0 && (
          <ul className="library__problems">
            {[...problems, ...notes].map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </div>

      <QuestionList
        heading="Questions"
        itemLabel="Question"
        addLabel="Add question"
        questions={pack.questions}
        onChange={(questions) => onChange({ ...pack, questions })}
        openId={openId}
        onOpen={setOpenId}
      />
      <QuestionList
        heading="Bonus questions"
        hint={`The bonus round uses ${BONUS_QUESTIONS}. Without ${BONUS_QUESTIONS}, it uses questions not played in the game.`}
        itemLabel="Bonus question"
        addLabel="Add bonus question"
        questions={pack.bonusQuestions ?? []}
        onChange={(bonusQuestions) => onChange({ ...pack, bonusQuestions })}
        openId={openId}
        onOpen={setOpenId}
      />

      <div className="actions">
        <button
          type="button"
          className="button button--primary"
          onClick={onDone}
        >
          Done
        </button>
      </div>
    </section>
  )
}

interface QuestionListProps {
  heading: string
  hint?: string
  /** Names each entry: "Question 3", "Bonus question 1". */
  itemLabel: string
  addLabel: string
  questions: SurveyQuestion[]
  onChange: (questions: SurveyQuestion[]) => void
  openId: string | null
  onOpen: (id: string | null) => void
}

function QuestionList({
  heading,
  hint,
  itemLabel,
  addLabel,
  questions,
  onChange,
  openId,
  onOpen,
}: QuestionListProps) {
  const add = () => {
    const question = blankQuestion()
    onChange([...questions, question])
    onOpen(question.id)
  }

  return (
    <section className="library__section">
      <h3>{heading}</h3>
      {hint && <p className="host__note">{hint}</p>}
      <ol className="library__questions">
        {questions.map((question, i) => {
          const name = `${itemLabel} ${i + 1}`
          const problems = questionProblems(question)
          const replace = (next: SurveyQuestion) =>
            onChange(questions.map((q) => (q.id === question.id ? next : q)))
          return (
            <li key={question.id} aria-label={name}>
              {openId === question.id ? (
                <QuestionEditor
                  question={question}
                  problems={problems}
                  onChange={replace}
                  onDone={() => onOpen(null)}
                />
              ) : (
                <div className="library__question">
                  <span className="library__question-text">
                    {question.text || 'No question yet'}
                  </span>
                  <span>{question.answers.length} answers</span>
                  <span
                    className={
                      problems.length ? 'library__flag' : 'library__ready'
                    }
                  >
                    {problems.length ? 'Needs work' : 'Ready'}
                  </span>
                  <button
                    type="button"
                    className="button"
                    aria-label={`Edit ${name.toLowerCase()}`}
                    onClick={() => onOpen(question.id)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button"
                    aria-label={`Remove ${name.toLowerCase()}`}
                    onClick={() =>
                      onChange(questions.filter((q) => q.id !== question.id))
                    }
                  >
                    Remove
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <button type="button" className="button" onClick={add}>
        {addLabel}
      </button>
    </section>
  )
}
