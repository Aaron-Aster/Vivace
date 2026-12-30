import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const TUTTI = new URL('../../Vivace-Tutti/index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const PLUGIN = new URL('../index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const SID = 'session-44444444-4444-4444-8444-444444444444'

function makeEvents() {
  const events = []
  const nodes = []
  const add = (type, data, surface = true, seq = events.length) => {
    const event = { type, seq, time: 1000 + seq, data }
    events.push(event)
    if (surface) nodes.push(seq)
    return event
  }
  add('turn/start', { turn: 1 }, false)
  add('user/message', { role: 'user', content: 'u1', source: { kind: 'user' } })
  add('assistant/message', { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: 'a1' }], source: { kind: 'model' } } })
  add('turn/end', { turn: 1, reason: { kind: 'completed' } }, false)
  add('turn/start', { turn: 2 }, false)
  add('user/message', { role: 'user', content: 'u2', source: { kind: 'user' } })
  add('assistant/message', { turn: 2, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: 'a2' }], source: { kind: 'model' } } })
  add('turn/end', { turn: 2, reason: { kind: 'completed' } }, false)
  add('turn/start', { turn: 3 }, false)
  add('user/message', { role: 'user', content: 'u3', source: { kind: 'user' } })
  add('assistant/message', { turn: 3, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: 'a3' }], source: { kind: 'model' } } })
  add('turn/end', { turn: 3, reason: { kind: 'completed' } }, false)
  return { events, nodes }
}

function makeHost() {
  const home = mkdtempSync(join(tmpdir(), 'vp-host-'))
  const { events, nodes } = makeEvents()
  const state = {
    provided: new Map(),
    routes: new Map(),
    listeners: new Map(),
    warnings: [],
    sessions: new Map(),
    agents: new Map(),
    promptSections: [],
    compactCalls: [],
    effectDisposers: [],
    home,
  }
  const live = {
    seq: events.length,
    surface: { nodes, replaceGeneration: 0, contentGeneration: 0 },
    snapshotEvents: () => events,
    eventAt: (seq) => events.find((event) => event.seq === seq),
  }
  state.sessions.set(SID, live)
  state.agents.set(SID, { id: SID, status: 'idle' })
  const compaction = {
    async compactRegion(startSeq, endSeq, agent, signal) {
      state.compactCalls.push({ startSeq, endSeq, agent, signal })
      return { summary: [{ text: 'SUM' }], shadowedSeqs: [1, 2, 3], shadowedTokenCount: 12 }
    },
  }
  const connection = {
    fetch: {
      register(route) { state.routes.set(route.path, route); return () => state.routes.delete(route.path) },
    },
  }
  const systemPrompt = {
    section(section) {
      state.promptSections.push(section)
      return () => { state.promptSections = state.promptSections.filter((item) => item !== section) }
    },
  }
  const context = {
    connection,
    sessions: { get: (id) => state.sessions.get(id) },
    agents: { get: (id) => state.agents.get(id) },
    systemPrompt,
    logger: { warn: (...args) => state.warnings.push(args.map(String).join(' ')) },
    get(name) {
      if (state.provided.has(name)) return state.provided.get(name)
      if (name === 'compaction') return compaction
      if (name === 'workspaceRegistry' || name === 'sessionPersistence') return undefined
      return context[name]
    },
    on(event, listener) {
      if (!state.listeners.has(event)) state.listeners.set(event, new Set())
      state.listeners.get(event).add(listener)
      return () => state.listeners.get(event)?.delete(listener)
    },
    provide(name, value) {
      state.provided.set(name, value)
      return () => state.provided.delete(name)
    },
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') state.effectDisposers.push(dispose)
      return typeof dispose === 'function' ? dispose : () => {}
    },
  }
  return { home, state, context, events, nodes }
}

async function rpc(route, method, payload) {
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

async function setup(t) {
  const host = makeHost()
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = host.home
  t.after(() => {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    for (const dispose of host.state.effectDisposers.splice(0)) { try { dispose() } catch { /* ignore */ } }
    try { rmSync(host.home, { recursive: true, force: true }) } catch { /* Windows handles */ }
  })
  const base = await import(pathToFileURL(TUTTI).href + '?base=' + encodeURIComponent(host.home))
  base.apply(host.context)
  const prelude = await import(pathToFileURL(PLUGIN).href + '?case=' + encodeURIComponent(host.home))
  prelude.apply(host.context)
  const route = (method) => {
    const found = host.state.routes.get('/api/' + method)
    assert.ok(found, 'missing route ' + method)
    return found
  }
  return { ...host, route }
}

test('Prelude host runs through Tutti: cards, prompt section, preview, message detail and compaction', async (t) => {
  const h = await setup(t)
  const routes = ['state', 'mutate', 'preview', 'message', 'compact', 'cancelCompact']
  for (const name of routes) h.route('vivace-prelude.' + name)
  assert.equal(h.state.promptSections.length, 1)
  const section = h.state.promptSections[0]
  assert.equal(section.name, 'vivace-prelude')
  assert.equal(section.order, 11000)
  assert.equal(section.interpolate, false)
  assert.equal(section.text({ session: { id: SID } }), '')

  // Base-enforced sessionId validation on Prelude routes.
  const invalid = await (await h.route('vivace-prelude.state').fetch(new Request('http://127.0.0.1/api/vivace-prelude.state', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'client-request', rpcId: 'r1', method: 'vivace-prelude.state', payload: {} }),
  }))).json()
  assert.equal(invalid.result.error.code, 'INVALID_ARGUMENT')
  assert.equal(invalid.result.error.message, 'INVALID_SESSION')

  const empty = await rpc(h.route('vivace-prelude.state'), 'vivace-prelude.state', { sessionId: SID })
  assert.deepEqual(empty.cards, [])
  assert.deepEqual(empty.injected, [])
  assert.equal(empty.keepTurns, 2)

  const created = await rpc(h.route('vivace-prelude.mutate'), 'vivace-prelude.mutate', {
    sessionId: SID, action: 'createCard', title: '规则一', body: '正文内容', kind: 'rule', x: 10, y: 20,
  })
  assert.equal(created.cards.length, 1)
  const cardId = created.cards[0].id
  assert.equal(created.cards[0].title, '规则一')

  const injected = await rpc(h.route('vivace-prelude.mutate'), 'vivace-prelude.mutate', {
    sessionId: SID, action: 'inject', id: cardId,
  })
  assert.deepEqual(injected.injected, [cardId])
  const promptText = section.text({ session: { id: SID } })
  assert.match(promptText, /Vivace Prelude · 本会话注入/)
  assert.match(promptText, /## 规则一/)
  assert.match(promptText, /正文内容/)

  const kept = await rpc(h.route('vivace-prelude.mutate'), 'vivace-prelude.mutate', {
    sessionId: SID, action: 'setKeepTurns', keepTurns: 3,
  })
  assert.equal(kept.keepTurns, 3)
  assert.equal(section.text({ session: { id: SID } }), promptText)
  const stateFile = join(h.home, 'vivace-prelude', 'state.json')
  assert.equal(existsSync(stateFile), true)
  assert.equal(JSON.parse(readFileSync(stateFile, 'utf8')).prefs.keepTurns, 3)

  // Preview / detail via the base's live-session snapshot.
  const preview = await rpc(h.route('vivace-prelude.preview'), 'vivace-prelude.preview', { sessionId: SID, keepTurns: 1 })
  assert.equal(preview.available, true)
  assert.equal(typeof preview.revision, 'string')
  assert.ok(preview.revision.length > 0)
  assert.equal(preview.items.some((item) => item.status === 'compact' && item.role === 'user'), true)
  assert.equal(preview.items.some((item) => item.status === 'compact' && item.role === 'assistant'), true)
  assert.equal(preview.items.some((item) => item.status === 'keep' && item.text === 'a3'), true)

  const detail = await rpc(h.route('vivace-prelude.message'), 'vivace-prelude.message', { sessionId: SID, seq: 10 })
  assert.equal(detail.role, 'assistant')
  assert.equal(detail.text, 'a3')
  await assert.rejects(() => rpc(h.route('vivace-prelude.message'), 'vivace-prelude.message', { sessionId: SID, seq: 999 }), (error) => error.code === 'MESSAGE_NOT_FOUND')

  // Schedule compaction, then let the base's pre-step hook run it.
  const scheduled = await rpc(h.route('vivace-prelude.compact'), 'vivace-prelude.compact', {
    sessionId: SID, revision: preview.revision, keepTurns: 1,
  })
  assert.equal(scheduled.scheduled, true)
  assert.equal(scheduled.pending.phase, 'scheduled')
  const signal = new AbortController().signal
  let nextCalls = 0
  const listeners = [...h.state.listeners.get('agent/pre-step')]
  assert.equal(listeners.length, 1)
  const nextResult = await listeners[0]({ agent: { id: SID }, turn: 4, signal }, () => { nextCalls++; return 'NEXT' })
  assert.equal(nextResult, 'NEXT')
  assert.equal(nextCalls, 1)
  assert.equal(h.state.compactCalls.length, 1)
  assert.equal(h.state.compactCalls[0].startSeq, 1) // first user message, not turn/start
  assert.equal(h.state.compactCalls[0].endSeq, 6) // last assistant before kept turn 3
  assert.equal(h.state.compactCalls[0].agent, h.state.agents.get(SID))
  assert.equal(h.state.compactCalls[0].signal.aborted, false)

  const after = await rpc(h.route('vivace-prelude.preview'), 'vivace-prelude.preview', { sessionId: SID, keepTurns: 1 })
  assert.equal(after.pending.phase, 'done')
  assert.deepEqual(after.pending.result, { compacted: true, replaced: 3, shadowedTokens: 12, summaryChars: 3 })
})

test('Prelude host degrades on non-live sessions and failed compaction without blocking the turn', async (t) => {
  const h = await setup(t)
  const offSection = h.state.promptSections[0]
  assert.equal(offSection.text({ session: { id: 'missing' } }), '')

  const preview = await rpc(h.route('vivace-prelude.preview'), 'vivace-prelude.preview', { sessionId: 'missing', keepTurns: 2 })
  assert.equal(preview.available, false)
  assert.equal(preview.reason, 'SESSION_NOT_LIVE')
  assert.equal(preview.pending, null)

  await assert.rejects(
    () => rpc(h.route('vivace-prelude.message'), 'vivace-prelude.message', { sessionId: 'missing', seq: 0 }),
    (error) => error.code === 'SESSION_NOT_LIVE',
  )
  await assert.rejects(
    () => rpc(h.route('vivace-prelude.compact'), 'vivace-prelude.compact', { sessionId: 'missing', revision: 'x', keepTurns: 2 }),
    (error) => error.code === 'SESSION_NOT_LIVE',
  )

  // Force a compaction failure through the fallback handler and confirm next() still runs.
  await rpc(h.route('vivace-prelude.state'), 'vivace-prelude.state', { sessionId: SID })
  const previewLive = await rpc(h.route('vivace-prelude.preview'), 'vivace-prelude.preview', { sessionId: SID, keepTurns: 1 })
  const scheduled = await rpc(h.route('vivace-prelude.compact'), 'vivace-prelude.compact', {
    sessionId: SID, revision: previewLive.revision, keepTurns: 1,
  })
  assert.equal(scheduled.scheduled, true)
  h.state.agents.delete(SID)
  let nextCalls = 0
  await [...h.state.listeners.get('agent/pre-step')][0]({ agent: { id: SID }, turn: 4, signal: new AbortController().signal }, () => { nextCalls++; return 'OK' })
  assert.equal(nextCalls, 1)
  h.state.agents.set(SID, { id: SID, status: 'idle' })
  const after = await rpc(h.route('vivace-prelude.preview'), 'vivace-prelude.preview', { sessionId: SID, keepTurns: 1 })
  assert.equal(after.pending.phase, 'error')
})

test('old single-file Prelude state migrates into the session data bundle without losing cards', async (t) => {
  const host = makeHost()
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = host.home
  t.after(() => {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    for (const dispose of host.state.effectDisposers.splice(0)) { try { dispose() } catch { /* ignore */ } }
    try { rmSync(host.home, { recursive: true, force: true }) } catch { /* Windows handles */ }
  })
  const oldDir = join(host.home, 'vivace-prelude')
  mkdirSync(oldDir, { recursive: true })
  const oldState = {
    version: 1,
    meta: { importedLegacy: true, pendingLegacy: [] },
    prefs: { keepTurns: 2 },
    sessions: {
      [SID]: {
        cards: [{ id: 'card-old1', title: '旧卡', body: '旧正文', kind: 'rule', x: 20, y: 30, createdAt: 100, updatedAt: 200 }],
        injected: ['card-old1'],
        view: { x: 1, y: 2, zoom: 1 },
      },
    },
  }
  writeFileSync(join(oldDir, 'state.json'), JSON.stringify(oldState))
  const base = await import(pathToFileURL(TUTTI).href + '?base=' + encodeURIComponent(host.home))
  base.apply(host.context)
  const prelude = await import(pathToFileURL(PLUGIN).href + '?case=' + encodeURIComponent(host.home))
  prelude.apply(host.context)
  const state = await rpc(host.state.routes.get('/api/vivace-prelude.state'), 'vivace-prelude.state', { sessionId: SID })
  assert.equal(state.cards.length, 1)
  assert.equal(state.cards[0].id, 'card-old1')
  assert.equal(state.cards[0].title, '旧卡')
  assert.deepEqual(state.injected, ['card-old1'])
  assert.equal(state.keepTurns, 2)

  const globalFile = JSON.parse(readFileSync(join(oldDir, 'state.json'), 'utf8'))
  assert.equal(globalFile.prefs.keepTurns, 2)
  assert.deepEqual(globalFile.sessions, {})
  const bundleFile = join(host.home, 'vivace-session-data', 'sessions', SID, 'plugins', 'vivace-prelude', 'state.json')
  assert.equal(existsSync(bundleFile), true)
  const bundle = JSON.parse(readFileSync(bundleFile, 'utf8'))
  assert.equal(bundle.session.cards[0].title, '旧卡')
  assert.deepEqual(bundle.session.injected, ['card-old1'])
})
