import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, inject, name as pluginName } from '../index.js'
import {
  API_VERSION, DETAIL_CHARS, buildMessageDetail, classifyCompactionError, codeError,
  extractEventMessage, formatCompactionResult, responseJson, routeErrorCode, validateRouteEnvelope,
} from '../lib/core.js'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function makeHost() {
  const state = {
    provided: new Map(),
    routes: new Map(),
    listeners: new Map(),
    warnings: [],
    sessions: new Map(),
    agents: new Map(),
    snapshots: [],
    listError: null,
    workspaces: new Map(),
    archived: [],
    pinned: [],
    compactCalls: [],
    compactResult: { summary: [{ text: 'abc' }, { text: 'de' }], shadowedSeqs: [1, 2, 3], shadowedTokenCount: 42 },
    compactError: null,
    systemPromptSections: [],
  }
  const registry = {
    get(id) { return state.workspaces.get(id) },
    list() { return [...state.workspaces.values()] },
    get archivedSessionIds() { return state.archived.slice() },
    get pinnedSessionIds() { return state.pinned.slice() },
    async archiveSession(id) { if (!state.archived.includes(id)) state.archived.push(id) },
    async unarchiveSession(id) { state.archived = state.archived.filter((item) => item !== id) },
    async pinSession(id) { if (!state.pinned.includes(id)) state.pinned.unshift(id) },
    async unpinSession(id) { state.pinned = state.pinned.filter((item) => item !== id) },
  }
  const compaction = {
    async compactRegion(startSeq, endSeq, agent, signal) {
      state.compactCalls.push({ startSeq, endSeq, agent, signal })
      if (state.compactError) throw state.compactError
      return state.compactResult
    },
  }
  const persistence = {
    async list() {
      if (state.listError) throw state.listError
      return state.snapshots
    },
  }
  const systemPrompt = {
    section(section) { state.systemPromptSections.push(section); return () => { state.systemPromptSections = state.systemPromptSections.filter((item) => item !== section) } },
  }
  const connection = {
    fetch: {
      register(route) { state.routes.set(route.path, route); return () => state.routes.delete(route.path) },
    },
  }
  const ctx = {
    connection,
    sessions: { get: (id) => state.sessions.get(id) },
    agents: { get: (id) => state.agents.get(id) },
    systemPrompt,
    logger: { warn: (...args) => state.warnings.push(args.map(String).join(' ')) },
    get(serviceName) {
      if (state.provided.has(serviceName)) return state.provided.get(serviceName)
      if (serviceName === 'workspaceRegistry') return state.registryEnabled === false ? undefined : registry
      if (serviceName === 'sessionPersistence') return state.persistenceEnabled === false ? undefined : persistence
      if (serviceName === 'compaction') return state.compactionEnabled === false ? undefined : compaction
      return undefined
    },
    on(event, listener) {
      if (!state.listeners.has(event)) state.listeners.set(event, new Set())
      state.listeners.get(event).add(listener)
      return () => state.listeners.get(event)?.delete(listener)
    },
    provide(serviceName, value) {
      state.provided.set(serviceName, value)
      return () => state.provided.delete(serviceName)
    },
  }
  apply(ctx)
  const api = state.provided.get('vivace')
  return { state, api }
}

async function request(route, method, payload, envelopeOverride = {}) {
  const envelope = {
    type: 'client-request', rpcId: 'r1', method, payload, ...envelopeOverride,
  }
  return route.fetch(new Request('http://127.0.0.1/api/' + method, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(envelope),
  }))
}

test('manifest declares the shared base and API version', () => {
  assert.equal(pluginName, 'vivace-tutti')
  assert.deepEqual(inject, ['connection', 'sessions', 'agents', 'systemPrompt'])
  assert.equal(API_VERSION, 1)
})

test('service exposes capabilities, routes, prompt registration and errors', async () => {
  const { state, api } = makeHost()
  assert.equal(api.apiVersion, 1)
  assert.equal(api.capabilities().routes, true)
  assert.equal(api.capabilities().compaction, true)
  assert.equal(api.capabilities().workspaces, true)
  assert.equal(api.capabilities().persistedSessions, true)
  assert.equal(typeof api.paths.dshHome(), 'string')
  assert.ok(api.paths.dshHome().length > 0)

  const section = { name: 'demo', order: 1, text: () => 'hello' }
  const removeSection = api.prompt.register(section)
  assert.equal(state.systemPromptSections.length, 1)
  removeSection()
  assert.equal(state.systemPromptSections.length, 0)

  const removeRoute = api.routes.register('demo.ok', async (payload) => ({ echoed: payload.value }), { requireSessionId: true })
  const route = state.routes.get('/api/demo.ok')
  assert.ok(route)
  assert.equal((await route.fetch(new Request('http://127.0.0.1/api/demo.ok', { method: 'GET' }))).status, 405)
  const textReq = new Request('http://127.0.0.1/api/demo.ok', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' })
  assert.equal((await route.fetch(textReq)).status, 415)
  const badEnvelope = await route.fetch(new Request('http://127.0.0.1/api/demo.ok', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'wrong' }),
  }))
  assert.equal(badEnvelope.status, 400)

  const missing = await (await request(route, 'demo.ok', { value: 1 })).json()
  assert.equal(missing.result.ok, false)
  assert.equal(missing.result.error.code, 'INVALID_ARGUMENT')
  assert.equal(missing.result.error.message, 'INVALID_SESSION')
  const tooLong = await (await request(route, 'demo.ok', { sessionId: 'x'.repeat(201) })).json()
  assert.equal(tooLong.result.error.code, 'INVALID_ARGUMENT')
  const ok = await (await request(route, 'demo.ok', { value: 7, sessionId: 's1' })).json()
  assert.deepEqual(ok.result, { ok: true, value: { echoed: 7 } })

  const failing = api.routes.register('demo.fail', async () => { throw codeError('DEMO_FAILED', 'boom') })
  const failRoute = state.routes.get('/api/demo.fail')
  const failed = await (await request(failRoute, 'demo.fail', {})).json()
  assert.equal(failed.result.error.code, 'DEMO_FAILED')
  assert.equal(failed.result.error.message, 'DEMO_FAILED: boom')
  failing()
  assert.equal(state.routes.has('/api/demo.fail'), false)
  removeRoute()
  assert.equal(state.routes.has('/api/demo.ok'), false)
})

test('pre-step waterfall always continues and isolates handler failures', async () => {
  const { state, api } = makeHost()
  const seen = []
  let nextCalls = 0
  const offBad = api.events.onPreStep(() => { throw new Error('handler exploded') })
  const offGood = api.events.onPreStep(async ({ sessionId, turn, signal }) => { seen.push({ sessionId, turn, signal }) })
  const listener = [...state.listeners.get('agent/pre-step')][0]
  const signal = new AbortController().signal
  const returned = await listener({ agent: { session: { id: 's1' } }, turn: 3, signal }, () => { nextCalls++; return 'next-result' })
  assert.equal(returned, 'next-result')
  assert.equal(nextCalls, 1)
  assert.equal(seen.length, 1)
  assert.equal(seen[0].sessionId, 's1')
  assert.equal(seen[0].turn, 3)
  assert.equal(seen[0].signal, signal)
  assert.equal(state.warnings.length, 1)
  offBad()
  offGood()
  await listener({ agent: { id: 's2' }, turn: 4 }, () => { nextCalls++; return 'ok' })
  assert.equal(seen.length, 1)
  assert.equal(nextCalls, 2)
})

test('lifecycle events forward session ids and dispose cleanly', () => {
  const { state, api } = makeHost()
  const disposed = []
  const unarchived = []
  const off1 = api.events.onSessionDisposed(({ sessionId }) => disposed.push(sessionId))
  const off2 = api.events.onWorkspaceUnarchiving(({ sessionId }) => unarchived.push(sessionId))
  for (const listener of state.listeners.get('session/disposed')) listener({ id: 's9' })
  for (const listener of state.listeners.get('workspace/session-unarchiving')) listener({ sessionId: 's8' })
  assert.deepEqual(disposed, ['s9'])
  assert.deepEqual(unarchived, ['s8'])
  off1()
  off2()
  for (const listener of state.listeners.get('session/disposed')) listener({ id: 's7' })
  assert.deepEqual(disposed, ['s9'])
})

test('sessions read and message detail follow live surface data', () => {
  const { state, api } = makeHost()
  const event = {
    seq: 11, type: 'assistant/message', data: { turn: 2, message: { content: [{ type: 'text', text: 'hello' }, { type: 'text', text: ' world' }] } },
  }
  state.sessions.set('s1', {
    seq: 12,
    surface: { replaceGeneration: 1, contentGeneration: 2, nodes: [11] },
    snapshotEvents: () => [event],
    eventAt: (seq) => seq === 11 ? event : null,
  })
  const readWithoutAgent = api.sessions.read('s1')
  assert.equal(readWithoutAgent, null)
  state.agents.set('s1', { id: 's1', status: 'idle' })
  const snapshot = api.sessions.read('s1')
  assert.equal(snapshot.revision, '12:1:2:11')
  assert.deepEqual(snapshot.nodes, [11])
  assert.equal(snapshot.events.length, 1)
  assert.equal(api.sessions.isLive('s1'), true)
  assert.equal(api.sessions.isRunning('s1'), false)
  state.agents.get('s1').status = 'running'
  assert.equal(api.sessions.isRunning('s1'), true)
  assert.equal(api.sessions.isLive('missing'), false)
  assert.equal(api.sessions.read('missing'), null)
  const detail = api.sessions.readMessage('s1', 11)
  assert.deepEqual(detail, { seq: 11, role: 'assistant', kind: 'model', turn: 2, chars: 11, text: 'hello world', truncated: false })
  assert.equal(api.sessions.readMessage('s1', 99), null)
  assert.equal(api.sessions.readMessage('s1', -1), null)
})

test('persisted snapshots are normalized and list failures stay LIST_FAILED', async () => {
  const { state, api } = makeHost()
  state.snapshots = [
    { header: { id: 's1', title: 'T' }, location: { kind: 'jsonl', path: 'C:/x/s1/a.jsonl', extra: true }, other: 1 },
    { header: { id: 's2' }, location: null },
  ]
  assert.deepEqual(await api.persisted.get('s1'), { id: 's1', title: 'T', location: { kind: 'jsonl', path: 'C:/x/s1/a.jsonl' } })
  assert.deepEqual(await api.persisted.get('s2'), { id: 's2', title: '', location: null })
  assert.equal(await api.persisted.get('s3'), null)
  state.listError = new Error('disk down')
  await assert.rejects(() => api.persisted.get('s1'), (error) => error.code === 'LIST_FAILED' && /disk down/.test(error.message))
  state.listError = null
  state.persistenceEnabled = false
  await assert.rejects(() => api.persisted.get('s1'), (error) => error.code === 'CAPABILITY_UNAVAILABLE')
})

test('workspace facade reads info and delegates every mutation', async () => {
  const { state, api } = makeHost()
  const ids = ['s1', 's2', 's3']
  const attached = []
  const ws = {
    id: 'w1', title: 'Work',
    get sessionIds() { return ids.slice() },
    async attachSession(id) { attached.push(id); if (!ids.includes(id)) ids.unshift(id) },
    async insertSessionBefore(id, before) { ids.splice(ids.indexOf(id), 1); ids.splice(ids.indexOf(before), 0, id) },
    async detachSession(id) { const i = ids.indexOf(id); if (i >= 0) ids.splice(i, 1) },
  }
  state.workspaces.set('w1', ws)
  await api.workspace.archive('s3')
  await api.workspace.pin('s1')
  assert.deepEqual(api.workspace.info('s2'), { workspaceId: 'w1', workspaceTitle: 'Work', beforeSessionId: 's3', archived: false, pinned: false })
  assert.equal(api.workspace.isArchived('s3'), true)
  assert.equal(api.workspace.isPinned('s1'), true)
  assert.equal(api.workspace.exists('w1'), true)
  assert.equal(api.workspace.exists('w9'), false)
  assert.equal(api.workspace.hasSession('w1', 's2'), true)
  assert.equal(api.workspace.hasSession('w1', 's9'), false)
  await api.workspace.unarchive('s3')
  await api.workspace.pin('s3')
  await api.workspace.unpin('s3')
  assert.equal(api.workspace.isArchived('s3'), false)
  assert.equal(api.workspace.isPinned('s3'), false)
  await api.workspace.attach('w1', 's9')
  assert.deepEqual(attached, ['s9'])
  await api.workspace.insertBefore('w1', 's9', 's2')
  assert.deepEqual(ws.sessionIds, ['s1', 's9', 's2', 's3'])
  assert.equal(await api.workspace.detach('w1', 's2'), true)
  assert.equal(await api.workspace.detach('missing', 'not-there'), false)
  await assert.rejects(() => api.workspace.attach('missing', 's1'), (error) => error.code === 'WORKSPACE_NOT_FOUND')
  state.registryEnabled = false
  assert.throws(() => api.workspace.info('s1'), (error) => error.code === 'CAPABILITY_UNAVAILABLE')
  assert.equal(api.capabilities().workspaces, false)
})

test('compaction facade normalizes results and classifies failures', async () => {
  const { state, api } = makeHost()
  assert.equal(api.compaction.available(), true)
  state.agents.set('s1', { id: 's1' })
  const result = await api.compaction.compactRegion('s1', 2, 8)
  assert.deepEqual(result, { compacted: true, replaced: 3, shadowedTokens: 42, summaryChars: 5 })
  assert.equal(state.compactCalls.length, 1)
  assert.equal(state.compactCalls[0].startSeq, 2)
  assert.equal(state.compactCalls[0].endSeq, 8)
  assert.equal(state.compactCalls[0].agent, state.agents.get('s1'))
  assert.ok(state.compactCalls[0].signal instanceof AbortSignal)

  await assert.rejects(() => api.compaction.compactRegion('missing', 1, 2), (error) => error.code === 'SESSION_NOT_LIVE')
  const aborted = new AbortController()
  aborted.abort()
  state.compactError = new Error('stopped')
  await assert.rejects(() => api.compaction.compactRegion('s1', 1, 2, aborted.signal), (error) => error.code === 'COMPACTION_CANCELLED')
  const cases = [
    [Object.assign(new Error('x'), { code: 'changed' }), 'HISTORY_CHANGED'],
    [Object.assign(new Error('x'), { code: 'cancelled' }), 'COMPACTION_CANCELLED'],
    [Object.assign(new Error('x'), { code: 'summary' }), 'COMPACTION_SUMMARY_FAILED'],
    [Object.assign(new Error('x'), { code: 'commit' }), 'COMPACTION_SAVE_FAILED'],
    [Object.assign(new Error('x'), { code: 'busy' }), 'SESSION_BUSY'],
    [new Error('plain'), 'COMPACTION_FAILED'],
  ]
  for (const [error, code] of cases) {
    state.compactError = error
    await assert.rejects(() => api.compaction.compactRegion('s1', 1, 2), (caught) => caught.code === code)
  }
  state.compactError = null
  state.compactionEnabled = false
  assert.equal(api.compaction.available(), false)
  await assert.rejects(() => api.compaction.compactRegion('s1', 1, 2), (error) => error.code === 'COMPACTION_UNAVAILABLE')
})

test('pure helpers normalize messages, details, compaction and envelopes', async () => {
  const long = 'a'.repeat(DETAIL_CHARS + 5)
  const userEvent = { seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: 'hi', turn: 4 } }
  assert.deepEqual(extractEventMessage(userEvent), { role: 'user', kind: 'user', content: 'hi' })
  assert.equal(extractEventMessage({ type: 'turn/start' }), null)
  assert.equal(extractEventMessage(null), null)
  const detail = buildMessageDetail({ seq: 2, type: 'user/message', data: { turn: 1, content: [{ type: 'image' }, { type: 'file', attachment: { name: 'a.txt' } }, { type: 'tool-call', name: 'read' }, { type: 'text', text: long }] } })
  const prefix = '[图片][文件 a.txt][调用工具 read]'
  assert.equal(detail.chars, prefix.length + long.length)
  assert.equal(detail.truncated, true)
  assert.equal(detail.text, prefix + long.slice(0, DETAIL_CHARS - prefix.length))
  assert.equal(detail.turn, 1)
  assert.equal(buildMessageDetail({ seq: 3, type: 'turn/start' }), null)

  assert.deepEqual(formatCompactionResult({ summary: [{ text: 'x' }, {}, { text: 'yz' }], shadowedSeqs: [1], shadowedTokenCount: 9 }), { compacted: true, replaced: 1, shadowedTokens: 9, summaryChars: 3 })
  assert.deepEqual(formatCompactionResult(null), { compacted: true, replaced: 0, shadowedTokens: 0, summaryChars: 0 })

  const wrapped = new Error('outer', { cause: Object.assign(new Error('inner'), { code: 'cancelled' }) })
  assert.equal(classifyCompactionError(wrapped).code, 'COMPACTION_CANCELLED')
  const summary = Object.assign(new Error('summary'), {
    code: 'summary',
    cause: Object.assign(new Error('budget'), { code: 'MAX_TOKENS' }),
  })
  assert.equal(classifyCompactionError(summary).code, 'COMPACTION_SUMMARY_FAILED')
  assert.match(classifyCompactionError(summary).message, /MAX_TOKENS/)
  assert.equal(classifyCompactionError(Object.assign(new Error('x'), { code: 'persistence' })).code, 'COMPACTION_SAVE_FAILED')
  assert.equal(classifyCompactionError(Object.assign(new Error('x'), { code: 'busy' })).code, 'SESSION_BUSY')
  assert.equal(classifyCompactionError(new Error('ordinary')).code, 'COMPACTION_FAILED')

  assert.equal(validateRouteEnvelope('m', { type: 'client-request', rpcId: 'r', method: 'm' }), true)
  assert.equal(validateRouteEnvelope('m', { type: 'client-request', rpcId: '', method: 'm' }), false)
  assert.equal(validateRouteEnvelope('m', { type: 'client-request', rpcId: 'r', method: 'other' }), false)
  assert.equal(routeErrorCode({ code: 'X' }), 'X')
  assert.equal(routeErrorCode(new Error('x')), 'VIVACE_FAILED')
  assert.equal(routeErrorCode(new Error('x'), 'FALLBACK'), 'FALLBACK')
  const response = responseJson({ rpcId: 'r9' }, { ok: true })
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { type: 'server-response', rpcId: 'r9', result: { ok: true } })
})
