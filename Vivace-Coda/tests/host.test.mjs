import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const PLUGIN = new URL('../index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const TUTTI = new URL('../../Vivace-Tutti/index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const SID_A = 'session-11111111-1111-4111-8111-111111111111'
const SID_B = 'session-22222222-2222-4222-8222-222222222222'
const WS_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const STARTUP_GRACE_WAIT_MS = 4300

class FakeWorkspace {
  constructor(id, path, title, sessionIds) {
    this.id = id
    this.path = path
    this.title = title
    this._ids = [...sessionIds]
  }
  get sessionIds() { return this._ids.slice() }
  async detachSession(sessionId) { this._ids = this._ids.filter((id) => id !== sessionId) }
  async attachSession(sessionId) { if (!this._ids.includes(sessionId)) this._ids = [sessionId, ...this._ids] }
  async insertSessionBefore(sessionId, beforeSessionId) {
    this._ids = this._ids.filter((id) => id !== sessionId)
    if (beforeSessionId === undefined) { this._ids.push(sessionId); return }
    const index = this._ids.indexOf(beforeSessionId)
    if (index < 0) throw new Error('anchor is not accounted')
    this._ids.splice(index, 0, sessionId)
  }
}

class Harness {
  constructor(home) {
    this.home = home
    this.sessions = new Map()
    this.agents = new Map()
    this.listeners = new Map()
    this.routes = new Map()
    this.disposers = []
    this.files = new Map()
    this.headers = new Map()
    this.active = new Set()
    this.archiveError = null
    this.registry = this.makeRegistry()
    this.vivace = null
    this.ctx = this.makeCtx()
  }
  makeRegistry() {
    const harness = this
    const registry = {
      workspaces: new Map(),
      archived: [],
      pinned: [],
      get archivedSessionIds() { return registry.archived.slice() },
      get pinnedSessionIds() { return registry.pinned.slice() },
      get(id) { return registry.workspaces.get(id) },
      list() { return [...registry.workspaces.values()] },
      async archiveSession(sessionId) {
        if (registry.archived.includes(sessionId)) return
        if (harness.active.has(sessionId) || harness.archiveError) throw new Error(harness.archiveError ?? 'session has active work')
        registry.archived.push(sessionId)
        registry.pinned = registry.pinned.filter((id) => id !== sessionId)
      },
      async unarchiveSession(sessionId) {
        if (!registry.archived.includes(sessionId)) return
        harness.emit('workspace/session-unarchiving', { sessionId })
        registry.archived = registry.archived.filter((id) => id !== sessionId)
      },
      async pinSession(sessionId) {
        if (registry.pinned.includes(sessionId)) return
        if (registry.archived.includes(sessionId)) throw new Error('cannot pin an archived session')
        const known = harness.sessions.has(sessionId) || harness.agents.has(sessionId) || harness.files.has(sessionId)
        if (!known) throw new Error('unknown session ' + sessionId)
        registry.pinned.unshift(sessionId)
      },
      async unpinSession(sessionId) { registry.pinned = registry.pinned.filter((id) => id !== sessionId) },
    }
    return registry
  }
  addWorkspace(sessionIds) {
    const ws = new FakeWorkspace(WS_ID, join(this.home, 'project'), 'Vivace', sessionIds)
    this.registry.workspaces.set(WS_ID, ws)
    return ws
  }
  writeSession(sessionId, content = 'session-bytes-' + sessionId, header = {}) {
    const file = join(this.home, 'sessions', '--E-Vivace--', sessionId, 'session.v4.jsonl.zstd')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
    this.files.set(sessionId, { path: file, content })
    this.headers.set(sessionId, { id: sessionId, ...header })
    return file
  }
  makeCtx() {
    const harness = this
    const ctx = {
      logger: { warn: (...args) => { harness.warnings.push(args.map(String).join(' ')) } },
      sessions: {
        get: (id) => harness.sessions.get(id),
      },
      agents: {
        get: (id) => harness.agents.get(id),
      },
      sessionPersistence: {
        async list() {
          return [...harness.files.entries()].map(([id, entry]) => ({
            header: harness.headers.get(id) ?? { id },
            location: { kind: 'jsonl', path: entry.path },
          }))
        },
      },
      workspaceRegistry: harness.registry,
      connection: {
        fetch: {
          register(route) { harness.routes.set(route.path, route); return () => harness.routes.delete(route.path) },
        },
      },
      effect(fn) { const dispose = fn(); if (typeof dispose === 'function') harness.disposers.push(dispose) },
      get(name) {
        if (name === 'vivace') return harness.vivace
        if (name === 'workspaceRegistry') return harness.registry
        if (name === 'sessionPersistence') return ctx.sessionPersistence
        if (name === 'compaction') return harness.compaction
        return ctx[name]
      },
      provide(name, value) { if (name === 'vivace') harness.vivace = value },
      on(event, listener) {
        if (!harness.listeners.has(event)) harness.listeners.set(event, new Set())
        harness.listeners.get(event).add(listener)
        const dispose = () => harness.listeners.get(event)?.delete(listener)
        harness.disposers.push(dispose)
        return dispose
      },
    }
    return ctx
  }
  emit(event, payload) { for (const listener of this.listeners.get(event) ?? []) listener(payload) }
  async start() {
    process.env.DSH_HOME = this.home
    const base = await import(pathToFileURL(TUTTI).href + '?base=' + encodeURIComponent(this.home))
    base.apply(this.ctx)
    const mod = await import(pathToFileURL(PLUGIN).href + '?case=' + encodeURIComponent(this.home))
    mod.apply(this.ctx)
    await wait(30)
    return this
  }
  async rpc(method, payload = {}) {
    const route = this.routes.get('/api/' + method)
    assert.ok(route, 'missing route ' + method)
    const response = await route.fetch(new Request('http://127.0.0.1/api/' + method, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId: 'r1', method, payload }),
    }))
    const body = await response.json()
    if (!body.result.ok) {
      const error = new Error(body.result.error.code + ': ' + body.result.error.message)
      error.code = body.result.error.code
      throw error
    }
    return body.result.value
  }
  dispose() { for (const dispose of this.disposers.splice(0)) { try { dispose() } catch { /* ignore */ } } }
}

async function setup(t, sessionIds = [SID_A]) {
  const root = mkdtempSync(join(tmpdir(), 'vc-host-'))
  const home = join(root, 'home')
  mkdirSync(home, { recursive: true })
  const h = new Harness(home)
  h.warnings = []
  for (const id of sessionIds) h.writeSession(id)
  h.addWorkspace(sessionIds)
  t.after(() => { h.dispose(); try { rmSync(root, { recursive: true, force: true }) } catch { /* Windows handles */ } })
  await h.start()
  return h
}

test('cold unarchived session: delete moves the directory, cleans registry, and reports trash entry', async (t) => {
  const h = await setup(t)
  const projCache = join(h.home, 'storages', 'session_projcache', 'sessions', SID_A + '.json')
  mkdirSync(dirname(projCache), { recursive: true })
  writeFileSync(projCache, '{"version":7}')
  const state0 = await h.rpc('vivace-coda.state')
  assert.equal(state0.config.autoCleanEnabled, false)
  assert.equal(state0.pending.length, 0)
  assert.equal(state0.trash.length, 0)

  const result = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '测试会话' })
  assert.equal(result.outcome, 'trashed')
  assert.equal(result.entryId.length, 24)
  assert.equal(existsSync(h.files.get(SID_A).path), false)
  assert.equal(existsSync(projCache), false)
  assert.equal(h.registry.list()[0].sessionIds.includes(SID_A), false)
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal(result.trash.length, 1)
  assert.equal(result.trash[0].title, '测试会话')
  assert.equal(result.pending.length, 0)
  const entryDir = join(h.home, 'vivace-coda', 'trash', result.entryId)
  assert.equal(readFileSync(join(entryDir, SID_A, 'session.v4.jsonl.zstd'), 'utf8'), h.files.get(SID_A).content)

  const restored = await h.rpc('vivace-coda.restore', { entryId: result.entryId })
  assert.equal(restored.outcome, 'restored')
  assert.equal(restored.warning, null)
  assert.equal(readFileSync(h.files.get(SID_A).path, 'utf8'), h.files.get(SID_A).content)
  assert.equal(h.registry.list()[0].sessionIds.includes(SID_A), true)
  assert.equal(restored.trash.length, 0)
})

test('cold archived session: archive mark is cleaned on delete and restored as archived on restore', async (t) => {
  const h = await setup(t)
  h.registry.archived.push(SID_A)
  const deleted = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '已归档的旧会话' })
  assert.equal(deleted.outcome, 'trashed')
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal(deleted.trash[0].originalArchived, true)
  const restored = await h.rpc('vivace-coda.restore', { entryId: deleted.entryId })
  assert.equal(restored.warning, null)
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), true)
  assert.equal(h.registry.list()[0].sessionIds.includes(SID_A), true)
})

test('cold pinned session: pin returns after restore', async (t) => {
  const h = await setup(t)
  h.registry.pinned.push(SID_A)
  const deleted = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '置顶会话' })
  assert.equal(deleted.trash[0].originalPinned, true)
  assert.equal(h.registry.pinnedSessionIds.includes(SID_A), false)
  const restored = await h.rpc('vivace-coda.restore', { entryId: deleted.entryId })
  assert.equal(restored.warning, null)
  assert.equal(h.registry.pinnedSessionIds.includes(SID_A), true)
})

test('deleting a session that was never persisted is refused', async (t) => {
  const h = await setup(t)
  const ghost = 'session-33333333-3333-4333-8333-333333333333'
  await assert.rejects(() => h.rpc('vivace-coda.delete', { sessionId: ghost, title: '空白' }), (e) => e.code === 'SESSION_NOT_PERSISTED')
})

test('a running session is refused and left alone', async (t) => {
  const h = await setup(t)
  h.sessions.set(SID_A, { id: SID_A })
  h.agents.set(SID_A, { id: SID_A, status: 'running' })
  await assert.rejects(() => h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '运行中' }), (e) => e.code === 'SESSION_RUNNING')
  assert.equal(existsSync(h.files.get(SID_A).path), true)
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal((await h.rpc('vivace-coda.state')).pending.length, 0)
})

test('live unarchived idle session: auto-archives, suspends, can be cancelled back to unarchived+pinned', async (t) => {
  const h = await setup(t)
  h.sessions.set(SID_A, { id: SID_A })
  h.agents.set(SID_A, { id: SID_A, status: 'idle' })
  h.registry.pinned.push(SID_A)
  const result = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '刚聊过' })
  assert.equal(result.outcome, 'pending')
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), true)
  assert.equal(h.registry.pinnedSessionIds.includes(SID_A), false)
  assert.equal(result.pending.length, 1)
  assert.equal(result.pending[0].wasArchived, false)
  assert.equal(result.pending[0].autoArchived, true)
  assert.equal(result.pending[0].wasPinned, true)
  assert.equal(existsSync(h.files.get(SID_A).path), true)
  assert.equal(result.trash.length, 0)

  const cancelled = await h.rpc('vivace-coda.cancelPending', { sessionId: SID_A })
  assert.equal(cancelled.outcome, 'cancelled')
  assert.equal(cancelled.pending.length, 0)
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal(h.registry.pinnedSessionIds.includes(SID_A), true)
  await wait(150)
  assert.equal((await h.rpc('vivace-coda.state')).pending.length, 0)
})

test('live already-archived session: suspend does not change archive state; manual unarchive cancels it', async (t) => {
  const h = await setup(t)
  h.writeSession(SID_B, 'b-bytes')
  h.registry.workspaces.get(WS_ID)._ids.push(SID_B)
  h.registry.archived.push(SID_B)
  h.sessions.set(SID_B, { id: SID_B })
  h.agents.set(SID_B, { id: SID_B, status: 'idle' })

  const result = await h.rpc('vivace-coda.delete', { sessionId: SID_B, title: '归档热会话' })
  assert.equal(result.outcome, 'pending')
  assert.equal(result.pending.length, 1)
  assert.equal(result.pending[0].wasArchived, true)
  assert.equal(result.pending[0].autoArchived, false)
  assert.equal(result.trash.length, 0)

  // The user clicks "取消归档" in the sidebar: keep it and abandon deletion.
  await h.registry.unarchiveSession(SID_B)
  await wait(300)
  const state = await h.rpc('vivace-coda.state')
  assert.equal(state.pending.length, 0)
  assert.equal(state.trash.length, 0)
  assert.equal(h.registry.archivedSessionIds.includes(SID_B), false)
  assert.equal(existsSync(h.files.get(SID_B).path), true)
  assert.equal(h.files.get(SID_B).content, 'b-bytes')
})

test('active work refusal while archiving a live idle session reports SESSION_ACTIVE', async (t) => {
  const h = await setup(t)
  h.sessions.set(SID_A, { id: SID_A })
  h.agents.set(SID_A, { id: SID_A, status: 'idle' })
  h.active.add(SID_A)
  await assert.rejects(() => h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '有活动' }), (e) => e.code === 'SESSION_ACTIVE')
  assert.equal((await h.rpc('vivace-coda.state')).pending.length, 0)
  assert.equal(existsSync(h.files.get(SID_A).path), true)
})

test('suspended session moves to trash once released, then restores to its original workspace state', async (t) => {
  const h = await setup(t)
  h.registry.pinned.push(SID_A)
  h.sessions.set(SID_A, { id: SID_A })
  h.agents.set(SID_A, { id: SID_A, status: 'idle' })
  const queued = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '等释放' })
  assert.equal(queued.outcome, 'pending')

  // Host releases the session.
  h.sessions.delete(SID_A)
  h.agents.delete(SID_A)
  h.emit('session/disposed', { id: SID_A })
  await wait(120)
  const state = await h.rpc('vivace-coda.state')
  assert.equal(state.pending.length, 0)
  assert.equal(state.trash.length, 1)
  assert.equal(state.trash[0].sessionId, SID_A)
  assert.equal(existsSync(h.files.get(SID_A).path), false)
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal(h.registry.list()[0].sessionIds.includes(SID_A), false)

  const restored = await h.rpc('vivace-coda.restore', { entryId: state.trash[0].id })
  assert.equal(restored.warning, null)
  assert.equal(existsSync(h.files.get(SID_A).path), true)
  assert.equal(h.registry.list()[0].sessionIds.includes(SID_A), true)
  assert.equal(h.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal(h.registry.pinnedSessionIds.includes(SID_A), true)
  assert.equal(restored.trash.length, 0)
})

test('startup drains pending entries left behind by a previous run', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'vc-restart-'))
  const home = join(root, 'home')
  mkdirSync(home, { recursive: true })
  const first = new Harness(home)
  first.warnings = []
  t.after(() => { first.dispose(); try { rmSync(root, { recursive: true, force: true }) } catch { /* ignore */ } })
  first.writeSession(SID_A)
  first.addWorkspace([SID_A])
  await first.start()
  first.sessions.set(SID_A, { id: SID_A })
  first.agents.set(SID_A, { id: SID_A, status: 'idle' })
  const queued = await first.rpc('vivace-coda.delete', { sessionId: SID_A, title: '跨重启待删' })
  assert.equal(queued.outcome, 'pending')
  first.dispose()

  // Next DSH start: session is cold; the new plugin instance drains pending before serving state.
  const second = new Harness(home)
  second.warnings = []
  t.after(() => second.dispose())
  second.files = first.files
  second.addWorkspace([SID_A])
  second.registry.archived.push(SID_A)
  await second.start()
  // The sweep waits for the renderer's first list pull before moving files.
  const before = await second.rpc('vivace-coda.state')
  assert.equal(before.pending.length, 1)
  assert.equal(before.trash.length, 0)
  assert.equal(existsSync(first.files.get(SID_A).path), true)
  await wait(STARTUP_GRACE_WAIT_MS)
  const state = await second.rpc('vivace-coda.state')
  assert.equal(state.pending.length, 0)
  assert.equal(state.trash.length, 1)
  assert.equal(state.trash[0].title, '跨重启待删')
  assert.equal(existsSync(first.files.get(SID_A).path), false)
  assert.equal(second.registry.archivedSessionIds.includes(SID_A), false)
  assert.equal(second.registry.list()[0].sessionIds.includes(SID_A), false)
})

test('config RPC clamps days, defaults to off, and rejects unusable values', async (t) => {
  const h = await setup(t)
  const enabled = await h.rpc('vivace-coda.setConfig', { autoCleanEnabled: true })
  assert.equal(enabled.config.autoCleanEnabled, true)
  assert.equal(enabled.config.autoCleanDays, 7)
  assert.equal(typeof enabled.nextCheckAt, 'number')
  const clampedHigh = await h.rpc('vivace-coda.setConfig', { autoCleanDays: 999 })
  assert.equal(clampedHigh.config.autoCleanDays, 30)
  const clampedLow = await h.rpc('vivace-coda.setConfig', { autoCleanDays: -3 })
  assert.equal(clampedLow.config.autoCleanDays, 1)
  const rounded = await h.rpc('vivace-coda.setConfig', { autoCleanDays: 2.6 })
  assert.equal(rounded.config.autoCleanDays, 3)
  await assert.rejects(() => h.rpc('vivace-coda.setConfig', { autoCleanDays: '' }), (e) => e.code === 'INVALID_DAYS')
  const off = await h.rpc('vivace-coda.setConfig', { autoCleanEnabled: false })
  assert.equal(off.config.autoCleanEnabled, false)
  assert.equal(off.nextCheckAt, null)
  assert.equal(off.config.autoCleanDays, 3)
})

test('expired trash is removed on startup only when auto clean is enabled', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'vc-auto-'))
  const home = join(root, 'home')
  mkdirSync(home, { recursive: true })
  t.after(() => { try { rmSync(root, { recursive: true, force: true }) } catch { /* ignore */ } })

  const first = new Harness(home)
  first.warnings = []
  first.writeSession(SID_A)
  first.addWorkspace([SID_A])
  await first.start()
  const deleted = await first.rpc('vivace-coda.delete', { sessionId: SID_A, title: '旧回收站' })
  const old = Date.now() - 40 * 24 * 60 * 60 * 1000
  const metaPath = join(home, 'vivace-coda', 'trash', deleted.entryId, 'meta.json')
  const meta = JSON.parse(readFileSync(metaPath, 'utf8'))
  meta.deletedAt = old
  writeFileSync(metaPath, JSON.stringify(meta))
  first.dispose()

  // Default (auto clean off): the old entry survives the next start.
  const off = new Harness(home)
  off.warnings = []
  off.addWorkspace([])
  await off.start()
  off.addWorkspace // no-op to keep shape clear
  assert.equal((await off.rpc('vivace-coda.state')).trash.length, 1)
  off.dispose()

  // Turn auto clean on (30 days) in config.json as if the user applied it in settings.
  const configFile = join(home, 'vivace-coda', 'config.json')
  writeFileSync(configFile, JSON.stringify({ version: 1, autoCleanEnabled: true, autoCleanDays: 30 }))

  const on = new Harness(home)
  on.warnings = []
  t.after(() => on.dispose())
  await on.start()
  await wait(STARTUP_GRACE_WAIT_MS)
  const state = await on.rpc('vivace-coda.state')
  assert.equal(state.trash.length, 0)
  assert.equal(existsSync(join(home, 'vivace-coda', 'trash', deleted.entryId)), false)
})

test('session tree deletion moves subagent and side descendants together, keeps forks, and purge removes session data bundle', async (t) => {
  const h = await setup(t)
  const CHILD = 'session-66666666-6666-4666-8666-666666666666'
  const SIDE = 'session-77777777-7777-4777-8777-777777777777'
  const FORK = 'session-88888888-8888-4888-8888-888888888888'
  h.writeSession(CHILD, 'child-bytes', { parentSession: SID_A, origin: 'subagent' })
  h.writeSession(SIDE, 'side-bytes', { parentSession: SID_A, origin: 'side' })
  h.writeSession(FORK, 'fork-bytes', { parentSession: SID_A })

  const bundleRoot = join(h.home, 'vivace-session-data', 'sessions', SID_A)
  const childBundle = join(bundleRoot, 'children', CHILD, 'plugins', 'demo')
  mkdirSync(childBundle, { recursive: true })
  writeFileSync(join(childBundle, 'state.json'), '{"child":true}')
  writeFileSync(join(bundleRoot, 'manifest.json'), '{"root":true}')
  const workspaceFile = join(h.home, 'workspace-file.txt')
  writeFileSync(workspaceFile, 'keep me')

  const deleted = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '树删除' })
  assert.equal(deleted.outcome, 'trashed')
  assert.equal(deleted.trash.length, 1)
  assert.equal(deleted.trash[0].memberCount, 3)
  assert.equal(existsSync(h.files.get(SID_A).path), false)
  assert.equal(existsSync(h.files.get(CHILD).path), false)
  assert.equal(existsSync(h.files.get(SIDE).path), false)
  assert.equal(existsSync(h.files.get(FORK).path), true)
  const entryDir = join(h.home, 'vivace-coda', 'trash', deleted.entryId)
  assert.equal(existsSync(join(entryDir, SID_A)), true)
  assert.equal(existsSync(join(entryDir, CHILD)), true)
  assert.equal(existsSync(join(entryDir, SIDE)), true)
  assert.equal(existsSync(join(entryDir, FORK)), false)
  assert.equal(existsSync(workspaceFile), true)

  const restored = await h.rpc('vivace-coda.restore', { entryId: deleted.entryId })
  assert.equal(restored.outcome, 'restored')
  assert.equal(restored.warning, null)
  assert.equal(existsSync(h.files.get(SID_A).path), true)
  assert.equal(existsSync(h.files.get(CHILD).path), true)
  assert.equal(existsSync(h.files.get(SIDE).path), true)
  assert.equal(existsSync(h.files.get(FORK).path), true)
  // The session data bundle stays in place for soft-deleted sessions.
  assert.equal(existsSync(join(childBundle, 'state.json')), true)

  const cleaned = []
  const off = h.vivace.files.onCleanup('test-owner', (sessionId) => { cleaned.push(sessionId) })
  const again = await h.rpc('vivace-coda.delete', { sessionId: SID_A, title: '树彻底删除' })
  const purged = await h.rpc('vivace-coda.purge', { entryId: again.entryId })
  assert.equal(purged.outcome, 'purged')
  assert.deepEqual(cleaned, [SID_A, CHILD, SIDE])
  assert.equal(existsSync(bundleRoot), false)
  assert.equal(existsSync(h.files.get(FORK).path), true)
  assert.equal(existsSync(workspaceFile), true)
  assert.equal((await h.rpc('vivace-coda.state')).trash.length, 0)
  off()
})
