import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import * as store from '../src/utils/nativeProjectStore.js'

beforeEach(() => {
  const data = new Map()
  globalThis.localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  }
})

test('native create, edit, save point, compare, restore and export preserve newer work', () => {
  const project = store.createNativeProject({ name: ' Test writing ', slug: 'test-writing' })
  assert.equal(store.nativeProject(project.id).name, 'Test writing')
  const first = store.saveNativeFile(project.id, { name: 'chapter.md', content: 'First draft 🦄' })
  const initial = store.createNativeVersion(project.id, 'First version')
  assert.deepEqual(store.snapshotDiff(project.id, initial.id), { added: ['chapter.md'], changed: [], removed: [] })
  assert.equal(store.createNativeVersion(project.id, 'Unchanged'), null)
  store.saveNativeFile(project.id, { ...first, content: 'A revised draft' })
  const second = store.createNativeVersion(project.id, 'Revision')
  assert.deepEqual(store.snapshotDiff(project.id, second.id), { added: [], changed: ['chapter.md'], removed: [] })
  store.saveNativeFile(project.id, { ...first, content: 'Unsnapshotted work' })
  assert.equal(store.restoreNativeVersion(project.id, initial.id), true)
  assert.equal(store.nativeFile(project.id, first.id).content, 'First draft 🦄')
  const savedBeforeRestore = store.nativeVersions(project.id).find(v => v.label === 'Before going back')
  assert.ok(savedBeforeRestore)
  assert.equal(store.restoreNativeVersion(project.id, savedBeforeRestore.id), true)
  assert.equal(store.nativeFile(project.id, first.id).content, 'Unsnapshotted work')
  const exported = store.exportNativeProject(project.id)
  assert.equal(exported.format, 'yourkly-project-v1')
  assert.equal(exported.files[0].content, 'Unsnapshotted work')
  assert.ok(exported.versions.length >= 3)
})

test('native export/import keeps source project and restores historical contents', () => {
  const p = store.createNativeProject({ name: 'Original', slug: 'original' })
  const f = store.saveNativeFile(p.id, { name: 'notes.md', content: 'earlier' })
  store.createNativeVersion(p.id, 'Earlier')
  store.saveNativeFile(p.id, { ...f, content: 'current' })
  const imported = store.importNativeProject(store.exportNativeProject(p.id))
  assert.notEqual(imported.id, p.id)
  assert.equal(imported.name, 'Original (imported)')
  assert.equal(store.nativeFiles(imported.id)[0].content, 'current')
  assert.equal(store.restoreNativeVersion(imported.id, store.nativeVersions(imported.id)[0].id), true)
  assert.equal(store.nativeFiles(imported.id)[0].content, 'earlier')
  assert.equal(store.nativeFiles(p.id)[0].content, 'current')
  store.deleteNativeProject(imported.id)
  assert.equal(store.nativeProject(imported.id), null)
  assert.equal(store.nativeFiles(p.id)[0].content, 'current')
})

test('damaged save point metadata refuses restoration without altering current work', () => {
  const p = store.createNativeProject({ name: 'Keep me', slug: 'keep' })
  const f = store.saveNativeFile(p.id, { name: 'notes.md', content: 'safe' })
  const v = store.createNativeVersion(p.id)
  const versions = JSON.parse(localStorage.getItem('yourkly_native_versions'))
  versions[0].label = 'unexpected modification'
  localStorage.setItem('yourkly_native_versions', JSON.stringify(versions))
  assert.equal(store.restoreNativeVersion(p.id, v.id), false)
  assert.equal(store.nativeFile(p.id, f.id).content, 'safe')
})
