/**
 * Vivace Prelude — host half.
 *
 * A lightweight, session-scoped injection panel:
 *  - one small JSON state file under DSH_HOME/vivace-prelude;
 *  - one system-prompt section, built only from the current session's cards;
 *  - manual history compaction through the shared Vivace Tutti foundation.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import {
  LIMITS, COMPACTION, cleanTitle, cleanBody, isKind, clampCardPoint, clampView, emptyState, normalizeState,
  sessionView, nextCardPosition, findCardPlacement, buildInjectionText, planLegacyImport, emptyCompactionPreview,
  buildCompactionPreview, selectKeepTurnsRange,
  normalizeKeepTurns, isBusyFromEvents,
} from './lib/core.js'

export const name = 'vivace-prelude'
export const inject = ['vivace']

const SECTION_NAME = 'vivace-prelude'
const SECTION_ORDER = 11000
const ROUTE = {
  state: 'vivace-prelude.state',
  mutate: 'vivace-prelude.mutate',
  preview: 'vivace-prelude.preview',
  message: 'vivace-prelude.message',
  compact: 'vivace-prelude.compact',
  cancelCompact: 'vivace-prelude.cancelCompact',
}

let dir = ''
let file = ''
let legacyFile = ''
let vivace = null

const store = { state: null, error: null, loaded: false }

function codeError(code, detail) {
  const error = new Error(detail ? `${code}: ${detail}` : code)
  error.code = code
  return error
}

function persist() {
  if (store.error || !store.state) throw codeError('STATE_READ_ONLY')
  const next = JSON.stringify({
    version: store.state.version,
    meta: store.state.meta,
    prefs: store.state.prefs,
    sessions: {},
  }, null, 2)
  const tmp = `${file}.${randomUUID()}.tmp`
  try {
    mkdirSync(dir, { recursive: true })
    writeFileSync(tmp, next, { encoding: 'utf8', flag: 'wx' })
    renameSync(tmp, file)
  } catch (error) {
    try { unlinkSync(tmp) } catch { /* best effort */ }
    throw codeError('STATE_WRITE_FAILED', error instanceof Error ? error.message : String(error))
  }
}

function sessionFile(sessionId, create = false) {
  const dir = vivace.files.pluginDir(sessionId, 'vivace-prelude', { create })
  return join(dir, 'state.json')
}

function normalizeOneSession(sessionId, rawSession) {
  const normalized = normalizeState({
    version: 1,
    meta: { importedLegacy: false, pendingLegacy: [] },
    prefs: { keepTurns: COMPACTION.keepTurnsDefault },
    sessions: { [sessionId]: rawSession },
  })
  return normalized.sessions[sessionId] ?? { cards: [], injected: [], view: null }
}

function readSessionFile(sessionId) {
  const target = sessionFile(sessionId, false)
  if (!existsSync(target)) return null
  try {
    const raw = JSON.parse(readFileSync(target, 'utf8'))
    if (raw && typeof raw === 'object' && raw.session && typeof raw.session === 'object') {
      return normalizeOneSession(sessionId, raw.session)
    }
    return normalizeOneSession(sessionId, raw)
  } catch (error) {
    throw codeError('STATE_READ_ONLY', error instanceof Error ? error.message : String(error))
  }
}

function persistSession(sessionId) {
  if (store.error || !store.state) throw codeError('STATE_READ_ONLY')
  const session = store.state.sessions[sessionId]
  if (!session) throw codeError('CARD_NOT_FOUND')
  const target = sessionFile(sessionId, true)
  const tmp = `${target}.${randomUUID()}.tmp`
  const payload = {
    version: 1,
    session: {
      cards: session.cards,
      injected: session.injected,
      view: session.view,
    },
  }
  try {
    writeFileSync(tmp, JSON.stringify(payload, null, 2), { encoding: 'utf8', flag: 'wx' })
    renameSync(tmp, target)
  } catch (error) {
    try { unlinkSync(tmp) } catch { /* best effort */ }
    throw codeError('STATE_WRITE_FAILED', error instanceof Error ? error.message : String(error))
  }
}

function loadSessionCached(sessionId) {
  if (!store.state) return null
  let session = store.state.sessions[sessionId]
  if (session) return session
  session = readSessionFile(sessionId)
  if (session) store.state.sessions[sessionId] = session
  return session
}

function getOrCreateSession(sessionId) {
  let session = loadSessionCached(sessionId)
  if (!session) {
    session = { cards: [], injected: [], view: null }
    store.state.sessions[sessionId] = session
  }
  return session
}

function newCardId(session) {
  const used = new Set(session.cards.map((card) => card.id))
  for (;;) {
    const id = `card-${randomUUID().slice(0, 10)}`
    if (!used.has(id)) return id
  }
}

function makeCard(input, point) {
  const now = Date.now()
  const pos = clampCardPoint(point?.x, point?.y)
  return {
    id: input.id,
    title: cleanTitle(input.title),
    body: cleanBody(input.body),
    kind: input.kind,
    x: pos.x,
    y: pos.y,
    createdAt: now,
    updatedAt: now,
  }
}

/** One-time, read-only migration of active rule blocks from the old workbench. */
function applyLegacyImport() {
  const current = store.state
  if (!current || current.meta.importedLegacy) return
  let legacy = null
  try {
    legacy = JSON.parse(readFileSync(legacyFile, 'utf8'))
  } catch {
    legacy = null
  }
  const plan = planLegacyImport(legacy)
  for (const [sessionId, cards] of Object.entries(plan.bySession)) {
    const session = getOrCreateSession(sessionId)
    for (const raw of cards) {
      if (session.cards.length >= LIMITS.cards) break
      const card = makeCard({ ...raw, id: newCardId(session) }, nextCardPosition(session.cards))
      session.cards.push(card)
      session.injected.push(card.id)
    }
    persistSession(sessionId)
  }
  current.meta.importedLegacy = true
  current.meta.importedAt = Date.now()
  current.meta.pendingLegacy = plan.pending
  persist()
}

function ensureLoaded() {
  if (store.loaded) return
  store.loaded = true
  try {
    let raw = null
    try {
      raw = readFileSync(file, 'utf8')
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
    store.state = raw === null ? emptyState() : normalizeState(JSON.parse(raw))
    // Move any old single-file sessions into per-session bundles before
    // rewriting the global file without session payloads.
    for (const [sessionId, oldSession] of Object.entries(store.state.sessions)) {
      if (!sessionId || sessionId.length > LIMITS.sessionId) continue
      const target = sessionFile(sessionId, false)
      if (!existsSync(target)) {
        store.state.sessions[sessionId] = normalizeOneSession(sessionId, oldSession)
        persistSession(sessionId)
      }
    }
    store.state.sessions = Object.create(null)
    applyLegacyImport()
    persist()
  } catch (error) {
    store.error = error
    store.state = null
  }
}

/** Cards that never belonged to an old session land on the first canvas opened. */
function bindPendingLegacy(sessionId) {
  const current = store.state
  if (!current || !Array.isArray(current.meta.pendingLegacy) || current.meta.pendingLegacy.length === 0) return
  const snapshot = structuredClone(current)
  try {
    const session = getOrCreateSession(sessionId)
    for (const raw of current.meta.pendingLegacy) {
      if (session.cards.length >= LIMITS.cards) break
      const card = makeCard({ ...raw, id: newCardId(session) }, nextCardPosition(session.cards))
      session.cards.push(card)
    }
    current.meta.pendingLegacy = []
    persistSession(sessionId)
    persist()
  } catch (error) {
    store.state = snapshot
    throw error
  }
}

function requireState() {
  ensureLoaded()
  if (store.error) throw codeError('STATE_READ_ONLY')
  return store.state
}

function validateCardText(payload) {
  const title = cleanTitle(payload.title)
  const body = cleanBody(payload.body)
  if (!title) throw codeError('TITLE_REQUIRED')
  if (!body.trim()) throw codeError('BODY_REQUIRED')
  if (!isKind(payload.kind)) throw codeError('INVALID_KIND')
  return { title, body, kind: payload.kind }
}

function findCard(session, id) {
  if (typeof id !== 'string' || !id) throw codeError('CARD_NOT_FOUND')
  const card = session.cards.find((entry) => entry.id === id)
  if (!card) throw codeError('CARD_NOT_FOUND')
  return card
}

function handleState(payload) {
  requireState()
  bindPendingLegacy(payload.sessionId)
  return stateView(getOrCreateSession(payload.sessionId))
}

/** Session content plus the small preferences block shared by the panel UI. */
function stateView(session) {
  return {
    ...sessionView(session),
    keepTurns: normalizeKeepTurns(store.state?.prefs?.keepTurns),
  }
}

function handleMutate(payload) {
  requireState()
  bindPendingLegacy(payload.sessionId)
  const snapshot = structuredClone(store.state)
  try {
    const session = getOrCreateSession(payload.sessionId)
    let dirty = true
    switch (payload.action) {
      case 'createCard': {
        if (session.cards.length >= LIMITS.cards) throw codeError('TOO_MANY_CARDS')
        const input = validateCardText(payload)
        const explicit = typeof payload.x === 'number' && Number.isFinite(payload.x)
          && typeof payload.y === 'number' && Number.isFinite(payload.y)
        const point = explicit ? clampCardPoint(payload.x, payload.y) : findCardPlacement(session.cards, payload.visible)
        const card = makeCard({ ...input, id: newCardId(session) }, point)
        session.cards.push(card)
        break
      }
      case 'updateCard': {
        const card = findCard(session, payload.id)
        const input = validateCardText(payload)
        if (card.title !== input.title) card.title = input.title
        if (card.body !== input.body) card.body = input.body
        if (card.kind !== input.kind) card.kind = input.kind
        card.updatedAt = Date.now()
        break
      }
      case 'deleteCard': {
        const card = findCard(session, payload.id)
        session.cards = session.cards.filter((entry) => entry.id !== card.id)
        session.injected = session.injected.filter((id) => id !== card.id)
        break
      }
      case 'setCardPosition': {
        const card = findCard(session, payload.id)
        if (typeof payload.x !== 'number' || typeof payload.y !== 'number'
          || !Number.isFinite(payload.x) || !Number.isFinite(payload.y)) throw codeError('INVALID_POSITION')
        const point = clampCardPoint(payload.x, payload.y)
        card.x = point.x
        card.y = point.y
        break
      }
      case 'inject': {
        findCard(session, payload.id)
        if (session.injected.includes(payload.id)) dirty = false
        else session.injected.push(payload.id)
        break
      }
      case 'eject': {
        if (!session.injected.includes(payload.id)) dirty = false
        else session.injected = session.injected.filter((id) => id !== payload.id)
        break
      }
      case 'reorderInjection': {
        const ids = payload.ids
        if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) throw codeError('INVALID_ORDER')
        const unique = new Set(ids)
        if (unique.size !== ids.length || ids.length !== session.injected.length
          || ids.some((id) => !session.injected.includes(id))) throw codeError('INJECTION_CHANGED')
        session.injected = [...ids]
        break
      }
      case 'setView': {
        const view = clampView({ x: payload.x, y: payload.y, zoom: payload.zoom })
        if (!view) throw codeError('INVALID_VIEW')
        session.view = view
        break
      }
      case 'setKeepTurns': {
        if (!Number.isInteger(payload.keepTurns)
          || payload.keepTurns < COMPACTION.keepTurnsMin || payload.keepTurns > COMPACTION.keepTurnsMax) {
          throw codeError('INVALID_INPUT')
        }
        if (store.state.prefs.keepTurns === payload.keepTurns) dirty = false
        else store.state.prefs.keepTurns = payload.keepTurns
        break
      }
      default:
        throw codeError('UNKNOWN_ACTION')
    }
    if (dirty) {
      if (payload.action === 'setKeepTurns') persist()
      else persistSession(payload.sessionId)
    }
    return stateView(session)
  } catch (error) {
    store.state = snapshot
    throw error
  }
}

function handlePreview(payload) {
  const snapshot = vivace?.sessions?.read(payload.sessionId)
  if (!snapshot) return { ...emptyCompactionPreview('SESSION_NOT_LIVE'), pending: null }
  const preview = buildCompactionPreview(snapshot.nodes, snapshot.events, LIMITS.previewItems, normalizeKeepTurns(payload.keepTurns))
  return {
    available: true, ...preview,
    revision: snapshot.revision,
    pending: publicPending(payload.sessionId),
  }
}

function handleMessage(payload) {
  if (!vivace?.sessions?.isLive?.(payload.sessionId)) throw codeError('SESSION_NOT_LIVE')
  const detail = vivace?.sessions?.readMessage(payload.sessionId, payload.seq)
  if (!detail) throw codeError('MESSAGE_NOT_FOUND')
  return detail
}

// -------------------------------------------------- scheduled history compaction
//
// DSH 0.3.0-rc.5's public idle API (`compactNow`) always keeps only the final
// balanced unit and accepts no retention argument, while `compactRegion` (which
// does accept a range) only runs inside an open turn. So "keep the latest N
// turns" is honoured where DSH itself runs automatic compaction: at
// `agent/pre-step` of the next turn, via the public `compactRegion` API. A
// failed or cancelled attempt is recorded for the panel and never blocks the
// user's turn.
const pendingCompactions = new Map()

function publicPending(sessionId) {
  const record = pendingCompactions.get(sessionId)
  if (!record) return null
  return {
    phase: record.phase,
    keepTurns: record.keepTurns,
    requestedAt: record.requestedAt,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt,
    result: record.result ? { ...record.result } : null,
    error: record.error,
  }
}

function handleCompact(payload) {
  const snapshot = vivace?.sessions?.read(payload.sessionId)
  if (!snapshot) throw codeError('SESSION_NOT_LIVE')
  if (typeof payload.revision !== 'string' || payload.revision !== snapshot.revision) {
    throw codeError('HISTORY_CHANGED')
  }
  if (!vivace?.compaction?.available?.()) throw codeError('COMPACTION_UNAVAILABLE')
  const existing = pendingCompactions.get(payload.sessionId)
  if (existing && (existing.phase === 'scheduled' || existing.phase === 'running')) {
    throw codeError('COMPACTION_PENDING')
  }
  if (isBusyFromEvents(snapshot.events)) throw codeError('SESSION_BUSY')
  const keepTurns = normalizeKeepTurns(payload.keepTurns)
  const bounds = selectKeepTurnsRange(snapshot.nodes, snapshot.events, keepTurns)
  if (!bounds.hasRange) return { scheduled: false, reason: 'NOTHING_TO_COMPACT', pending: null }
  pendingCompactions.set(payload.sessionId, {
    phase: 'scheduled', keepTurns, requestedAt: Date.now(), startedAt: null, finishedAt: null, result: null, error: null,
  })
  if (pendingCompactions.size > 200) {
    for (const [sessionId, record] of pendingCompactions) {
      if (pendingCompactions.size <= 200) break
      if (record.phase === 'done' || record.phase === 'error') pendingCompactions.delete(sessionId)
    }
  }
  return { scheduled: true, keepTurns, pending: publicPending(payload.sessionId) }
}

function handleCancelCompact(payload) {
  const record = pendingCompactions.get(payload.sessionId)
  if (record && record.phase === 'scheduled') {
    pendingCompactions.delete(payload.sessionId)
    return { cancelled: true, pending: null }
  }
  return { cancelled: false, pending: record ? publicPending(payload.sessionId) : null }
}

async function runScheduledCompaction(sessionId, signal, record, openTurn) {
  const fail = (code) => {
    record.phase = 'error'
    record.error = code
    record.finishedAt = Date.now()
  }
  const snapshot = vivace?.sessions?.read(sessionId)
  if (!snapshot) { fail('SESSION_NOT_LIVE'); return }
  if (!vivace?.compaction?.available?.()) { fail('COMPACTION_UNAVAILABLE'); return }
  const bounds = selectKeepTurnsRange(snapshot.nodes, snapshot.events, record.keepTurns, openTurn)
  if (!bounds.hasRange) {
    record.phase = 'done'
    record.result = { compacted: false, reason: 'NOTHING_TO_COMPACT' }
    record.finishedAt = Date.now()
    return
  }
  record.phase = 'running'
  record.startedAt = Date.now()
  try {
    record.result = await vivace.compaction.compactRegion(
      sessionId,
      snapshot.nodes[bounds.startIndex],
      snapshot.nodes[bounds.endIndex],
      signal,
    )
    record.phase = 'done'
  } catch (error) {
    fail(typeof error?.message === 'string' && error.message ? error.message : 'COMPACTION_FAILED')
  } finally {
    record.finishedAt = Date.now()
  }
}

export function apply(ctx) {
  const api = ctx.get('vivace')
  if (!api) return
  vivace = api
  const home = api.paths.dshHome()
  dir = join(home, 'vivace-prelude')
  file = join(dir, 'state.json')
  legacyFile = join(home, 'memory-workbench', 'state.json')
  ensureLoaded()
  ctx.effect(() => api.files.onCleanup('vivace-prelude', (sessionId) => {
    if (store.state?.sessions) delete store.state.sessions[sessionId]
  }))

  ctx.effect(() => api.prompt.register({
    name: SECTION_NAME,
    order: SECTION_ORDER,
    interpolate: false,
    retirement: '〔Vivace Prelude 已停用：先前由 Vivace Prelude 注入的内容不再适用。〕',
    text: (context) => {
      const sessionId = context?.agent?.id ?? context?.session?.id ?? context?.scope?.id
      if (typeof sessionId !== 'string' || !sessionId || sessionId.length > LIMITS.sessionId || store.error || !store.state) return ''
      try { return buildInjectionText(loadSessionCached(sessionId)) } catch { return '' }
    },
  }))

  const routes = [
    [ROUTE.state, handleState],
    [ROUTE.mutate, handleMutate],
    [ROUTE.preview, handlePreview],
    [ROUTE.message, handleMessage],
    [ROUTE.compact, handleCompact],
    [ROUTE.cancelCompact, handleCancelCompact],
  ]
  for (const [method, handler] of routes) {
    ctx.effect(() => api.routes.register(method, handler, { requireSessionId: true }))
  }

  // The foundation owns the official pre-step listener and always continues
  // the turn; this handler only runs an already scheduled compaction.
  ctx.effect(() => api.events.onPreStep(async ({ sessionId, turn, signal }) => {
    const record = typeof sessionId === 'string' ? pendingCompactions.get(sessionId) : null
    if (!record || record.phase !== 'scheduled') return
    try {
      await runScheduledCompaction(sessionId, signal, record, turn ?? null)
    } catch (error) {
      record.phase = 'error'
      record.error = error instanceof Error ? error.message : 'COMPACTION_FAILED'
      record.finishedAt = Date.now()
    }
  }))
}
