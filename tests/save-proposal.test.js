import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { prepareSaveProposal, finishSaveProposal } from '../src/utils/saveProposal.js'
import { setDraft, getDraft } from '../src/utils/drafts.js'

const originalFetch = globalThis.fetch
beforeEach(() => {
  const data = new Map()
  globalThis.localStorage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k) }
})
afterEach(() => { globalThis.fetch = originalFetch })
const file = { path: 'notes.md', draft: 'new content', sha: 'original-blob' }

function upstream({ failAt, merged = true, proposalHead = 'saved', failStatus = 403 } = {}) {
  const calls = []
  globalThis.fetch = async (url, options = {}) => {
    const method = options.method || 'GET', body = options.body && JSON.parse(options.body)
    calls.push({ url, method, body })
    if (failAt && url.endsWith(failAt)) return new Response('{}', { status: failStatus })
    const result = url.endsWith('/writing') ? { default_branch: 'trunk' }
      : url.endsWith('/branches/trunk') ? { commit: { sha: 'head' } }
      : url.endsWith('/git/refs') ? { ref: body.ref }
      : url.endsWith('/contents/notes.md') ? { commit: { sha: 'saved' } }
      : url.endsWith('/pulls') ? { number: 7, head: { sha: proposalHead }, html_url: 'https://github.com/alice/writing/pull/7' }
      : url.endsWith('/pulls/7/merge') ? { merged, sha: merged ? 'merged-head' : null }
      : assert.fail(`Unexpected request ${method} ${url}`)
    return new Response(JSON.stringify(result), { status: 200 })
  }
  return calls
}

test('save proposal writes only the separate version and preserves original conflict identifiers until merge', async () => {
  setDraft('alice', 'writing', file.path, file.draft, file.sha)
  const calls = upstream()
  const proposal = await prepareSaveProposal('session', 'alice', 'writing', [file], 'My change')
  const branch = calls.find(c => c.url.endsWith('/git/refs')).body.ref.replace('refs/heads/', '')
  const saved = calls.find(c => c.method === 'PUT' && c.url.includes('/contents/'))
  assert.equal(saved.body.branch, branch)
  assert.equal(saved.body.sha, 'original-blob')
  assert.equal(calls.find(c => c.url.endsWith('/pulls')).body.base, 'trunk')
  assert.equal(getDraft('alice', 'writing', file.path).content, file.draft)
  assert.equal((await finishSaveProposal('session', 'alice', 'writing', proposal)).merged, true)
  assert.equal(calls.find(c => c.url.endsWith('/pulls/7/merge')).body.sha, 'saved')
  assert.equal(getDraft('alice', 'writing', file.path), null)
})

test('preparation and merge failures retain drafts; retry uses the same pending proposal', async () => {
  setDraft('alice', 'writing', file.path, file.draft, file.sha)
  upstream({ failAt: '/pulls' })
  await assert.rejects(prepareSaveProposal('session', 'alice', 'writing', [file], 'My change'))
  assert.equal(getDraft('alice', 'writing', file.path).content, file.draft)
  upstream()
  const proposal = await prepareSaveProposal('session', 'alice', 'writing', [file], 'My change')
  upstream({ merged: false })
  await assert.rejects(finishSaveProposal('session', 'alice', 'writing', proposal), /waiting for review or checks/)
  assert.equal(getDraft('alice', 'writing', file.path).content, file.draft)
  const retry = upstream()
  await finishSaveProposal('session', 'alice', 'writing', proposal)
  assert.equal(retry.length, 1)
  assert.match(retry[0].url, /\/pulls\/7\/merge$/)
})

test('a newer draft typed in another tab survives successful proposal merge', async () => {
  upstream()
  setDraft('alice', 'writing', file.path, file.draft, file.sha)
  const proposal = await prepareSaveProposal('session', 'alice', 'writing', [file], 'My change')
  setDraft('alice', 'writing', file.path, 'newer work from another tab', file.sha)
  await finishSaveProposal('session', 'alice', 'writing', proposal)
  assert.equal(getDraft('alice', 'writing', file.path).content, 'newer work from another tab')
})

test('proposal changes before creation confirmation or merge preserve drafts and block completion', async () => {
  setDraft('alice', 'writing', file.path, file.draft, file.sha)
  upstream({ proposalHead: 'someone-elses-head' })
  await assert.rejects(prepareSaveProposal('session', 'alice', 'writing', [file], 'My change'), /proposal changed/)
  assert.equal(getDraft('alice', 'writing', file.path).content, file.draft)
  upstream()
  const proposal = await prepareSaveProposal('session', 'alice', 'writing', [file], 'My change')
  upstream({ failAt: '/pulls/7/merge', failStatus: 409 })
  await assert.rejects(finishSaveProposal('session', 'alice', 'writing', proposal), /conflict|changed/)
  assert.equal(getDraft('alice', 'writing', file.path).content, file.draft)
})
