/**
 * Vivace Prelude — pure helpers shared by the host half and its self-tests.
 * No DSH or Node APIs live here: state shape, injection text, legacy import
 * planning, and compaction preview/range math only.
 */

export const KINDS = ['rule', 'fact', 'task', 'turn', 'note']
export const KIND_LABELS = { rule: '规则', fact: '事实', task: '任务', turn: '轮次', note: '笔记' }

export const WORLD = { width: 4000, height: 3000 }
export const CARD_WIDTH = 264
export const LIMITS = {
  title: 200,
  body: 200000,
  cards: 500,
  sessionId: 200,
  viewOffset: 6000,
  zoomMin: 0.4,
  zoomMax: 1.8,
  previewItems: 60,
  previewChars: 420,
  detailChars: 200000,
}

/** Bounds for "keep the latest N completed turns" when compacting older history. */
export const COMPACTION = { keepTurnsMin: 1, keepTurnsMax: 20, keepTurnsDefault: 2 }

export const DEFAULT_VIEW = { x: 24, y: 24, zoom: 1 }
export const INJECTION_TITLE = 'Vivace Prelude · 本会话注入'
export const INJECTION_FOOTER = '〔以上为本会话的注入内容，请持续遵守。〕'
export const PREVIEW_HEAD_CHARS = 16

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const textOf = (value) => (typeof value === 'string' ? value : '')
const finite = (value) => typeof value === 'number' && Number.isFinite(value)

export function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function cleanTitle(raw) {
  return textOf(raw).replace(/\s+/g, ' ').trim().slice(0, LIMITS.title)
}

export function cleanBody(raw) {
  return textOf(raw).replace(/\r\n?/g, '\n').slice(0, LIMITS.body)
}

export function isKind(value) {
  return KINDS.includes(value)
}

export function normalizeKeepTurns(value) {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return COMPACTION.keepTurnsDefault
  return Math.round(clampNumber(n, COMPACTION.keepTurnsMin, COMPACTION.keepTurnsMax))
}

export function clampCardPoint(x, y) {
  return {
    x: clampNumber(finite(x) ? x : 56, 0, WORLD.width - CARD_WIDTH),
    y: clampNumber(finite(y) ? y : 56, 0, WORLD.height - 96),
  }
}

export function clampView(raw) {
  if (!isRecord(raw) || !finite(raw.x) || !finite(raw.y) || !finite(raw.zoom)) return null
  return {
    x: clampNumber(raw.x, -LIMITS.viewOffset, LIMITS.viewOffset),
    y: clampNumber(raw.y, -LIMITS.viewOffset, LIMITS.viewOffset),
    zoom: clampNumber(raw.zoom, LIMITS.zoomMin, LIMITS.zoomMax),
  }
}

export function emptyState() {
  return {
    version: 1,
    meta: { importedLegacy: false, pendingLegacy: [] },
    prefs: { keepTurns: COMPACTION.keepTurnsDefault },
    sessions: Object.create(null),
  }
}

function normalizePending(raw) {
  if (!Array.isArray(raw)) return []
  const cards = []
  for (const item of raw) {
    if (cards.length >= LIMITS.cards) break
    if (!isRecord(item)) continue
    const title = cleanTitle(item.title)
    const body = cleanBody(item.body)
    if (!title || !body.trim()) continue
    cards.push({ title, body, kind: isKind(item.kind) ? item.kind : 'rule' })
  }
  return cards
}

export function normalizeState(raw) {
  if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.sessions)) {
    throw new Error('INVALID_STATE')
  }
  const state = {
    version: 1,
    meta: {
      importedLegacy: raw.meta?.importedLegacy === true,
      pendingLegacy: normalizePending(raw.meta?.pendingLegacy),
    },
    prefs: {
      keepTurns: normalizeKeepTurns(raw.prefs?.keepTurns),
    },
    sessions: Object.create(null),
  }
  for (const [sessionId, rawSession] of Object.entries(raw.sessions)) {
    if (!sessionId || sessionId.length > LIMITS.sessionId || !isRecord(rawSession)) continue
    const cards = []
    const seen = new Set()
    for (const rawCard of Array.isArray(rawSession.cards) ? rawSession.cards : []) {
      if (cards.length >= LIMITS.cards) break
      if (!isRecord(rawCard)) continue
      const id = textOf(rawCard.id)
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || seen.has(id)) continue
      const title = cleanTitle(rawCard.title)
      const body = cleanBody(rawCard.body)
      if (!title || !body.trim()) continue
      const point = clampCardPoint(
        finite(rawCard.x) ? rawCard.x : 56 + (cards.length % 2) * 300,
        finite(rawCard.y) ? rawCard.y : 56 + Math.floor(cards.length / 2) * 150,
      )
      const now = Date.now()
      cards.push({
        id,
        title,
        body,
        kind: isKind(rawCard.kind) ? rawCard.kind : 'note',
        x: point.x,
        y: point.y,
        createdAt: finite(rawCard.createdAt) ? rawCard.createdAt : now,
        updatedAt: finite(rawCard.updatedAt) ? rawCard.updatedAt : now,
      })
      seen.add(id)
    }
    const injected = []
    for (const rawId of Array.isArray(rawSession.injected) ? rawSession.injected : []) {
      if (typeof rawId === 'string' && seen.has(rawId) && !injected.includes(rawId)) injected.push(rawId)
    }
    state.sessions[sessionId] = { cards, injected, view: clampView(rawSession.view) }
  }
  return state
}

/** The only shape sent to the browser: the requested session and nothing else. */
export function sessionView(session) {
  if (!session) return { cards: [], injected: [], view: null }
  return {
    cards: session.cards.map((card) => ({ ...card })),
    injected: [...session.injected],
    view: session.view ? { ...session.view } : null,
  }
}

export function nextCardPosition(cards) {
  const count = Array.isArray(cards) ? cards.length : 0
  // Two columns fit the default canvas viewport at 100% zoom in the 1080px window.
  return { x: 56 + (count % 2) * 300, y: 56 + Math.floor(count / 2) * 150 }
}

/**
 * Find a free grid slot for a new card, preferring slots fully inside the
 * caller's visible world rectangle, then any free slot on the board.
 */
export function findCardPlacement(cards, visible) {
  const list = Array.isArray(cards) ? cards : []
  const cardHeight = 136
  const free = (x, y) => !list.some((card) => Math.abs(card.x - x) < 284 && Math.abs(card.y - y) < 140)
  const maxCol = Math.floor((WORLD.width - CARD_WIDTH - 56) / 300)
  const maxRow = Math.floor((WORLD.height - cardHeight - 56) / 150)
  const view = visible && [visible.left, visible.top, visible.right, visible.bottom].every(finite) ? visible : null
  if (view) {
    const firstCol = clampNumber(Math.floor((view.left - 56) / 300), 0, maxCol)
    const lastCol = clampNumber(Math.floor((view.right - CARD_WIDTH - 56) / 300), 0, maxCol)
    const firstRow = clampNumber(Math.floor((view.top - 56) / 150), 0, maxRow)
    const lastRow = clampNumber(Math.floor((view.bottom - cardHeight - 56) / 150), 0, maxRow)
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const x = 56 + col * 300
        const y = 56 + row * 150
        if (free(x, y)) return { x, y }
      }
    }
  }
  for (let row = 0; row <= maxRow; row++) {
    for (let col = 0; col <= maxCol; col++) {
      const x = 56 + col * 300
      const y = 56 + row * 150
      if (free(x, y)) return { x, y }
    }
  }
  return nextCardPosition(list)
}

export function buildInjectionText(session) {
  if (!session) return ''
  const byId = new Map(session.cards.map((card) => [card.id, card]))
  const active = []
  for (const id of session.injected) {
    const card = byId.get(id)
    if (!card) continue
    if (!card.title || !card.body || !card.body.trim()) continue
    active.push(card)
  }
  if (active.length === 0) return ''
  const body = active.map((card) => `## ${card.title}\n${card.body}`).join('\n\n')
  return [`〔${INJECTION_TITLE}〕`, body, INJECTION_FOOTER].join('\n\n')
}

// ------------------------------------------------------------ legacy import

/**
 * Read-only plan from the old dsh-memory-workbench state shape.
 * Only active rule-type blocks are imported. A session that used to assemble a
 * rule gets its own copy; rules that were never assembled are returned as
 * pending cards for the first session that opens the new panel.
 */
export function planLegacyImport(legacy) {
  const bySession = {}
  const pending = []
  if (!isRecord(legacy)) return { bySession, pending }
  const rules = new Map()
  for (const raw of Array.isArray(legacy.blocks) ? legacy.blocks : []) {
    if (!isRecord(raw) || raw.kind !== 'rule' || raw.status !== 'active') continue
    if (typeof raw.id !== 'string' || !raw.id) continue
    const title = cleanTitle(raw.title)
    const body = cleanBody(raw.body)
    if (!title || !body.trim()) continue
    rules.set(raw.id, { title, body, kind: 'rule' })
  }
  const assigned = new Set()
  const assemblies = isRecord(legacy.assemblies) ? legacy.assemblies : {}
  for (const [sessionId, assembly] of Object.entries(assemblies)) {
    if (!sessionId || sessionId.length > LIMITS.sessionId || !isRecord(assembly)) continue
    const ids = []
    for (const targetName of ['section', 'context']) {
      const target = isRecord(assembly[targetName]) ? assembly[targetName] : null
      const blocks = Array.isArray(target?.blocks) ? target.blocks : []
      for (const id of blocks) {
        if (rules.has(id) && !ids.includes(id)) ids.push(id)
      }
    }
    if (ids.length === 0) continue
    bySession[sessionId] = ids.map((id) => {
      assigned.add(id)
      return { ...rules.get(id) }
    })
  }
  for (const [id, card] of rules) {
    if (!assigned.has(id)) pending.push({ ...card })
  }
  return { bySession, pending }
}

// --------------------------------------------------- history preview / range

function extractText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  let out = ''
  for (const block of content) {
    if (!isRecord(block)) continue
    if (block.type === 'text' && typeof block.text === 'string') out += block.text
    else if (block.type === 'image') out += '[图片]'
    else if (block.type === 'file') out += `[文件 ${block.attachment?.name ?? ''}]`
    else if (block.type === 'tool-call') out += `[调用工具 ${block.name ?? ''}]`
  }
  return out
}

/** Normalize one surface event into the little shape the preview needs. */
export function extractEventMessage(event) {
  if (!isRecord(event)) return null
  const data = isRecord(event.data) ? event.data : {}
  switch (event.type) {
    case 'user/message':
      return {
        role: 'user',
        kind: textOf(data.source?.kind ?? data.message?.source?.kind),
        content: data.content ?? data.message?.content,
      }
    case 'assistant/message':
      return {
        role: 'assistant',
        kind: textOf(data.message?.source?.kind) || 'model',
        content: data.message?.content,
      }
    case 'tool/result':
      return {
        role: 'tool',
        kind: textOf(data.message?.source?.kind) || 'tool',
        content: data.message?.content,
      }
    case 'system/message':
      return {
        role: 'system',
        kind: textOf(data.message?.source?.kind) || 'system-prompt',
        content: data.message?.content,
      }
    default:
      return null
  }
}

function toolCallsIn(event) {
  if (event?.type !== 'assistant/message') return 0
  const content = event.data?.message?.content
  if (!Array.isArray(content)) return 0
  let count = 0
  for (const block of content) if (block?.type === 'tool-call') count++
  return count
}

/**
 * Pick the older span to condense while keeping the latest N completed turns
 * verbatim. A turn is one user prompt through its final answer, including all
 * tool steps in between. The range always starts at the first non-system node
 * and both edges are tool-pairing balanced. `openTurn` is the turn currently
 * being processed (at `agent/pre-step`); it never counts as a completed turn.
 */
export function selectKeepTurnsRange(nodes, events, keepTurns = COMPACTION.keepTurnsDefault, openTurn = null) {
  const list = Array.isArray(nodes) ? nodes : []
  const allEvents = Array.isArray(events) ? events : []
  const keep = normalizeKeepTurns(keepTurns)
  const bySeq = new Map(allEvents.map((event) => [event?.seq, event]))
  const activeTurn = finite(openTurn) ? openTurn : null
  let maxCompleted = 0
  for (const event of allEvents) {
    if (event?.type !== 'turn/end') continue
    const turn = event.data?.turn
    if (finite(turn) && turn !== activeTurn && turn > maxCompleted) maxCompleted = turn
  }
  if (maxCompleted === 0) {
    for (const seq of list) {
      const turn = bySeq.get(seq)?.data?.turn
      if (finite(turn) && turn !== activeTurn && turn > maxCompleted) maxCompleted = turn
    }
  }
  const keepFromTurn = maxCompleted > 0 ? Math.max(1, maxCompleted - keep + 1) : 1
  const empty = { startIndex: -1, endIndex: -1, keepTurns: keep, keepFromTurn, maxTurn: maxCompleted, hasRange: false }
  if (list.length < 2 || maxCompleted <= keep) return empty

  const before = new Array(list.length).fill(0)
  const after = new Array(list.length).fill(0)
  let pending = 0
  for (let index = 0; index < list.length; index++) {
    before[index] = pending
    const event = bySeq.get(list[index])
    if (!event) return empty
    if (event.type === 'assistant/message') pending += toolCallsIn(event)
    else if (event.type === 'tool/result') pending -= 1
    if (pending < 0) return empty
    after[index] = pending
  }

  const startIndex = bySeq.get(list[0])?.type === 'system/message' ? 1 : 0
  if (startIndex >= list.length || before[startIndex] !== 0) return empty
  let endIndex = -1
  for (let index = list.length - 1; index >= startIndex; index--) {
    const turn = bySeq.get(list[index])?.data?.turn
    if (finite(turn) && turn < keepFromTurn) { endIndex = index; break }
  }
  while (endIndex >= startIndex && after[endIndex] !== 0) endIndex--
  if (endIndex < startIndex) return empty
  return { startIndex, endIndex, keepTurns: keep, keepFromTurn, maxTurn: maxCompleted, hasRange: true }
}

export function isBusyFromEvents(events) {
  let open = false
  for (const event of events) {
    if (event?.type === 'turn/start') open = true
    else if (event?.type === 'turn/end') open = false
  }
  return open
}

export function buildCompactionPreview(nodes, events, limit = LIMITS.previewItems, keepTurns = COMPACTION.keepTurnsDefault) {
  const list = Array.isArray(nodes) ? nodes : []
  const allEvents = Array.isArray(events) ? events : []
  const bySeq = new Map(allEvents.map((event) => [event.seq, event]))
  const range = selectKeepTurnsRange(list, allEvents, keepTurns)
  const hasRange = range.hasRange
  const busy = isBusyFromEvents(allEvents)
  const all = []
  for (let index = 0; index < list.length; index++) {
    const event = bySeq.get(list[index])
    if (index === 0 && event?.type === 'system/message') continue
    const message = extractEventMessage(event)
    if (!message) continue
    const full = extractText(message.content).trim()
    const excerpt = full.length > LIMITS.previewChars ? full.slice(0, LIMITS.previewChars) + '…' : full
    all.push({
      seq: finite(event?.seq) ? event.seq : list[index],
      role: message.role,
      kind: message.kind,
      turn: finite(event?.data?.turn) ? event.data.turn : null,
      chars: full.length,
      text: excerpt || '（非文本内容）',
      truncated: full.length > LIMITS.previewChars,
      status: hasRange && index >= range.startIndex && index <= range.endIndex ? 'compact' : 'keep',
    })
  }
  let compacting = 0
  let kept = 0
  for (const item of all) {
    if (item.status === 'compact') compacting++
    else kept++
  }
  const size = Math.max(1, Math.min(Number.isSafeInteger(limit) ? limit : LIMITS.previewItems, 200))
  return {
    items: all.slice(-size),
    total: all.length,
    compacting,
    kept,
    busy,
    hasRange,
    keepTurns: range.keepTurns,
    keepFromTurn: range.keepFromTurn,
    maxTurn: range.maxTurn,
    canCompact: hasRange && !busy && compacting > 0,
  }
}

export function emptyCompactionPreview(reason = 'SESSION_NOT_LIVE') {
  return {
    available: false,
    reason,
    revision: null,
    items: [],
    total: 0,
    compacting: 0,
    kept: 0,
    busy: false,
    hasRange: false,
    keepTurns: COMPACTION.keepTurnsDefault,
    keepFromTurn: 1,
    maxTurn: 0,
    canCompact: false,
  }
}

/** Full, on-demand view of one message currently on the surface table. */
export function buildMessageDetail(event) {
  if (!isRecord(event)) return null
  const message = extractEventMessage(event)
  if (!message) return null
  const full = extractText(message.content)
  const chars = full.length
  const truncated = chars > LIMITS.detailChars
  return {
    seq: event.seq,
    role: message.role,
    kind: message.kind,
    turn: finite(event.data?.turn) ? event.data.turn : null,
    chars,
    text: truncated ? full.slice(0, LIMITS.detailChars) : full,
    truncated,
  }
}

export function formatCompactionResult(result) {
  const blocks = Array.isArray(result?.summary) ? result.summary : []
  let summaryChars = 0
  for (const block of blocks) if (typeof block?.text === 'string') summaryChars += block.text.length
  return {
    compacted: true,
    replaced: Array.isArray(result?.shadowedSeqs) ? result.shadowedSeqs.length : 0,
    shadowedTokens: typeof result?.shadowedTokenCount === 'number' ? result.shadowedTokenCount : 0,
    summaryChars,
  }
}
