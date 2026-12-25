import type Anthropic from '@anthropic-ai/sdk'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  countProblem,
  generateAnswers,
  generateBonus,
  generateMore,
  GENERATE_LIMITS,
} from '../../ai/generate'
import { BONUS_QUESTIONS } from '../../engine/types'
import type { SurveyPack, SurveyQuestion } from '../../surveys/types'
import {
  packNotes,
  packProblems,
  questionProblems,
} from '../../surveys/validation'
import { QuestionEditor } from './QuestionEditor'
import { plural, useClaudeTask } from './claudeTask'
import { CountInput, TaskStatus } from './TaskControls'

const MORE = GENERATE_LIMITS.MORE

interface PackEditorProps {
  pack: SurveyPack
  /** Null without an API key: nothing new can be generated. */
  claude: Anthropic | null
  /** Every change is saved straight away. */
  onChange: (pack: SurveyPack) => void
  onDone: () => void
}

/** A question set: its title and description, its questions and bonus questions. */
export function PackEditor({
  pack,
  claude,
  onChange,
  onDone,
}: PackEditorProps) {
  // One question is open for editing at a time.
  const [openId, setOpenId] = useState<string | null>(null)
  const task = useClaudeTask()
  const [moreCount, setMoreCount] = useState<number>(MORE.start)
  const [ownQuestion, setOwnQuestion] = useState('')
  // The set as it is now: Claude's questions land after any edits made meanwhile.
  const latest = useRef(pack)
  useEffect(() => {
    latest.current = pack
  }, [pack])
  const unavailable = !claude || task.busy
  const bonusCount = pack.bonusQuestions?.length ?? 0

  const addMore = () => {
    if (!claude) return
    const problem = countProblem(moreCount, MORE, 'more questions')
    if (problem) {
      task.refuse(problem)
      return
    }
    void task.run(async () => {
      const added = await generateMore(claude, latest.current, moreCount)
      onChange({
        ...latest.current,
        questions: [...latest.current.questions, ...added],
      })
      return `Claude added ${plural(added.length, 'question')}.`
    })
  }

  /** The host's own question (Mode B): Claude writes the answers, then it opens to check. */
  const addOwn = () => {
    if (!claude) return
    if (ownQuestion.trim() === '') {
      task.refuse('Write your question first.')
      return
    }
    void task.run(async () => {
      const question = await generateAnswers(
        claude,
        latest.current,
        ownQuestion,
      )
      onChange({
        ...latest.current,
        questions: [...latest.current.questions, question],
      })
      setOwnQuestion('')
      setOpenId(question.id)
      return `Claude wrote ${plural(question.answers.length, 'answer')} for your question.`
    })
  }

  const newBonus = () => {
    if (!claude) return
    void task.run(async () => {
      const bonusQuestions = await generateBonus(claude, latest.current)
      onChange({ ...latest.current, bonusQuestions })
      return `Claude wrote ${plural(bonusQuestions.length, 'bonus question')}.`
    })
  }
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
        questions={pack.questions}
        onChange={(questions) => onChange({ ...pack, questions })}
        openId={openId}
        onOpen={setOpenId}
      >
        <div className="actions">
          <CountInput
            label="How many more"
            value={moreCount}
            onChange={setMoreCount}
            min={MORE.min}
            max={MORE.max}
            disabled={task.busy}
          />
          <button
            type="button"
            className="button"
            onClick={addMore}
            disabled={unavailable}
          >
            Generate more
          </button>
        </div>
        <div className="actions">
          <label className="library__own">
            Your own question
            <input
              value={ownQuestion}
              onChange={(e) => setOwnQuestion(e.target.value)}
              placeholder="e.g. Name something in a lunchbox"
              disabled={task.busy}
            />
          </label>
          <button
            type="button"
            className="button"
            onClick={addOwn}
            disabled={unavailable}
          >
            Add it, with answers
          </button>
        </div>
      </QuestionList>
      <QuestionList
        heading="Bonus questions"
        hint={`The bonus round uses the ${BONUS_QUESTIONS} people agree on most: few answers and a big top one. Without ${BONUS_QUESTIONS}, it uses questions not played in the game.`}
        itemLabel="Bonus question"
        questions={pack.bonusQuestions ?? []}
        onChange={(bonusQuestions) => onChange({ ...pack, bonusQuestions })}
        openId={openId}
        onOpen={setOpenId}
      >
        <div className="actions">
          <button
            type="button"
            className="button"
            onClick={newBonus}
            disabled={unavailable}
          >
            New bonus questions
          </button>
          {bonusCount > 0 && (
            <span className="host__note">
              Replaces the {plural(bonusCount, 'bonus question')} above.
            </span>
          )}
        </div>
      </QuestionList>

      <TaskStatus task={task} />

      <div className="actions">
        <button
          type="button"
          className="button button--primary"
          onClick={onDone}
          // Claude's questions belong in this set: stay until they're in.
          disabled={task.busy}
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
  questions: SurveyQuestion[]
  onChange: (questions: SurveyQuestion[]) => void
  openId: string | null
  onOpen: (id: string | null) => void
  /** Ways to get more questions, under the list (each row an `.actions`). */
  children: ReactNode
}

function QuestionList({
  heading,
  hint,
  itemLabel,
  questions,
  onChange,
  openId,
  onOpen,
  children,
}: QuestionListProps) {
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
      {children}
    </section>
  )
}
