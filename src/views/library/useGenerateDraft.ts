import { useState } from 'react'
import { GENERATE_LIMITS } from '../../ai/generate'

/**
 * What the host has typed into the form. Kept by the page, not the form, so a
 * failed request can be tried again after the form was away (the library's
 * editor open meanwhile).
 */
export function useGenerateDraft() {
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState<number>(GENERATE_LIMITS.SET.start)
  return { topic, setTopic, count, setCount }
}
