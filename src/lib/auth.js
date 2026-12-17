import outputs from './outputs.js'

const CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID
const TOKEN_KEY = 'greenhouse.token'
const STATE_KEY = 'greenhouse.state'

export const configured = Boolean(CLIENT_ID && outputs.tokenUrl)
export const getToken = () => sessionStorage.getItem(TOKEN_KEY)
export const signOut = () => sessionStorage.removeItem(TOKEN_KEY)

export function signIn() {
  const state = crypto.randomUUID()
  sessionStorage.setItem(STATE_KEY, state)
  const q = new URLSearchParams({ client_id: CLIENT_ID, state, redirect_uri: location.origin + '/' })
  location.assign(`https://github.com/login/oauth/authorize?${q}`)
}

// Finishes sign-in when GitHub sends the person back with ?code=
export async function completeSignIn() {
  const q = new URLSearchParams(location.search)
  const code = q.get('code')
  if (!code) return getToken()
  const expected = sessionStorage.getItem(STATE_KEY)
  sessionStorage.removeItem(STATE_KEY)
  history.replaceState(null, '', location.pathname)
  if (!expected || q.get('state') !== expected) throw new Error('Sign-in could not be verified. Try again.')
  const res = await fetch(outputs.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  const body = await res.json()
  if (!res.ok) throw new Error(body.error || 'Sign-in failed')
  sessionStorage.setItem(TOKEN_KEY, body.access_token)
  return body.access_token
}
