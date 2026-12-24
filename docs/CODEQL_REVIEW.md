# CodeQL findings reviewed for PR #24

Reviewed 2026-12-24 against remote head
[`e738a5d4c08c3fd05dd04bdf51bce5e9c2658a38`](https://github.com/Naylahknee/yourkly/commit/e738a5d4c08c3fd05dd04bdf51bce5e9c2658a38).
Alert details were read in authenticated GitHub; the relevant remote files were separately
retrieved by commit. No CodeQL query, workflow or CI check was disabled.

| Alert | Adjudication | Evidence |
|---|---|---|
| [#1: missing rate limiting](https://github.com/Naylahknee/yourkly/security/code-scanning/1) | False positive for the custom handler limiter | `server.js:26` registers `GET /api/session`. Its imported handler calls `limit(req, res, { max: 60, windowMs: 60_000 })` at `api/session.js:12` and returns on rejection, before reading the session or calling GitHub. `lib/security.js:37` implements the counter, expiry and HTTP 429 response. The route is not unthrottled. |
| [#2: cleartext sensitive data in cookie/header](https://github.com/Naylahknee/yourkly/security/code-scanning/2) | False positive for public cookie metadata | The reported flow into `lib/session.js:61` identifies `OAUTH_COOKIE`/`oauthCookie()` names. These contain public cookie names, not the OAuth verifier, state or GitHub credential. `appendCookie` receives a value sealed by `seal(...)` from `setSession`/`touchSession`, or an empty expiration cookie from `clearOAuthTransaction`. No plaintext authentication payload reaches this setter. |
| [#3: cleartext sensitive data in OAuth cookie](https://github.com/Naylahknee/yourkly/security/code-scanning/3) | False positive for public cookie name and lifetime | At `lib/session.js:69`, the second argument of `cookie` is `seal({ ...transaction, exp: ... })`. `seal` at lines 26–30 uses Node's authenticated encryption API before returning the serialized value. The reported `OAUTH_COOKIE`/`oauthCookie()` and `OAUTH_SECONDS` values are a public name and the non-secret 600-second lifetime. They are not authentication credentials. |

## Verification

A synthetic, no-provider-call handler exercise confirmed that `/api/session` requests
1–60 from one address reach its anonymous response and request 61 returns HTTP 429.
The same exercise confirmed separate GitHub proxy budgets stop request 181 for reads and
46 for writes, even across different paths. No real account or project was accessed.

Synthetic OAuth state/verifier and session-token strings were absent from emitted cookie
headers; reading the sealed OAuth cookie recovered the original test transaction. Expiration
cookies contained an empty value. Existing `tests/auth-workflows.test.js` additionally checks
Secure, HttpOnly, host-only naming, legacy rejection, state binding and cookie clearing;
`tests/rate-limit.test.js` checks shared route budgets, trusted client identification and expiry.

These are narrowly justified false-positive dispositions, not permission to suppress
future findings. Re-review if any cookie writer accepts an unsealed secret or the handler
stops invoking its limiter.

## Separate unresolved hosting limitation

The limiter is process-local and does not coordinate Vercel instances. Platform-wide edge
rate limiting remains unverified because connected firewall access was denied and no new
paid rule was authorized. This limitation stays open in SECURITY/STATUS. Dismissing alert
#1 does not claim that distributed abuse protection exists.
