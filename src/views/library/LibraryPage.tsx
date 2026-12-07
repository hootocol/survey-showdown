import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { routeHref, Route } from '../../app/useHashRoute'
import { blankPack, duplicatePack } from '../../surveys/library'
import {
  MAX_PACK_FILE_BYTES,
  PACK_FILE_TOO_BIG,
  packFileName,
  packFileText,
  PackFileError,
  readPackFile,
} from '../../surveys/packFile'
import { SAMPLE_PACKS } from '../../surveys/samples'
import type { SurveyPack } from '../../surveys/types'
import { useLibrary } from '../../surveys/useLibrary'
import { packProblems, packTitle } from '../../surveys/validation'
import { PackEditor } from './PackEditor'
import '../host/host.css'
import './library.css'

const now = () => new Date().toISOString()
const UNREADABLE_FILE = "That file couldn't be read."
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function downloadPack(pack: SurveyPack) {
  const url = URL.createObjectURL(
    new Blob([packFileText(pack)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = packFileName(pack)
  link.click()
  // Revoked later: revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** The question set library: the samples, your own sets, and the set editor. */
export function LibraryPage() {
  const library = useLibrary(localStorage)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const editing = library.packs.find((p) => p.id === editingId) ?? null

  const open = (pack: SurveyPack) => {
    library.savePack(pack)
    setMessage(null)
    setEditingId(pack.id)
  }

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    const fail = (why: string) => {
      setMessage(null)
      setImportError(why)
    }
    try {
      if (file.size > MAX_PACK_FILE_BYTES) {
        fail(PACK_FILE_TOO_BIG)
        return
      }
      let text: string
      try {
        text = await file.text()
      } catch {
        fail(UNREADABLE_FILE)
        return
      }
      const pack = readPackFile(text)
      library.savePack(pack)
      setImportError(null)
      setMessage(`Imported "${packTitle(pack)}".`)
    } catch (e) {
      if (!(e instanceof PackFileError)) throw e
      fail(e.message)
    } finally {
      input.value = '' // the same file can be picked again
    }
  }

  const entry = (pack: SurveyPack, own: boolean) => {
    const bonus = pack.bonusQuestions?.length ?? 0
    const ready = packProblems(pack).length === 0
    return (
      <li key={pack.id} className="library__set">
        <h3>{packTitle(pack)}</h3>
        <p className="host__note">
          {plural(pack.questions.length, 'question')}
          {bonus > 0 && `, ${plural(bonus, 'bonus question')}`}
          {!ready && (
            <span className="library__flag">Not ready to play yet</span>
          )}
        </p>
        {pack.description && <p className="host__note">{pack.description}</p>}
        <div className="actions">
          {own && (
            <button
              type="button"
              className="button"
              onClick={() => setEditingId(pack.id)}
            >
              Edit
            </button>
          )}
          <button
            type="button"
            className="button"
            onClick={() => open(duplicatePack(pack, now()))}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="button"
            onClick={() => downloadPack(pack)}
          >
            Export
          </button>
          {own &&
            (deletingId === pack.id ? (
              <>
                <button
                  type="button"
                  className="button button--danger"
                  onClick={() => {
                    library.deletePack(pack.id)
                    setDeletingId(null)
                  }}
                >
                  Yes, delete "{packTitle(pack)}"
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => setDeletingId(null)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="button"
                onClick={() => setDeletingId(pack.id)}
              >
                Delete
              </button>
            ))}
        </div>
      </li>
    )
  }

  return (
    <div className="host library">
      <header className="host__bar">
        <h1>Question sets</h1>
        <a className="button" href={routeHref(Route.HOST)}>
          Back to the game
        </a>
      </header>

      <main className="host__main">
        {library.error && (
          <p className="host__error" role="alert">
            {library.error}
          </p>
        )}

        {editing ? (
          <PackEditor
            pack={editing}
            onChange={library.savePack}
            onDone={() => setEditingId(null)}
          />
        ) : (
          <>
            <div className="actions">
              <button
                type="button"
                className="button button--primary"
                onClick={() => open(blankPack(now()))}
              >
                New question set
              </button>
              <label className="button library__import">
                Import a set from a file
                <input
                  type="file"
                  accept=".json,application/json"
                  className="visually-hidden"
                  onChange={importFile}
                />
              </label>
            </div>
            {importError && (
              <p className="host__error" role="alert">
                {importError}
              </p>
            )}
            {message && (
              <p className="host__status" role="status">
                {message}
              </p>
            )}

            <section className="library__section">
              <h2>Your sets</h2>
              {library.packs.length === 0 ? (
                <p className="host__note">No sets of your own yet.</p>
              ) : (
                <ul className="library__sets">
                  {library.packs.map((p) => entry(p, true))}
                </ul>
              )}
            </section>
            <section className="library__section">
              <h2>Samples</h2>
              <p className="host__note">
                These come with the game. Duplicate one to change it.
              </p>
              <ul className="library__sets">
                {SAMPLE_PACKS.map((p) => entry(p, false))}
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
