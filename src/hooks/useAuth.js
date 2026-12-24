import { useState, useEffect } from 'react'
import { getCsrfToken, setCsrfToken, SIGNED_OUT_EVENT } from '../api/github'

export function useAuth() {
  const [token, setToken] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionUnavailable, setSessionUnavailable] = useState(false)

  useEffect(() => {
    let cancelled = false
    // A version before 2026-09-03 stored the raw GitHub credential here. It is
    // no longer read or needed, so remove it as soon as the secure session
    // version loads instead of leaving a usable credential in the browser.
    try { localStorage.removeItem('plainly_token') } catch { /* storage may be blocked */ }
    fetch('/api/session', { signal: AbortSignal.timeout(10000) })
      .then(r => {
        if (r.status === 401) return null
        if (!r.ok) throw new Error('session_unavailable')
        return r.json()
      })
      .then(data => {
        if (cancelled || !data?.user || !data?.csrf) return
        setCsrfToken(data.csrf)
        setUser(data.user)
        setToken('session')
      })
      .catch(() => { if (!cancelled) setSessionUnavailable(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  // The server stopped accepting this sign-in. Go to the start page, which says
  // why. Drafts stay in this browser, so nothing unsaved is lost. A full page
  // load (not navigate) also clears every screen's in-memory state.
  useEffect(() => {
    if (!token) return
    let handled = false
    function onSignedOut() {
      if (handled) return
      handled = true
      // Never bounce in a loop: if this already happened moments ago, the
      // session check disagrees with GitHub, and a reload won't fix that.
      try {
        const last = Number(sessionStorage.getItem('yourkly_session_ended_at') || 0)
        if (Date.now() - last < 30_000) return
        sessionStorage.setItem('yourkly_session_ended_at', String(Date.now()))
      } catch { /* storage blocked: redirect anyway */ }
      setCsrfToken('')
      window.location.assign('/?session_ended=1')
    }
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut)
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut)
  }, [token])

  function signIn() {
    // The OAuth callback has already set the HttpOnly session cookie. Reloading
    // is the safest way to begin with a fresh server-verified session.
    window.location.assign('/')
  }

  /**
   * Signs out only after the server acknowledges clearing its HttpOnly cookie.
   * A failed/offline request cannot clear that cookie from JavaScript, so keep
   * the screen open with a retry instead of promising a sign-out that failed.
   *
   * React state is cleared *after* the request, deliberately. Clearing it
   * first unmounts the screen that called this — Protected bounces to "/" the
   * moment the token goes — and the caller's navigate() then fires from a dead
   * component, updating the URL without re-rendering. The failure message
   * never appeared. Clearing afterwards puts the state change in the same tick
   * as the caller's navigate, so React renders both together.
   *
   * Drafts (plainly_drafts_*) are deliberately left alone. They are the one
   * store that holds work GitHub doesn't have yet.
   */
  async function signOut() {
    let revoked = true
    let signedOut = !token
    if (token) {
      try {
        const r = await fetch('/api/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': getCsrfToken() },
          body: JSON.stringify({}),
          // A hanging request must not leave someone staring at "Signing out…".
          signal: AbortSignal.timeout(8000),
        })
        revoked = r.ok
        signedOut = r.ok || r.headers.get('X-Yourkly-Session-Cleared') === '1'
      } catch {
        revoked = false
      }
    }

    if (!signedOut) return { revoked: false, signedOut: false }
    setToken(null)
    setUser(null)
    setCsrfToken('')
    return { revoked, signedOut: true }
  }

  return { token, user, loading, sessionUnavailable, signIn, signOut }
}

