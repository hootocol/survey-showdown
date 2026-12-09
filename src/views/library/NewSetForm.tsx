import type Anthropic from '@anthropic-ai/sdk'
import { useClaude } from '../../ai/useClaude'
import type { SurveyPack } from '../../surveys/types'
import { useClaudeTask } from './claudeTask'
import { GenerateSetForm } from './GenerateSetForm'
import { useGenerateDraft } from './useGenerateDraft'
import { TaskStatus } from './TaskControls'
import './library.css'

/**
 * The generate form on its own, for the host console's Play again (D44). It
 * brings the Claude SDK, so the console loads it only when it's asked for.
 */
export default function NewSetForm({
  onGenerated,
  claude: given,
}: {
  onGenerated: (pack: SurveyPack) => void
  /** For tests: a stand-in client, or null for none. */
  claude?: Anthropic | null
}) {
  const stored = useClaude(localStorage).claude
  const claude = given === undefined ? stored : given
  const task = useClaudeTask()
  const draft = useGenerateDraft()
  return (
    <>
      <TaskStatus task={task} />
      <GenerateSetForm
        claude={claude}
        task={task}
        draft={draft}
        onGenerated={onGenerated}
        heading="h3"
        // Beside Play again, which stays the main step.
        primary={false}
      />
    </>
  )
}
