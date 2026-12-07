import type { useClaudeTask } from './claudeTask'
import { WRITING } from './claudeTask'

/**
 * How a request is going. The status region is always on the page, so screen
 * readers announce its changes; a failure is an alert.
 */
export function TaskStatus({
  task,
}: {
  task: Pick<ReturnType<typeof useClaudeTask>, 'busy' | 'done' | 'error'>
}) {
  return (
    <>
      <p className="host__status library__task" role="status">
        {task.busy ? WRITING : task.done}
      </p>
      {task.error && (
        <p className="host__error" role="alert">
          {task.error}
        </p>
      )}
    </>
  )
}

/** A number box for how many questions to ask for (blank while retyped). */
export function CountInput({
  label,
  value,
  onChange,
  min,
  max,
  disabled,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  disabled: boolean
}) {
  return (
    <label className="library__count">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        disabled={disabled}
      />
    </label>
  )
}
