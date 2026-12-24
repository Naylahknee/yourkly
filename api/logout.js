import { revokeGrant } from '../lib/oauth.js'
import { readSession, clearAuthCookies, originIsSameSite } from '../lib/session.js'
import { limit, requireJson, safeEqual } from '../lib/security.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  if (!originIsSameSite(req)) return res.status(403).json({ error: 'forbidden' })
  if (!requireJson(req, res) || !limit(req, res, { max: 10, windowMs: 60_000 })) return
  const session = readSession(req)
  if (session && !safeEqual(req.headers?.['x-csrf-token'], session.csrf)) return res.status(403).json({ error: 'forbidden' })

  clearAuthCookies(res)
  // The browser must distinguish a cleared cookie + failed GitHub revoke from
  // a request that never reached the server. JavaScript cannot clear HttpOnly.
  res.setHeader('X-Yourkly-Session-Cleared', '1')
  if (!session) return res.status(502).end()
  try {
    const { revoked } = await revokeGrant(session.token)
    return res.status(revoked ? 204 : 502).end()
  } catch {
    return res.status(502).end()
  }
}
