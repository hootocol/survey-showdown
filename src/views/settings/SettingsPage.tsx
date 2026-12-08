import type Anthropic from '@anthropic-ai/sdk'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { routeHref, Route } from '../../app/useHashRoute'
import { createClaude } from '../../ai/client'
import { aiErrorMessage } from '../../ai/errors'
import { CLAUDE_MODEL } from '../../ai/ask'
import { useClaude } from '../../ai/useClaude'
import { MicCheck } from './MicCheck'
import '../host/host.css'
import './settings.css'

type Result = { ok: true } | { ok: false; message: string } | null

const STORAGE_BLOCKED =
  "The key couldn't be saved: this browser's storage is blocked."
const NOTHING_TO_SAVE = 'Paste your API key into the box first.'

/** Settings: the Anthropic API key that lets Claude write question sets. */
export function SettingsPage({
  makeClaude = createClaude,
}: {
  /** For tests: a stand-in for the real client. */
  makeClaude?: (apiKey: string) => Anthropic
}) {
  const { claude, keyEnding, saveKey, clearKey } = useClaude(
    localStorage,
    makeClaude,
  )
  const [draft, setDraft] = useState('')
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<Result>(null)

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (draft.trim() === '') {
      setResult({ ok: false, message: NOTHING_TO_SAVE })
      return
    }
    try {
      saveKey(draft)
      setDraft('')
      setResult(null)
    } catch {
      setResult({ ok: false, message: STORAGE_BLOCKED })
    }
  }

  const test = async () => {
    if (!claude) return
    setTesting(true)
    setResult(null)
    try {
      await claude.models.retrieve(CLAUDE_MODEL)
      setResult({ ok: true })
    } catch (e) {
      setResult({ ok: false, message: aiErrorMessage(e) })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="host settings">
      <header className="host__bar">
        <h1>Settings</h1>
        <a className="button" href={routeHref(Route.HOST)}>
          Back to the game
        </a>
      </header>
      <main className="host__main">
        <section className="settings__section">
          <h2>Claude</h2>
          <p className="host__note">
            Claude writes your question sets. It needs an Anthropic API key,
            from{' '}
            <a
              href="https://console.anthropic.com/"
              target="_blank"
              rel="noreferrer"
            >
              console.anthropic.com
            </a>
            . The key is kept in this browser on this computer only, and is sent
            only to Anthropic.
          </p>
          <p>
            {keyEnding
              ? `A key ending in ${keyEnding} is saved.`
              : 'No API key saved.'}
          </p>
          <form className="settings__key" onSubmit={save}>
            <label>
              Anthropic API key
              <input
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  keyEnding ? 'Paste a new key to replace it' : 'sk-ant-…'
                }
              />
            </label>
            <button type="submit" className="button button--primary">
              Save key
            </button>
          </form>
          {keyEnding && (
            <div className="actions">
              <button
                type="button"
                className="button"
                onClick={test}
                disabled={testing}
              >
                {testing ? 'Testing…' : 'Test key'}
              </button>
              <button
                type="button"
                className="button button--danger"
                onClick={() => {
                  clearKey()
                  setResult(null)
                }}
              >
                Clear key
              </button>
            </div>
          )}
          {result?.ok && (
            <p className="host__status" role="status">
              The key works.
            </p>
          )}
          {result && !result.ok && (
            <p className="host__error" role="alert">
              {result.message}
            </p>
          )}
        </section>
        <section className="settings__section">
          <h2>Mic check</h2>
          <p className="host__note">
            For a face-off with two mics (one per player), like a two-mic DJI
            receiver in stereo mode. This checks your room, not the players:
            that Chrome gets the two mics on separate channels, and that each
            mic picks up little enough of the other player to tell who spoke
            first. Put the mics where the players will stand, then record each
            in turn.
          </p>
          <MicCheck />
        </section>
      </main>
    </div>
  )
}
