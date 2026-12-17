import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWaiting } from '../src/lib/github.js'

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers })
const repo = name => ({ full_name: name, archived: false })

function fake(routes) {
  return async url => {
    const path = url.replace('https://api.github.com', '')
    const hit = Object.entries(routes).find(([k]) => path.startsWith(k))
    assert.ok(hit, `unexpected request ${path}`)
    return hit[1]()
  }
}

const routes = {
  '/user/installations?': () => json({ installations: [
    { id: 1, account: { login: 'sil-org' } },
    { id: 2, account: { login: 'stranger' } },
  ] }),
  '/user/installations/1/': () => json({ repositories: [repo('sil-org/a'), repo('sil-org/b')] }),
  '/repos/sil-org/a/issues': () => json([
    { title: 'Older', html_url: 'u1', created_at: '2026-01-01T00:00:00Z', labels: [{ name: 'Needs Review' }] },
  ], 200, { link: '<https://api.github.com/page2>; rel="next"' }),
  '/page2': () => json([
    { title: 'A PR', html_url: 'u2', created_at: '2026-02-01T00:00:00Z', pull_request: {}, labels: [] },
  ]),
  '/repos/sil-org/a/dependabot': () => json([
    { html_url: 'u3', created_at: '2026-03-01T00:00:00Z', security_advisory: { summary: 'Bad', severity: 'critical' } },
  ]),
  '/repos/sil-org/b/issues': () => json([]),
  '/repos/sil-org/b/dependabot': () => json({ message: 'Dependabot alerts are disabled for this repository.' }, 403),
}

test('lists allowed repos, follows pages and puts critical alerts first', async () => {
  const out = await loadWaiting('t', ['sil-org'], fake(routes))
  assert.equal(out.repoCount, 2)
  assert.deepEqual(out.items.map(i => i.url), ['u3', 'u1', 'u2'])
  assert.equal(out.items[1].needsReview, true)
  assert.equal(out.items[2].type, 'pr')
})

test('reports a repo whose alerts are off instead of counting it as clean', async () => {
  const out = await loadWaiting('t', ['sil-org'], fake(routes))
  assert.deepEqual(out.gaps, [{ repo: 'sil-org/b', reason: 'Alerts are turned off' }])
})

test('a rate limit is an error, not a missing permission', async () => {
  const limited = { ...routes, '/repos/sil-org/b/dependabot': () => json({ message: 'rate limit' }, 403, { 'x-ratelimit-remaining': '0' }) }
  await assert.rejects(loadWaiting('t', ['sil-org'], fake(limited)), { status: 429 })
})
