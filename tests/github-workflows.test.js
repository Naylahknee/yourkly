import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import * as github from '../src/api/github.js'
import { isAllowedGitHubRequest } from '../lib/githubAllowlist.js'

const originalFetch = globalThis.fetch
const originalWindow = globalThis.window
afterEach(() => { globalThis.fetch = originalFetch; globalThis.window = originalWindow })

function fixture(status, body, headers = {}) {
  if (typeof body?.content === 'string' && body.encoding === undefined) body = { ...body, encoding: 'base64', type: body.type || 'file' }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers })
}
function responses(...items) {
  const calls = []
  github.setCsrfToken('synthetic-csrf')
  globalThis.fetch = async (url, options = {}) => {
    const method = options.method || 'GET'
    assert.ok(url.startsWith('/api/github/'))
    assert.ok(isAllowedGitHubRequest(method, url.replace('/api/github', '')), `${method} ${url}`)
    assert.equal(options.headers['X-CSRF-Token'], 'synthetic-csrf')
    assert.equal(options.headers.Authorization, undefined, 'browser never receives upstream bearer token')
    calls.push({ url, method, body: options.body ? JSON.parse(options.body) : undefined })
    assert.ok(items.length, `unexpected call ${url}`)
    return items.shift()
  }
  return calls
}

test('GitHub project create, open, Unicode edit, history and restore use the permitted proxy contract', async () => {
  const calls = responses(
    fixture(201, { name: 'writing' }),
    fixture(200, { content: Buffer.from('first 🦄').toString('base64'), sha: 'original' }),
    fixture(200, { content: { sha: 'saved' } }),
    fixture(200, [{ sha: 'original' }]),
    fixture(200, { content: Buffer.from('first 🦄').toString('base64') }),
    fixture(200, { content: { sha: 'restored' } }),
  )
  await github.createRepo('session', 'writing', 'A real description')
  assert.deepEqual(calls[0].body, { name: 'writing', description: 'A real description', auto_init: true, private: true })
  assert.deepEqual(await github.getFileContent('session', 'alice', 'writing', 'notes/chapter 1.md'), { content: 'first 🦄', sha: 'original' })
  await github.saveFile('session', 'alice', 'writing', 'notes/chapter 1.md', 'revised café', 'original', 'My revision')
  assert.equal(Buffer.from(calls[2].body.content, 'base64').toString(), 'revised café')
  assert.equal(calls[2].body.sha, 'original')
  assert.equal((await github.getFileHistory('session', 'alice', 'writing', 'notes/chapter 1.md'))[0].sha, 'original')
  const prior = await github.getFileAtCommit('session', 'alice', 'writing', 'notes/chapter 1.md', 'original')
  await github.saveFile('session', 'alice', 'writing', 'notes/chapter 1.md', prior, 'saved', 'Restore earlier work')
  assert.equal(calls[5].body.sha, 'saved', 'restoring uses current version for conflict protection')
})

test('GitHub compare, separate version, proposal, merge, publication and stars retain real result states', async () => {
  const calls = responses(
    fixture(200, { files: [{ filename: 'notes.md' }], commits: [{ sha: 'one' }] }),
    fixture(201, { ref: 'refs/heads/yourkly/update-1' }),
    fixture(200, { default_branch: 'trunk' }),
    fixture(201, { number: 12 }),
    fixture(200, { merged: true }),
    fixture(404, {}),
    fixture(201, { status: 'building', html_url: 'https://alice.github.io/writing/' }),
    fixture(404, {}), fixture(204), fixture(204), fixture(204),
  )
  assert.equal((await github.compareCommits('session', 'alice', 'writing', 'old', 'new')).filesChanged, 1)
  await github.createBranch('session', 'alice', 'writing', 'yourkly/update-1', 'new')
  await github.createPullRequest('session', 'alice', 'writing', 'yourkly/update-1', 'Proposal', 'Description')
  assert.equal(calls[3].body.base, 'trunk')
  assert.equal((await github.mergePullRequest('session', 'alice', 'writing', 12)).merged, true)
  assert.equal(await github.getPagesSite('session', 'alice', 'writing'), null)
  assert.equal((await github.publishPagesSite('session', 'alice', 'writing', 'main')).status, 'building')
  assert.deepEqual(calls[6].body, { source: { branch: 'main', path: '/' } })
  assert.equal(await github.isStarred('session', 'alice', 'writing'), false)
  assert.equal(await github.setStarred('session', 'alice', 'writing', true), true)
  assert.equal(await github.isStarred('session', 'alice', 'writing'), true)
  assert.equal(await github.setStarred('session', 'alice', 'writing', false), false)
})

test('GitHub task completion excludes proposals and conflicts remain explicit failures', async () => {
  responses(fixture(200, [{ number: 1 }, { number: 2, pull_request: {} }]), fixture(201, { number: 3 }), fixture(200, { state: 'closed' }), fixture(409, {}), fixture(403, {}))
  assert.deepEqual(await github.getIssues('session', 'alice', 'writing'), [{ number: 1 }])
  assert.equal((await github.createIssue('session', 'alice', 'writing', 'Check draft', '')).number, 3)
  assert.equal((await github.setIssueState('session', 'alice', 'writing', 3, 'closed')).state, 'closed')
  await assert.rejects(github.saveFile('session', 'alice', 'writing', 'notes.md', 'text', 'stale', 'save'), /changed somewhere else/)
  await assert.rejects(github.publishPagesSite('session', 'alice', 'writing', 'main'), /permission/)
})

test('401 announces session expiry while transient errors leave sign-in unchanged', async () => {
  const events = []
  globalThis.window = { dispatchEvent: event => events.push(event.type) }
  responses(fixture(503, {}), fixture(401, {}))
  await assert.rejects(github.getUser('session'))
  assert.deepEqual(events, [])
  await assert.rejects(github.getUser('session'))
  assert.deepEqual(events, [github.SIGNED_OUT_EVENT])
})

test('unsupported, missing or non-file GitHub content never becomes an empty editable or restorable file', async () => {
  for (const body of [
    { type: 'file', encoding: 'none', content: '', size: 2_000_000 },
    { type: 'file', encoding: 'base64', sha: 'missing-content' },
    { type: 'symlink', encoding: 'base64', content: 'dGFyZ2V0' },
    { type: 'dir', encoding: 'base64', content: '' },
    { type: 'file', encoding: 'base64', content: '', size: 100 },
    { type: 'file', encoding: 'base64', content: Buffer.from([0xff, 0xfe]).toString('base64') },
  ]) {
    responses(fixture(200, body), fixture(200, body))
    await assert.rejects(github.getFileContent('session', 'alice', 'writing', 'notes.md'))
    await assert.rejects(github.getFileAtCommit('session', 'alice', 'writing', 'notes.md', 'older'))
  }
  responses(fixture(200, { type: 'file', encoding: 'base64', content: '', sha: 'valid-empty' }))
  assert.deepEqual(await github.getFileContent('session', 'alice', 'writing', 'empty.md'), { content: '', sha: 'valid-empty' })
})

test('UTF-8 BOM and Unicode survive reading and saving without byte loss', async () => {
  const original = Buffer.from('\ufeffOriginal café 🦄')
  const calls = responses(fixture(200, { type: 'file', encoding: 'base64', content: original.toString('base64'), sha: 'original' }), fixture(200, { commit: { sha: 'saved' } }))
  const file = await github.getFileContent('session', 'alice', 'writing', 'notes.md')
  assert.equal(file.content.charCodeAt(0), 0xfeff)
  await github.saveFile('session', 'alice', 'writing', 'notes.md', file.content, file.sha, 'Keep text')
  assert.deepEqual(Buffer.from(calls[1].body.content, 'base64'), original)
})
