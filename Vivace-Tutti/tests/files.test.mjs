import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const ROOT_ID = 'session-11111111-1111-4111-8111-111111111111'
const CHILD_ID = 'session-22222222-2222-4222-8222-222222222222'
const SIDE_ID = 'session-33333333-3333-4333-8333-333333333333'
const GRAND_ID = 'session-44444444-4444-4444-8444-444444444444'
const FORK_ID = 'session-55555555-5555-4555-8555-555555555555'

function makeHost({ home, dataRoot } = {}) {
  const state = {
    home,
    dataRoot,
    provided: new Map(),
    live: new Map(),
    snapshots: [],
    warnings: [],
  }
  if (dataRoot) {
    mkdirSync(join(home, 'vivace-tutti'), { recursive: true })
    writeFileSync(join(home, 'vivace-tutti', 'config.json'), JSON.stringify({ sessionDataRoot: dataRoot }))
  }
  const header = (id, parentSession, origin) => ({ id, parentSession, origin })
  const ctx = {
    sessions: {
      get: (id) => state.live.get(id),
      list: () => [...state.live.values()],
    },
    agents: { get: () => undefined },
    systemPrompt: { section: () => () => {} },
    connection: { fetch: { register: () => () => {} } },
    logger: { warn: (...args) => state.warnings.push(args.map(String).join(' ')) },
    get(name) {
      if (state.provided.has(name)) return state.provided.get(name)
      if (name === 'sessionPersistence') {
        return { async list() { return state.snapshots.map((item) => ({ header: item, location: null })) } }
      }
      if (name === 'workspaceRegistry') return undefined
      if (name === 'compaction') return undefined
      return undefined
    },
    on() { return () => {} },
    provide(name, value) { state.provided.set(name, value); return () => state.provided.delete(name) },
  }
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try { apply(ctx) } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
  }
  return { api: state.provided.get('vivace'), state, header }
}

test('session data root can be customized and session bundles nest subagents under parents', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'vt-files-'))
  const home = join(root, 'home')
  const customRoot = join(root, 'custom-data')
  mkdirSync(home, { recursive: true })
  t.after(() => { try { rmSync(root, { recursive: true, force: true }) } catch { /* ignore */ } })
  const { api, state, header } = makeHost({ home, dataRoot: customRoot })
  assert.equal(api.paths.sessionDataRoot(), customRoot)
  assert.equal(api.files.root(), customRoot)

  const rootHeader = header(ROOT_ID, undefined, undefined)
  const childHeader = header(CHILD_ID, ROOT_ID, 'subagent')
  const sideHeader = header(SIDE_ID, ROOT_ID, 'side')
  const grandHeader = header(GRAND_ID, CHILD_ID, 'subagent')
  const forkHeader = header(FORK_ID, ROOT_ID, undefined)
  state.live.set(ROOT_ID, { header: rootHeader })
  state.live.set(CHILD_ID, { header: childHeader })
  state.live.set(SIDE_ID, { header: sideHeader })
  state.live.set(GRAND_ID, { header: grandHeader })
  state.snapshots = [rootHeader, childHeader, sideHeader, grandHeader, forkHeader]

  assert.deepEqual(await api.sessions.meta(ROOT_ID), { id: ROOT_ID, parentSession: null, origin: null })
  assert.deepEqual(await api.sessions.meta(CHILD_ID), { id: CHILD_ID, parentSession: ROOT_ID, origin: 'subagent' })
  assert.deepEqual(await api.sessions.meta(SIDE_ID), { id: SIDE_ID, parentSession: ROOT_ID, origin: 'side' })
  assert.equal(await api.sessions.meta('session-missing'), null)

  const tree = await api.sessions.tree(ROOT_ID)
  assert.deepEqual(tree.members, [ROOT_ID, CHILD_ID, SIDE_ID, GRAND_ID])
  assert.deepEqual(tree.forks, [FORK_ID])

  const rootDir = join(customRoot, 'sessions', ROOT_ID)
  const childDir = join(rootDir, 'children', CHILD_ID)
  const grandDir = join(childDir, 'children', GRAND_ID)
  assert.equal(api.files.rootBundleDir(ROOT_ID), rootDir)
  assert.equal(api.files.sessionDir(ROOT_ID), rootDir)
  assert.equal(api.files.sessionDir(CHILD_ID), childDir)
  assert.equal(api.files.sessionDir(SIDE_ID), join(rootDir, 'children', SIDE_ID))
  assert.equal(api.files.sessionDir(FORK_ID), join(customRoot, 'sessions', FORK_ID))
  // sessionDir() without create must not materialize anything.
  assert.equal(existsSync(rootDir), false)
  assert.equal(existsSync(join(customRoot, 'sessions', FORK_ID)), false)

  // A non-live child still falls back safely to a top-level bundle.
  state.live.delete(GRAND_ID)
  assert.equal(api.files.sessionDir(GRAND_ID), join(customRoot, 'sessions', GRAND_ID))
  state.live.set(GRAND_ID, { header: grandHeader })
  assert.equal(api.files.sessionDir(GRAND_ID), grandDir)

  const pluginDir = api.files.pluginDir(CHILD_ID, 'demo-plugin')
  assert.equal(pluginDir, join(childDir, 'plugins', 'demo-plugin'))
  assert.equal(existsSync(pluginDir), true)
  const missingPlugin = api.files.pluginDir(ROOT_ID, 'no-create', { create: false })
  assert.equal(existsSync(missingPlugin), false)
  const plugin = api.files.pluginDir(ROOT_ID, 'vivace-prelude')
  writeFileSync(join(plugin, 'state.json'), '{}')
  const manifest = JSON.parse(readFileSync(join(childDir, 'manifest.json'), 'utf8'))
  assert.equal(manifest.sessionId, CHILD_ID)
  assert.equal(manifest.parentSession, ROOT_ID)
  assert.equal(manifest.origin, 'subagent')
  assert.equal(existsSync(join(rootDir, 'manifest.json')), true)

  const tmp = api.files.tmpDir(SIDE_ID, 'owner')
  const cache = api.files.cacheDir(SIDE_ID)
  assert.equal(existsSync(tmp), true)
  assert.equal(existsSync(cache), true)

  // Cleanup hooks run for every requested session and isolate failures.
  const seen = []
  const off = api.files.onCleanup('demo', async (sessionId) => { seen.push(sessionId) })
  api.files.onCleanup('broken', () => { throw new Error('boom') })
  const result = await api.files.runCleanup([ROOT_ID, CHILD_ID, CHILD_ID, 'bad id'])
  assert.deepEqual(seen, [ROOT_ID, CHILD_ID])
  assert.equal(result.ok, false)
  assert.equal(result.errors.length, 2)
  off()
  await api.files.runCleanup([SIDE_ID])
  assert.deepEqual(seen, [ROOT_ID, CHILD_ID])

  // Removing the root bundle removes nested child/side bundles with it.
  assert.equal(api.files.rootBundleExists(ROOT_ID), true)
  assert.equal(api.files.removeSessionBundle(ROOT_ID), true)
  assert.equal(existsSync(rootDir), false)
  assert.equal(api.files.rootBundleExists(ROOT_ID), false)
  assert.equal(api.files.removeSessionBundle(ROOT_ID), false)
  assert.throws(() => api.files.pluginDir('../escape', 'demo'), (error) => error.code === 'INVALID_ARGUMENT')
  assert.throws(() => api.files.pluginDir(ROOT_ID, '../escape'), (error) => error.code === 'INVALID_ARGUMENT')
})
