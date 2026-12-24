# Yourkly security and redesign release

Date: 2026-12-24 (America/Los_Angeles).

- Destination: `Naylahknee/yourkly`, existing Vercel project, existing production domains.
- Base: main `f293fe9a1c574ba9281dafab0000272896cdcd8c`.
- Security input: PR #22, head `4df37d1bfd5063e0e4b93d7bb5dce23907604546`.
- Local release branch: `release/security-redesign-20261224`; PR #22 merged without
  dropping native Save Points/import improvements or the existing secret-scanning workflow.
- Authorization: user requested completion of security fixes, workflow testing, merge and
  redesign deployment. No new paid service, framework migration or real user-data mutation.
- Studio provenance: connected GitHub read of `Naylahknee/studio-hq/briefs/yourkly.md`
  returned 404 on 2026-12-24. This local brief records scope without inventing a Studio brief.
- Acceptance: current dependency audit, build, security/authentication checks, native lifecycle,
  GitHub workflow contracts, desktop/mobile browser checks, independent review, and deployment
  evidence tied to the reviewed commit. Distinguish mocked workflows from real authentication.
- Preserve: React/Vite architecture, OAuth PKCE/state, same-origin proxy, native browser
  storage, approved Yourkly branding and existing project/history/restore flows.
- User-visible migration: host-prefixed production cookies require one new sign-in after
  deployment; they do not delete projects or drafts.
- Hosting dependency: platform-wide rate limits are not verified. Connected firewall read
  failed; no paid rule or new store was configured. A per-instance limiter is only a backstop.

## Source and verification record

- Restored the approved December 19 landing from deployment
  `dpl_Bdj1ujmvMzreRKdupF2vNmyA1XPn` into the existing React app. The deployment source
  API truncated files; the owned preview's full deployed JavaScript and CSS supplied
  the approved components. Existing original stork/wordmark PNGs are retained.
- Independent review found and corrected a pre-existing Review and save defect: file
  writes now target the separate version, proposals use the actual default branch,
  merges require the reviewed head, and drafts clear only after a confirmed merge.
  A newer edit in another tab is retained. Failed proposals/merges preserve local work.
- Browser tests exposed a pre-existing GitHub restore bug that passed an undefined
  property instead of the historical text. Restore now writes the historical string,
  preflights all reads, rejects unsupported/binary/large-file responses and invalid UTF-8,
  preserves UTF-8 byte-order marks, and reports any partial write. The UI accurately
  identifies changed text-file restoration instead of claiming a whole-project reset.
- Compatible development-tool patches include Vite 6.4.6. Full dependency audit (runtime
  and development) reports zero known vulnerabilities on December 24. The existing
  bundle-size advisory remains.
- Added SHA-pinned CodeQL security analysis; retained full-history secret scanning and
  dependency audit. CI now uses Node 24, matching the hosting project.
- Independent source review approved security, saving and landing changes. Isolated
  Chromium checks passed native lifecycle, desktop/mobile landing, account outage and
  sign-out cases, and mocked GitHub edit/review/save/retry/restore/publish/share/star/version
  flows. Final counts and hosted results are recorded below once complete. No live
  GitHub sign-in or mutation is implied by synthetic tests.

Capability Check: failure-state testing adds value beyond happy-path screenshots. The
release now distinguishes provider outage, expired session, failed local sign-out and
failed remote revocation. Browser and handler tests must prove each state while preserving
unsaved/native work. Shared edge protection remains the strongest unresolved dependency.
