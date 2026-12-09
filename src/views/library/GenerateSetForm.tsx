import type Anthropic from '@anthropic-ai/sdk'
import type { FormEvent } from 'react'
import { countProblem, generateSet, GENERATE_LIMITS } from '../../ai/generate'
import { routeHref, Route } from '../../app/useHashRoute'
import { now } from '../../surveys/storedPack'
import type { SurveyPack } from '../../surveys/types'
import type { useClaudeTask } from './claudeTask'
import type { useGenerateDraft } from './useGenerateDraft'
import { plural, WRITING } from './claudeTask'
import { CountInput } from './TaskControls'

const SET = GENERATE_LIMITS.SET

/**
 * Has Claude write a question set on a topic (D27), with the host's own key.
 * Used in the library, and when playing again (D44).
 */
export function GenerateSetForm({
  claude,
  task,
  draft,
  onGenerated,
  heading: Heading = 'h2',
  primary = true,
}: {
  claude: Anthropic | null
  /** Runs the request, and tells the host how it went. */
  task: ReturnType<typeof useClaudeTask>
  draft: ReturnType<typeof useGenerateDraft>
  /** The new set, to save. */
  onGenerated: (pack: SurveyPack) => void
  heading?: 'h2' | 'h3'
  /** Whether generating is the page's main step. */
  primary?: boolean
}) {
  const { topic, setTopic, count, setCount } = draft

  const generate = (event: FormEvent) => {
    event.preventDefault()
    if (!claude) return
    const problem = countProblem(count, SET, 'questions')
    if (problem) {
      task.refuse(problem)
      return
    }
    void task.run(async () => {
      const pack = await generateSet(claude, { topic, count }, now())
      onGenerated(pack)
      setTopic('')
      return `Claude wrote ${plural(pack.questions.length, 'question')} and ${plural(pack.bonusQuestions?.length ?? 0, 'bonus question')}.`
    })
  }

  return (
    <form className="library__generate" onSubmit={generate} noValidate>
      <Heading>Generate a question set</Heading>
      {!claude && (
        <p className="host__note">
          Claude writes the question sets. Add your Anthropic API key in{' '}
          <a href={routeHref(Route.SETTINGS)}>Settings</a> first.
        </p>
      )}
      <div className="library__generate-fields">
        <label>
          Topic
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="optional, e.g. a summer camping trip"
            disabled={task.busy}
          />
        </label>
        <CountInput
          label="Questions"
          value={count}
          onChange={setCount}
          min={SET.min}
          max={SET.max}
          disabled={task.busy}
        />
        <button
          type="submit"
          className={`button ${primary ? 'button--primary' : ''}`}
          disabled={!claude || task.busy}
        >
          {task.busy ? WRITING : 'Generate a question set'}
        </button>
      </div>
    </form>
  )
}
