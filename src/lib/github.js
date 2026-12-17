// Reads everything with the signed-in person's own token, so nobody sees more
// than GitHub already lets them see.
const API = 'https://api.github.com'
const SEVERITY = { critical: 0, high: 1, medium: 2, low: 3 }

export class GitHubError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function request(url, token, fetchImpl) {
  const res = await fetchImpl(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
    },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const limited = res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0'
    throw new GitHubError(limited ? 429 : res.status, body.message || res.statusText)
  }
  const next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') || '')?.[1]
  return { body, next }
}

async function all(path, token, fetchImpl, key) {
  let url = API + path
  const out = []
  while (url) {
    const { body, next } = await request(url, token, fetchImpl)
    out.push(...(key ? body[key] : body))
    url = next
  }
  return out
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const n = i++
      out[n] = await fn(items[n])
    }
  }))
  return out
}

export async function listRepos(token, owners, fetchImpl = fetch) {
  const allowed = new Set(owners.map(o => o.toLowerCase()))
  const installs = await all('/user/installations?per_page=100', token, fetchImpl, 'installations')
  const repos = []
  for (const inst of installs) {
    if (!allowed.has(inst.account.login.toLowerCase())) continue
    repos.push(...await all(`/user/installations/${inst.id}/repositories?per_page=100`, token, fetchImpl, 'repositories'))
  }
  return repos.filter(r => !r.archived)
}

// A repo we cannot read alerts for is reported, never counted as "no alerts".
async function alertsFor(repo, token, fetchImpl) {
  try {
    const alerts = await all(`/repos/${repo.full_name}/dependabot/alerts?state=open&per_page=100`, token, fetchImpl)
    return { alerts, gap: null }
  } catch (err) {
    if (err.status !== 403 && err.status !== 404) throw err
    const gap = /disabled/i.test(err.message) ? 'Alerts are turned off' : 'You cannot read alerts'
    return { alerts: [], gap }
  }
}

async function loadRepo(repo, token, fetchImpl) {
  try {
    const [issues, { alerts, gap }] = await Promise.all([
      all(`/repos/${repo.full_name}/issues?state=open&per_page=100`, token, fetchImpl),
      alertsFor(repo, token, fetchImpl),
    ])
    const items = issues.map(i => ({
      type: i.pull_request ? 'pr' : 'issue',
      repo: repo.full_name,
      title: i.title,
      url: i.html_url,
      since: i.created_at,
      author: i.user?.login,
      needsReview: (i.labels || []).some(l => l.name.toLowerCase() === 'needs review'),
    }))
    items.push(...alerts.map(a => ({
      type: 'alert',
      repo: repo.full_name,
      title: a.security_advisory.summary,
      url: a.html_url,
      since: a.created_at,
      severity: a.security_advisory.severity,
    })))
    return { items, gap: gap && { repo: repo.full_name, reason: gap } }
  } catch (err) {
    if (err.status === 401 || err.status === 429) throw err
    return { items: [], gap: { repo: repo.full_name, reason: `Could not load: ${err.message}` } }
  }
}

// Urgent alerts first, then whatever has waited longest.
export function sortItems(items) {
  const rank = i => (i.type === 'alert' && SEVERITY[i.severity] < 2 ? SEVERITY[i.severity] : 2)
  return [...items].sort((a, b) => rank(a) - rank(b) || a.since.localeCompare(b.since))
}

export async function loadWaiting(token, owners, fetchImpl = fetch) {
  const repos = await listRepos(token, owners, fetchImpl)
  const results = await mapLimit(repos, 4, r => loadRepo(r, token, fetchImpl))
  return {
    repoCount: repos.length,
    items: sortItems(results.flatMap(r => r.items)),
    gaps: results.map(r => r.gap).filter(Boolean),
  }
}
