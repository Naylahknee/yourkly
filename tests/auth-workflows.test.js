import { test, afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { setSession, readSession, setOAuthTransaction, readOAuthTransaction } from '../lib/session.js'
import logout from '../api/logout.js'
import exchange from '../api/oauth/exchange.js'
import proxy from '../api/github/[...path].js'

const env = { ...process.env }
const originalFetch = globalThis.fetch
beforeEach(() => {
  process.env.VERCEL = '1'
  process.env.GITHUB_SESSION_SECRET = Buffer.alloc(32, 9).toString('base64url')
  process.env.GITHUB_CLIENT_ID = 'synthetic-id'
  process.env.GITHUB_CLIENT_SECRET = 'synthetic-secret'
})
afterEach(() => {
  globalThis.fetch = originalFetch
  for (const key of ['VERCEL', 'GITHUB_SESSION_SECRET', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET']) {
    if (env[key] === undefined) delete process.env[key]
    else process.env[key] = env[key]
  }
})
function response() {
  return { headers: {}, statusCode: 200,
    setHeader(k, v) { this.headers[k] = v }, getHeader(k) { return this.headers[k] },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this }, send(body) { this.body = body; return this }, end() { return this },
  }
}
function request(path = '/api/logout') {
  const res = response(), csrf = setSession(res, 'synthetic-token')
  return { method: 'POST', url: path, body: {}, headers: {
    cookie: res.headers['Set-Cookie'].split(';')[0], 'x-csrf-token': csrf,
    host: 'yourkly.example', origin: 'https://yourkly.example', 'content-type': 'application/json',
    'x-vercel-forwarded-for': `test-${Math.random()}`,
  } }
}

test('production session and OAuth cookies are host-only, secure and HttpOnly; legacy names do not authenticate', () => {
  const res = response()
  setSession(res, 'synthetic-token')
  const cookie = res.headers['Set-Cookie']
  assert.match(cookie, /^__Host-yourkly_session=/)
  for (const attribute of ['Path=/', 'HttpOnly', 'SameSite=Lax', 'Secure']) assert.ok(cookie.includes(attribute))
  assert.ok(!cookie.includes('Domain='))
  const pair = cookie.split(';')[0]
  assert.equal(readSession({ headers: { cookie: pair } }).token, 'synthetic-token')
  assert.equal(readSession({ headers: { cookie: pair.replace('__Host-yourkly_session=', 'plainly_session=') } }), null)
  const transaction = response()
  setOAuthTransaction(transaction, { state: 'state', verifier: 'verifier' })
  assert.match(transaction.headers['Set-Cookie'], /^__Host-yourkly_oauth=/)
  assert.equal(readOAuthTransaction({ headers: { cookie: transaction.headers['Set-Cookie'].split(';')[0] } }).state, 'state')
})

test('logout confirms local clearing on success, provider failure and already expired session', async () => {
  for (const upstreamStatus of [204, 503]) {
    globalThis.fetch = async () => new Response(null, { status: upstreamStatus })
    const res = response()
    await logout(request(), res)
    assert.equal(res.statusCode, upstreamStatus === 204 ? 204 : 502)
    assert.equal(res.headers['X-Yourkly-Session-Cleared'], '1')
    assert.ok(res.headers['Set-Cookie'].every(cookie => cookie.includes('Max-Age=0')))
  }
  const req = request(); delete req.headers.cookie
  globalThis.fetch = async () => assert.fail('expired session cannot revoke an unknown credential')
  const res = response(); await logout(req, res)
  assert.equal(res.headers['X-Yourkly-Session-Cleared'], '1')
  assert.equal(res.statusCode, 502)
})

test('wrong CSRF and foreign origins cannot sign out or mutate GitHub', async () => {
  globalThis.fetch = async () => assert.fail('untrusted request reached provider')
  const bad = request(); bad.headers['x-csrf-token'] = 'wrong'
  const out = response(); await logout(bad, out)
  assert.equal(out.statusCode, 403)
  assert.equal(out.headers['X-Yourkly-Session-Cleared'], undefined)
  const foreign = request(); foreign.headers.origin = 'https://outside.example'
  const denied = response(); await logout(foreign, denied)
  assert.equal(denied.statusCode, 403)
  const missing = request('/api/github/repos/alice/writing/contents/notes.md')
  missing.method = 'PUT'; delete missing.headers['x-csrf-token']
  const mutation = response(); await proxy(missing, mutation)
  assert.equal(mutation.statusCode, 401)
})

test('OAuth callback binds the transaction state and PKCE before issuing a session', async () => {
  const transaction = response()
  setOAuthTransaction(transaction, { state: 'bound-state', verifier: 'bound-verifier' })
  const req = request('/api/oauth/exchange')
  req.headers.cookie = transaction.headers['Set-Cookie'].split(';')[0]
  req.body = { code: 'synthetic-code', state: 'wrong-state' }
  globalThis.fetch = async () => assert.fail('bad state reached provider')
  const invalid = response(); await exchange(req, invalid)
  assert.equal(invalid.statusCode, 400)
  req.body.state = 'bound-state'
  globalThis.fetch = async (_url, options) => {
    const sent = JSON.parse(options.body)
    assert.equal(sent.code_verifier, 'bound-verifier')
    assert.equal(sent.code, 'synthetic-code')
    return new Response(JSON.stringify({ access_token: 'synthetic-token' }), { status: 200 })
  }
  const valid = response(); await exchange(req, valid)
  assert.equal(valid.statusCode, 204)
  assert.ok(valid.headers['Set-Cookie'].some(cookie => cookie.startsWith('__Host-yourkly_session=')))
  assert.ok(valid.headers['Set-Cookie'].some(cookie => cookie.startsWith('__Host-yourkly_oauth=') && cookie.includes('Max-Age=0')))
})
