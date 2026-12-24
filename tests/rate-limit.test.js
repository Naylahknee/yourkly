import { test } from 'node:test'
import assert from 'node:assert/strict'
import { limit } from '../lib/security.js'

function response() {
  return {
    headers: {}, statusCode: 200,
    setHeader(key, value) { this.headers[key] = value },
    status(code) { this.statusCode = code; return this },
    json(value) { this.body = value; return this },
  }
}

test('route budgets survive different paths, query strings and client forwarding headers', () => {
  const originalVercel = process.env.VERCEL
  delete process.env.VERCEL
  try {
    const options = { max: 2, windowMs: 60_000, scope: 'test-shared-write' }
    for (let n = 1; n <= 3; n++) {
      const res = response()
      const allowed = limit({
        url: `/api/github/repos/test/project/contents/file-${n}?nonce=${n}`,
        socket: { remoteAddress: '192.0.2.10' },
        headers: { 'x-forwarded-for': `192.0.2.${n}`, 'x-real-ip': `192.0.2.${n}` },
      }, res, options)
      assert.equal(allowed, n <= 2)
      if (n === 3) assert.equal(res.statusCode, 429)
    }
    assert.equal(limit({ socket: { remoteAddress: '192.0.2.10' } }, response(), {
      ...options, scope: 'test-separate-read',
    }), true)
  } finally {
    if (originalVercel === undefined) delete process.env.VERCEL
    else process.env.VERCEL = originalVercel
  }
})

test('expired budgets reset and Vercel uses its platform client address', () => {
  const originalVercel = process.env.VERCEL
  const originalNow = Date.now
  process.env.VERCEL = '1'
  let now = originalNow()
  Date.now = () => now
  try {
    const options = { max: 1, windowMs: 1000, scope: 'test-vercel-window' }
    const req = { headers: { 'x-vercel-forwarded-for': '192.0.2.20', 'x-forwarded-for': 'untrusted' } }
    assert.equal(limit(req, response(), options), true)
    assert.equal(limit({ headers: { ...req.headers, 'x-forwarded-for': 'changed' } }, response(), options), false)
    assert.equal(limit({ headers: { 'x-vercel-forwarded-for': '192.0.2.21' } }, response(), options), true)
    now += 1001
    assert.equal(limit(req, response(), options), true)
  } finally {
    Date.now = originalNow
    if (originalVercel === undefined) delete process.env.VERCEL
    else process.env.VERCEL = originalVercel
  }
})
