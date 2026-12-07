import { useState } from 'react'
import { routeHref, Route } from '../../app/useHashRoute'
import { blankPack, duplicatePack } from '../../surveys/library'
import { SAMPLE_PACKS } from '../../surveys/samples'
import type { SurveyPack } from '../../surveys/types'
import { useLibrary } from '../../surveys/useLibrary'
import { packProblems, packTitle } from '../../surveys/validation'
import { PackEditor } from './PackEditor'
import '../host/host.css'
import './library.css'

const now = () => new Date().toISOString()
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The question set library: the samples, your own sets, and the set editor. */
export function LibraryPage() {
  const library = useLibrary(localStorage)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const editing = library.packs.find((p) => p.id === editingId) ?? null

  const open = (pack: SurveyPack) => {
    library.savePack(pack)
    setEditingId(pack.id)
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
            </div>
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
