import { useCallback, useEffect, useState } from 'react'
import { completeSignIn, configured, signIn, signOut } from './lib/auth'
import { loadWaiting } from './lib/github'

const OWNERS = (import.meta.env.VITE_ALLOWED_OWNERS || 'sil-org,kode-monki').split(',').map(s => s.trim())

const FILTERS = [
  ['all', 'Everything', () => true],
  ['review', 'Needs review', i => i.needsReview],
  ['pr', 'Pull requests', i => i.type === 'pr'],
  ['issue', 'Issues', i => i.type === 'issue'],
  ['alert', 'Security', i => i.type === 'alert'],
]

const TAG = {
  critical: 'bg-sil-red text-white',
  high: 'bg-sil-orange text-white',
  medium: 'bg-sil-yellow text-gray-900',
  low: 'bg-gray-200 text-gray-800',
}

let signingIn // one code exchange, even when React runs effects twice

const days = since => Math.max(0, Math.floor((Date.now() - new Date(since)) / 86400000))

export default function App() {
  const [token, setToken] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [filter, setFilter] = useState('all')

  const load = useCallback(async t => {
    setBusy(true)
    setError('')
    try {
      setData(await loadWaiting(t, OWNERS))
    } catch (err) {
      if (err.status === 401) { signOut(); setToken(null) }
      setError(err.status === 429 ? 'GitHub rate limit reached. Try again later.' : err.message)
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    signingIn ??= completeSignIn()
    signingIn
      .then(t => { setToken(t); if (t) return load(t); setBusy(false) })
      .catch(err => { setError(err.message); setBusy(false) })
  }, [load])

  const shown = data?.items.filter(FILTERS.find(f => f[0] === filter)[2]) ?? []

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <img src="/sil-logo.png" alt="SIL" className="h-6" />
          <h1 className="font-display font-bold text-brand text-xl">Greenhouse</h1>
          {token && (
            <div className="ml-auto flex gap-4 text-sm text-brand">
              <button onClick={() => load(token)} disabled={busy}>Refresh</button>
              <button onClick={() => { signOut(); setToken(null); setData(null) }}>Sign out</button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {error && <p role="alert" className="mb-4 text-sil-red">{error}</p>}
        {busy && <p className="text-gray-500">Loading…</p>}

        {!busy && !token && (
          <div className="text-center py-16">
            <p className="mb-4">See everything waiting on you across your app repos.</p>
            <button onClick={signIn} disabled={!configured}
              className="bg-brand text-white rounded-lg px-5 py-2.5 disabled:opacity-50">
              Sign in with GitHub
            </button>
            {!configured && <p className="mt-3 text-sm text-gray-500">Not set up yet. See SETUP.md.</p>}
          </div>
        )}

        {!busy && data && (
          <>
            <nav className="flex flex-wrap gap-2 mb-4">
              {FILTERS.map(([key, label, test]) => (
                <button key={key} onClick={() => setFilter(key)} aria-pressed={filter === key}
                  className={`rounded-full px-3 py-1 text-sm border ${filter === key ? 'bg-brand border-brand text-white' : 'bg-white border-gray-300'}`}>
                  {label} {data.items.filter(test).length}
                </button>
              ))}
            </nav>

            {data.repoCount === 0 && <p>No repos yet. Install the Greenhouse GitHub App on an account, then refresh.</p>}
            {data.repoCount > 0 && shown.length === 0 && <p>Nothing waiting here.</p>}

            <ul className="divide-y divide-gray-200 bg-white rounded-lg border border-gray-200 empty:hidden">
              {shown.map(i => (
                <li key={i.url} className="flex items-start gap-3 px-4 py-3">
                  <span className={`mt-0.5 w-20 shrink-0 rounded text-center text-xs py-0.5 ${TAG[i.severity] ?? 'bg-sil-light-blue/15 text-brand-dark'}`}>
                    {i.severity ?? (i.type === 'pr' ? 'PR' : 'Issue')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <a href={i.url} target="_blank" rel="noreferrer" className="block hover:underline">{i.title}</a>
                    <span className="text-xs text-gray-500">
                      {i.repo}{i.author && ` · ${i.author}`}{i.needsReview && ' · needs review'}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm text-gray-500">{days(i.since)}d</span>
                </li>
              ))}
            </ul>

            {data.gaps.length > 0 && (
              <section className="mt-6 rounded-lg border border-sil-yellow bg-sil-yellow/10 p-4 text-sm">
                <h2 className="font-semibold mb-1">Not being checked</h2>
                <ul>{data.gaps.map(g => <li key={g.repo}>{g.repo}: {g.reason}</li>)}</ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
