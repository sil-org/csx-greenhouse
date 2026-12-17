// Swaps GitHub's one-time sign-in code for a token. This is the only server code:
// it exists because the client secret cannot live in the browser.
type Event = {
  requestContext: { http: { method: string } }
  headers: Record<string, string | undefined>
  body?: string
  isBase64Encoded?: boolean
}

const reply = (statusCode: number, data: object) => ({
  statusCode,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  body: JSON.stringify(data),
})

export const handler = async (event: Event) => {
  if (event.requestContext.http.method !== 'POST') return reply(405, { error: 'POST only' })
  if (event.headers.origin !== process.env.APP_ORIGIN) return reply(403, { error: 'Origin not allowed' })

  let code: unknown
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString() : event.body
    code = JSON.parse(raw ?? '{}').code
  } catch {
    return reply(400, { error: 'Invalid request' })
  }
  if (typeof code !== 'string' || !code) return reply(400, { error: 'Missing code' })

  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
    }),
  })
  const body = (await res.json()) as { access_token?: string }
  // The refresh token is deliberately not passed to the browser.
  if (!body.access_token) return reply(401, { error: 'GitHub did not accept the sign-in' })
  return reply(200, { access_token: body.access_token })
}
