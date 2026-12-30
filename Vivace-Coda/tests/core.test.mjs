import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  DAY_MS, DEFAULT_AUTO_CLEAN_DAYS, VERSION, clampAutoCleanDays, formatBytes, isExpired, isValidEntryId,
  isValidSessionId, normalizeConfig, normalizeConfigUpdate, normalizeOriginalRelDir, normalizePendingRecord,
  normalizeTitle, normalizeTrashMeta,
} from '../lib/core.js'
import { createTrashStore } from '../lib/trash.js'

const SID = 'session-4641b4ee-1c5a-4cb5-a4d1-3554b4bd2d25'
const SID2 = 'session-95363927-2583-4cd5-ae3f-3c37b31f35f6'
const WS = '2b307d4b-aec6-4d5e-a35e-e1a54fb6dc4d'

function makeWorkspace() {
  const root = mkdtempSync(join(tmpdir(), 'vc-test-'))
  const home = join(root, 'home')
  mkdirSync(join(home, 'sessions', '--E-Vivace--', SID), { recursive: true })
  mkdirSync(join(home, 'sessions', '--E-Vivace--', SID2), { recursive: true })
  writeFileSync(join(home, 'sessions', '--E-Vivace--', SID, 'session.v4.jsonl.zstd'), 'hello-session-1')
  writeFileSync(join(home, 'sessions', '--E-Vivace--', SID2, 'session.v4.jsonl.zstd'), 'hello-session-2')
  const store = createTrashStore({ home })
  return { root, home, store }
}

function cleanup(root) { rmSync(root, { recursive: true, force: true }) }

function trashInput(home, sessionId, extra = {}) {
  return {
    sessionId,
    sourceDir: join(home, 'sessions', '--E-Vivace--', sessionId),
    meta: {
      title: '收到回复',
      wasArchived: true,
      wasPinned: false,
      workspaceId: WS,
      workspaceTitle: 'Vivace',
      beforeSessionId: null,
      ...extra,
    },
  }
}

test('session and entry id validation blocks traversal shapes', () => {
  assert.equal(isValidSessionId(SID), true)
  assert.equal(isValidSessionId('session-../../evil'), false)
  assert.equal(isValidSessionId('session-4641B4EE-1c5a-4cb5-a4d1-3554b4bd2d25'), true)
  assert.equal(isValidSessionId('x' + SID), false)
  assert.equal(isValidEntryId('20261224T191405-a1b2c3d4'), true)
  assert.equal(isValidEntryId('../20261224T191405-a1b2c3d4'), false)
  assert.equal(isValidEntryId('20261224T191405-a1b2c3d'), false)
})

test('title normalization trims, removes controls and bounds length', () => {
  assert.equal(normalizeTitle('  你好\n世界\u0000  '), '你好 世界')
  assert.equal(normalizeTitle('x'.repeat(300)).length, 200)
  assert.equal(normalizeTitle(undefined), '')
})

test('auto clean days clamp: <1 -> 1, >30 -> 30, decimals round first', () => {
  assert.equal(clampAutoCleanDays(0), 1)
  assert.equal(clampAutoCleanDays(-9), 1)
  assert.equal(clampAutoCleanDays(0.4), 1)
  assert.equal(clampAutoCleanDays(0.6), 1)
  assert.equal(clampAutoCleanDays(1), 1)
  assert.equal(clampAutoCleanDays(1.5), 2)
  assert.equal(clampAutoCleanDays('7'), 7)
  assert.equal(clampAutoCleanDays('29.6'), 30)
  assert.equal(clampAutoCleanDays(30), 30)
  assert.equal(clampAutoCleanDays(30.4), 30)
  assert.equal(clampAutoCleanDays(31), 30)
  assert.equal(clampAutoCleanDays(9999), 30)
  assert.equal(clampAutoCleanDays(''), null)
  assert.equal(clampAutoCleanDays(null), null)
  assert.equal(clampAutoCleanDays('abc'), null)
  assert.equal(clampAutoCleanDays(true), null)
  assert.equal(clampAutoCleanDays(Infinity), null)
})

test('config defaults: auto clean off, seven days; updates clamp and reject garbage', () => {
  assert.deepEqual(normalizeConfig(null), { version: VERSION, autoCleanEnabled: false, autoCleanDays: DEFAULT_AUTO_CLEAN_DAYS })
  assert.deepEqual(normalizeConfig({ autoCleanEnabled: 'yes', autoCleanDays: 999 }), { version: VERSION, autoCleanEnabled: false, autoCleanDays: 30 })
  assert.deepEqual(normalizeConfigUpdate(normalizeConfig(null), { autoCleanEnabled: true }), { version: VERSION, autoCleanEnabled: true, autoCleanDays: 7 })
  assert.deepEqual(normalizeConfigUpdate(normalizeConfig(null), { autoCleanEnabled: true, autoCleanDays: 0 }), { version: VERSION, autoCleanEnabled: true, autoCleanDays: 1 })
  assert.deepEqual(normalizeConfigUpdate(normalizeConfig({ autoCleanEnabled: true, autoCleanDays: 12 }), { autoCleanEnabled: false }), { version: VERSION, autoCleanEnabled: false, autoCleanDays: 12 })
  assert.equal(normalizeConfigUpdate(normalizeConfig(null), { autoCleanDays: '' }), null)
  assert.equal(normalizeConfigUpdate(normalizeConfig(null), { autoCleanDays: 'abc' }), null)
})

test('original relative directory must stay under sessions and end with the same session id', () => {
  assert.equal(normalizeOriginalRelDir('sessions/--E-Vivace--/' + SID, SID), 'sessions/--E-Vivace--/' + SID)
  assert.equal(normalizeOriginalRelDir('sessions\\--E-Vivace--\\' + SID, SID), 'sessions/--E-Vivace--/' + SID)
  assert.equal(normalizeOriginalRelDir('sessions/../outside/' + SID, SID), null)
  assert.equal(normalizeOriginalRelDir('C:/sessions/--x--/' + SID, SID), null)
  assert.equal(normalizeOriginalRelDir('/sessions/--x--/' + SID, SID), null)
  assert.equal(normalizeOriginalRelDir('sessions/--x--/' + SID2, SID), null)
  assert.equal(normalizeOriginalRelDir('other/--x--/' + SID, SID), null)
  assert.equal(normalizeOriginalRelDir('sessions/' + SID, SID), null)
})

test('expiry compares against deletedAt in whole days', () => {
  const now = 2_000_000_000_000
  assert.equal(isExpired(now - 7 * DAY_MS, now, 7), true)
  assert.equal(isExpired(now - 7 * DAY_MS + 1, now, 7), false)
  assert.equal(isExpired(now - 30 * DAY_MS, now, 30), true)
  assert.equal(isExpired(null, now, 7), false)
  assert.equal(isExpired(now, now, null), false)
})

test('formatBytes is a stable display helper', () => {
  assert.equal(formatBytes(0), '0 B')
  assert.equal(formatBytes(1024), '1.0 KB')
  assert.equal(formatBytes(77_033), '75 KB')
  assert.equal(formatBytes(1024 * 1024), '1.0 MB')
})

test('malformed meta and pending records are rejected or normalized', () => {
  const base = {
    version: VERSION, id: '20261224T191405-a1b2c3d4', sessionId: SID, title: '  t\n ', originalRelDir: 'sessions/--E-Vivace--/' + SID,
    status: 'moving', createdAt: 1, deletedAt: null, sizeBytes: 12,
  }
  const meta = normalizeTrashMeta({ ...base, title: '  a\nb  ' })
  assert.equal(meta.title, 'a b')
  assert.equal(normalizeTrashMeta({ ...base, id: 'bad' }), null)
  assert.equal(normalizeTrashMeta({ ...base, version: 2 }), null)
  assert.equal(normalizeTrashMeta({ ...base, originalRelDir: 'sessions/../' + SID }), null)
  assert.equal(normalizeTrashMeta({ ...base, status: 'deleted' }), null)
  const rec = normalizePendingRecord({ sessionId: SID, title: 'x', requestedAt: 5 })
  assert.equal(rec.autoArchived, false)
  assert.equal(rec.workspaceId, null)
  assert.equal(normalizePendingRecord({ sessionId: 'nope' }), null)
})

test('config persists through the store and clamps entered values', () => {
  const { root, store } = makeWorkspace()
  try {
    const initial = store.readConfig()
    assert.equal(initial.autoCleanEnabled, false)
    assert.equal(initial.autoCleanDays, 7)
    assert.equal(existsSync(store.configFile), false)
    assert.equal(store.saveConfig({ autoCleanEnabled: true, autoCleanDays: 0 }).autoCleanDays, 1)
    assert.equal(store.readConfig().autoCleanDays, 1)
    assert.equal(store.saveConfig({ autoCleanEnabled: true, autoCleanDays: 999 }).autoCleanDays, 30)
    assert.equal(store.saveConfig({ autoCleanEnabled: false }).autoCleanDays, 30)
    assert.equal(store.readConfig().autoCleanEnabled, false)
    assert.throws(() => store.saveConfig({ autoCleanDays: '' }), (error) => error.code === 'INVALID_DAYS')
    assert.equal(store.readConfig().autoCleanDays, 30)
  } finally { cleanup(root) }
})

test('pending list persists, normalizes and deduplicates', () => {
  const { root, store } = makeWorkspace()
  try {
    assert.deepEqual(store.readPending(), [])
    const saved = store.writePending([
      { sessionId: SID, title: ' A ', autoArchived: true, wasArchived: false, wasPinned: false, workspaceId: WS, workspaceTitle: 'Vivace' },
      { sessionId: SID, title: 'duplicate' },
      { sessionId: 'bad' },
      { sessionId: SID2, title: 'B', wasArchived: true },
    ])
    assert.equal(saved.length, 2)
    const loaded = store.readPending()
    assert.equal(loaded[0].title, 'A')
    assert.equal(loaded[0].autoArchived, true)
    assert.equal(loaded[1].wasArchived, true)
  } finally { cleanup(root) }
})

test('cold move is atomic: original leaves, journal and full directory land in trash', () => {
  const { root, home, store } = makeWorkspace()
  try {
    const entry = store.moveToTrash(trashInput(home, SID))
    assert.equal(entry.status, 'trashed')
    assert.ok(entry.deletedAt > 0)
    assert.equal(entry.sizeBytes, 'hello-session-1'.length)
    assert.equal(entry.originalRelDir, 'sessions/--E-Vivace--/' + SID)
    assert.equal(existsSync(join(home, 'sessions', '--E-Vivace--', SID)), false)
    assert.equal(readFileSync(join(entry.movedDir, 'session.v4.jsonl.zstd'), 'utf8'), 'hello-session-1')
    assert.equal(JSON.parse(readFileSync(join(entry.entryDir, 'meta.json'), 'utf8')).status, 'trashed')
    const listed = store.listTrash()
    assert.equal(listed.length, 1)
    assert.equal(listed[0].id, entry.id)
    assert.equal(listed[0].sessionId, SID)
    assert.equal(listed[0].title, '收到回复')
  } finally { cleanup(root) }
})

test('a missing or outside source never creates a trash entry', () => {
  const { root, home, store } = makeWorkspace()
  try {
    assert.throws(() => store.moveToTrash(trashInput(home, 'session-00000000-0000-0000-0000-000000000000')), (e) => e.code === 'SESSION_DIR_MISSING')
    const outside = mkdtempSync(join(tmpdir(), 'vc-outside-'))
    try {
      assert.throws(() => store.moveToTrash({ sessionId: SID, sourceDir: outside, meta: {} }), (e) => e.code === 'BAD_SESSION_PATH')
      assert.equal(existsSync(outside), true)
    } finally { cleanup(outside) }
    assert.equal(existsSync(store.trashDir) ? store.listTrash().length : 0, 0)
  } finally { cleanup(root) }
})

test('restore puts the exact bytes back, removes the entry, and refuses to overwrite', () => {
  const { root, home, store } = makeWorkspace()
  try {
    const entry = store.moveToTrash(trashInput(home, SID))
    // Simulate something already occupying the old path: restore must refuse.
    mkdirSync(join(home, 'sessions', '--E-Vivace--', SID), { recursive: true })
    writeFileSync(join(home, 'sessions', '--E-Vivace--', SID, 'occupied.txt'), 'do-not-touch')
    assert.throws(() => store.restoreEntry(entry.id), (e) => e.code === 'RESTORE_TARGET_EXISTS')
    assert.equal(readFileSync(join(entry.movedDir, 'session.v4.jsonl.zstd'), 'utf8'), 'hello-session-1')
    rmSync(join(home, 'sessions', '--E-Vivace--', SID), { recursive: true, force: true })
    const restored = store.restoreEntry(entry.id)
    assert.equal(restored.sessionId, SID)
    assert.equal(readFileSync(join(home, 'sessions', '--E-Vivace--', SID, 'session.v4.jsonl.zstd'), 'utf8'), 'hello-session-1')
    assert.equal(existsSync(entry.entryDir), false)
    assert.deepEqual(store.listTrash(), [])
    assert.throws(() => store.restoreEntry(entry.id), (e) => e.code === 'ENTRY_NOT_FOUND')
  } finally { cleanup(root) }
})

test('restore recreates a missing workspace directory layer', () => {
  const { root, home, store } = makeWorkspace()
  try {
    const entry = store.moveToTrash(trashInput(home, SID))
    rmSync(join(home, 'sessions', '--E-Vivace--'), { recursive: true, force: true })
    store.restoreEntry(entry.id)
    assert.equal(readFileSync(join(home, 'sessions', '--E-Vivace--', SID, 'session.v4.jsonl.zstd'), 'utf8'), 'hello-session-1')
  } finally { cleanup(root) }
})

test('purge only removes real trashed entries and emptyTrash clears them', () => {
  const { root, home, store } = makeWorkspace()
  try {
    const a = store.moveToTrash(trashInput(home, SID))
    const b = store.moveToTrash(trashInput(home, SID2))
    assert.throws(() => store.purgeEntry('../' + a.id), (e) => e.code === 'ENTRY_NOT_FOUND')
    store.purgeEntry(a.id)
    assert.equal(existsSync(a.entryDir), false)
    assert.equal(store.listTrash().length, 1)
    const empty = store.emptyTrash()
    assert.equal(empty.removed.length, 1)
    assert.equal(empty.failed.length, 0)
    assert.deepEqual(store.listTrash(), [])
    assert.equal(store.getEntry(b.id), null)
  } finally { cleanup(root) }
})

test('auto purge removes only entries past the retention window', () => {
  const { root, home, store } = makeWorkspace()
  try {
    const old = store.moveToTrash(trashInput(home, SID))
    const recent = store.moveToTrash(trashInput(home, SID2))
    const oldMetaPath = join(old.entryDir, 'meta.json')
    const oldMeta = JSON.parse(readFileSync(oldMetaPath, 'utf8'))
    oldMeta.deletedAt = Date.now() - 8 * DAY_MS
    writeFileSync(oldMetaPath, JSON.stringify(oldMeta))
    const result = store.purgeExpired({ days: 7 })
    assert.deepEqual(result.removed, [old.id])
    assert.equal(existsSync(old.entryDir), false)
    assert.equal(store.listTrash().length, 1)
    assert.equal(store.listTrash()[0].id, recent.id)
    // seven-day boundary: one millisecond short is kept
    const recentMetaPath = join(recent.entryDir, 'meta.json')
    const recentMeta = JSON.parse(readFileSync(recentMetaPath, 'utf8'))
    recentMeta.deletedAt = Date.now() - 7 * DAY_MS + 60_000
    writeFileSync(recentMetaPath, JSON.stringify(recentMeta))
    assert.equal(store.purgeExpired({ days: 7 }).removed.length, 0)
  } finally { cleanup(root) }
})

test('reconcile recovers a crash after the rename but before meta said trashed', async () => {
  const { root, home, store } = makeWorkspace()
  try {
    const entry = store.moveToTrash(trashInput(home, SID))
    const metaPath = join(entry.entryDir, 'meta.json')
    const meta = JSON.parse(readFileSync(metaPath, 'utf8'))
    meta.status = 'moving'
    meta.deletedAt = null
    writeFileSync(metaPath, JSON.stringify(meta))
    assert.equal(store.listTrash().length, 0)
    await store.reconcileTrash()
    const listed = store.listTrash()
    assert.equal(listed.length, 1)
    assert.equal(listed[0].status, 'trashed')
    assert.ok(listed[0].deletedAt > 0)
  } finally { cleanup(root) }
})

test('reconcile removes a staging journal when the rename never happened', async () => {
  const { root, home, store } = makeWorkspace()
  try {
    const entryId = '20261224T191405-deadbeef'
    const entryDir = join(store.trashDir, entryId)
    mkdirSync(entryDir, { recursive: true })
    writeFileSync(join(entryDir, 'meta.json'), JSON.stringify({
      version: VERSION, id: entryId, sessionId: SID, title: 'x', originalRelDir: 'sessions/--E-Vivace--/' + SID,
      status: 'moving', createdAt: 1, deletedAt: null, sizeBytes: 0,
    }))
    await store.reconcileTrash()
    assert.equal(existsSync(entryDir), false)
    assert.equal(existsSync(join(home, 'sessions', '--E-Vivace--', SID)), true)
    assert.deepEqual(store.listTrash(), [])
  } finally { cleanup(root) }
})

test('reconcile retries registration cleanup flagged as pending', async () => {
  const { root, home, store } = makeWorkspace()
  try {
    const entry = store.moveToTrash(trashInput(home, SID))
    store.markCleanupPending(entry.id, true)
    assert.equal(store.listTrash()[0].cleanupPending, true)
    let attempts = 0
    await store.reconcileTrash({ onCleanup: async () => { attempts++; throw new Error('registry busy') } })
    assert.equal(attempts, 1)
    assert.equal(store.listTrash()[0].cleanupPending, true)
    await store.reconcileTrash({ onCleanup: async (meta) => { assert.equal(meta.sessionId, SID) } })
    assert.equal(store.listTrash()[0].cleanupPending, false)
    await store.reconcileTrash({ onCleanup: async () => { throw new Error('should not run again') } })
  } finally { cleanup(root) }
})

test('entry names and metadata cannot point restore outside the trash or sessions roots', () => {
  const { root, home, store } = makeWorkspace()
  try {
    const outside = join(root, 'outside.txt')
    writeFileSync(outside, 'keep')
    // forged id as a directory name
    const forgedDir = join(store.trashDir, '..', 'forged')
    mkdirSync(forgedDir, { recursive: true })
    assert.throws(() => store.restoreEntry('..'), (e) => e.code === 'ENTRY_NOT_FOUND')
    assert.equal(store.getEntry('..'), null)
    // malformed originalRelDir is ignored by listing and cannot be restored
    const entryId = '20261224T191405-badc0ffe'
    const entryDir = join(store.trashDir, entryId)
    mkdirSync(join(entryDir, SID), { recursive: true })
    writeFileSync(join(entryDir, 'meta.json'), JSON.stringify({
      version: VERSION, id: entryId, sessionId: SID, title: 'x', originalRelDir: 'sessions/../../outside/' + SID,
      status: 'trashed', createdAt: 1, deletedAt: Date.now(), sizeBytes: 1,
    }))
    assert.equal(store.listTrash().length, 0)
    assert.throws(() => store.restoreEntry(entryId), (e) => e.code === 'ENTRY_NOT_FOUND')
    assert.equal(readFileSync(outside, 'utf8'), 'keep')
  } finally { cleanup(root) }
})
