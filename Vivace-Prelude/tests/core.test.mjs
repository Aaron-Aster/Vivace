import assert from 'node:assert/strict'
import {
  KINDS, emptyState, normalizeState, sessionView, nextCardPosition, buildInjectionText,
  findCardPlacement,
  planLegacyImport, selectKeepTurnsRange, normalizeKeepTurns, buildCompactionPreview, isBusyFromEvents,
  formatCompactionResult, buildMessageDetail, cleanTitle, cleanBody, clampCardPoint,
} from '../lib/core.js'

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log('  ok -', name)
}

const card = (id, title, body, kind = 'rule') => ({
  id, title, body, kind, x: 50, y: 60, createdAt: 1, updatedAt: 2,
})

test('injection: empty session injects nothing', () => {
  assert.equal(buildInjectionText(null), '')
  assert.equal(buildInjectionText({ cards: [], injected: [] }), '')
  assert.equal(buildInjectionText({ cards: [card('a', 'A', 'body')], injected: [] }), '')
})

test('injection: respects order, titles and wrapper, ignores stale or blank cards', () => {
  const session = {
    cards: [card('a', 'First', 'alpha'), card('b', 'Second', 'beta'), { ...card('c', 'Blank', '   ') }],
    injected: ['b', 'ghost', 'c', 'a'],
  }
  const text = buildInjectionText(session)
  assert.equal(text, [
    '〔Vivace Prelude · 本会话注入〕',
    '## Second\nbeta\n\n## First\nalpha',
    '〔以上为本会话的注入内容，请持续遵守。〕',
  ].join('\n\n'))
  assert.ok(!text.includes('· 20'), 'no date in wrapper')
  assert.ok(!text.includes('Blank'))
})

test('injection: editing a card changes text without changing order', () => {
  const session = { cards: [card('a', 'A', 'one'), card('b', 'B', 'two')], injected: ['a', 'b'] }
  const before = buildInjectionText(session)
  session.cards[0].body = 'changed'
  const after = buildInjectionText(session)
  assert.ok(before.indexOf('one') > 0)
  assert.ok(after.includes('changed'))
  assert.ok(after.indexOf('## A') < after.indexOf('## B'))
})

test('isolation: sessionView exposes only the requested session', () => {
  const state = normalizeState({
    version: 1,
    meta: { importedLegacy: true, pendingLegacy: [] },
    sessions: {
      's-1': { cards: [card('a', 'Alpha', 'one')], injected: ['a'], view: { x: 10, y: 20, zoom: 1 } },
      's-2': { cards: [card('b', 'Beta', 'two', 'fact')], injected: [], view: null },
    },
  })
  const one = sessionView(state.sessions['s-1'])
  const two = sessionView(state.sessions['s-2'])
  assert.deepEqual(one.injected, ['a'])
  assert.equal(one.cards.length, 1)
  assert.equal(one.cards[0].title, 'Alpha')
  assert.deepEqual(two.injected, [])
  assert.equal(two.cards[0].title, 'Beta')
  assert.equal(two.cards[0].kind, 'fact')
  assert.ok(!JSON.stringify(one).includes('Beta'))
  assert.ok(!JSON.stringify(two).includes('Alpha'))
  // mutating the returned copy does not touch stored state
  one.cards[0].title = 'Hacked'
  assert.equal(state.sessions['s-1'].cards[0].title, 'Alpha')
})

test('normalize: rejects broken top level, drops orphans, dedupes and clamps', () => {
  assert.throws(() => normalizeState(null))
  assert.throws(() => normalizeState({ version: 2, sessions: {} }))
  const state = normalizeState({
    version: 1,
    sessions: {
      s: {
        cards: [
          { ...card('a', '  Multi\nspace   title ', 'body'), x: -50, y: 99999, kind: 'weird' },
          card('a', 'Duplicate', 'dup'),
          { ...card('bad id!', 'Bad', 'id') },
          { ...card('blank', '  ', 'no title') },
          { ...card('b', 'B', 'ok'), injected: [] },
        ],
        injected: ['a', 'ghost', 'a', 'b', 7],
        view: { x: 2, y: 3, zoom: 99 },
      },
    },
  })
  const session = state.sessions.s
  assert.deepEqual(session.cards.map((c) => c.id), ['a', 'b'])
  assert.equal(session.cards[0].title, 'Multi space title')
  assert.equal(session.cards[0].kind, 'note')
  assert.equal(session.cards[0].x, 0)
  assert.equal(session.cards[0].y, 3000 - 96)
  assert.deepEqual(session.injected, ['a', 'b'])
  assert.equal(session.view.zoom, 1.8)
})

test('all five kinds survive normalization', () => {
  for (const kind of KINDS) {
    const state = normalizeState({ version: 1, sessions: { s: { cards: [card('a', 'T', 'B', kind)], injected: [] } } })
    assert.equal(state.sessions.s.cards[0].kind, kind)
  }
  assert.equal(KINDS.length, 5)
})

test('legacy plan: active rules only, per-session copies, unassigned pending, trashed ignored', () => {
  const legacy = {
    blocks: [
      { id: 'r1', kind: 'rule', status: 'active', title: 'R1', body: 'b1' },
      { id: 'r2', kind: 'rule', status: 'active', title: 'R2', body: 'b2' },
      { id: 'r3', kind: 'rule', status: 'trashed', title: 'R3', body: 'b3' },
      { id: 'n1', kind: 'note', status: 'active', title: 'N1', body: 'bn' },
      { id: 'r4', kind: 'rule', status: 'active', title: 'R4', body: 'b4' },
      { id: 'r5', kind: 'rule', status: 'active', title: 'Never', body: 'b5' },
    ],
    assemblies: {
      'old-a': { section: { blocks: ['r2', 'r1', 'r3', 'r2'] }, context: { blocks: ['r1'] } },
      'old-b': { section: { blocks: ['r1', 'n1'] }, context: { blocks: [] } },
      'old-c': { section: { blocks: ['r3'] }, context: { blocks: [] } },
    },
  }
  const plan = planLegacyImport(legacy)
  assert.deepEqual(Object.keys(plan.bySession).sort(), ['old-a', 'old-b'])
  assert.deepEqual(plan.bySession['old-a'].map((c) => c.title), ['R2', 'R1'])
  assert.deepEqual(plan.bySession['old-b'].map((c) => c.title), ['R1'])
  assert.deepEqual(plan.pending.map((c) => c.title), ['R4', 'Never'])
  assert.ok(plan.bySession['old-a'].every((c) => c.kind === 'rule'))
  assert.deepEqual(planLegacyImport(null), { bySession: {}, pending: [] })
})

test('legacy plan: missing windows-style assemblies does not throw', () => {
  const plan = planLegacyImport({ blocks: [{ id: 'r1', kind: 'rule', status: 'active', title: 'T', body: 'B' }], assemblies: { s: { section: { blocks: ['r1'] } } } })
  assert.equal(plan.bySession.s.length, 1)
  assert.equal(plan.pending.length, 0)
})

test('card placement on grid does not collide for legacy cards', () => {
  const cards = []
  for (let i = 0; i < 7; i++) {
    const pos = nextCardPosition(cards)
    assert.ok(!cards.some((c) => c.x === pos.x && c.y === pos.y))
    cards.push({ ...pos })
  }
})

test('new card placement prefers a free slot inside the visible viewport', () => {
  const placed = [
    { ...card('a', 'A', 'x'), x: 56, y: 56 },
    { ...card('b', 'B', 'x'), x: 356, y: 56 },
    { ...card('c', 'C', 'x'), x: 53, y: 202 },
  ]
  const visible = { left: -24, top: -24, right: 726, bottom: 456 }
  const point = findCardPlacement(placed, visible)
  assert.deepEqual(point, { x: 356, y: 206 })
  assert.ok(point.x >= visible.left && point.x + 264 <= visible.right && point.y >= visible.top && point.y + 136 <= visible.bottom)
  assert.ok(!placed.some((item) => Math.abs(item.x - point.x) < 284 && Math.abs(item.y - point.y) < 140))
})

test('new card placement: empty board takes the top-left slot; full board still returns a point', () => {
  assert.deepEqual(findCardPlacement([], { left: -24, top: -24, right: 726, bottom: 456 }), { x: 56, y: 56 })
  const crowded = []
  for (let index = 0; index < 500; index++) crowded.push({ x: 56 + (index % 12) * 300, y: 56 + Math.floor(index / 12) * 150 })
  const point = findCardPlacement(crowded, { left: 0, top: 0, right: 750, bottom: 500 })
  assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y))
})

const ev = (seq, type, data) => ({ seq, type, data })
const sys = (seq = 1) => ev(seq, 'system/message', { message: { role: 'system', source: { kind: 'system-prompt' }, content: [{ type: 'text', text: 'sys' }] } })
const user = (turn, text) => ev(turn * 10 + 1, 'user/message', { turn, content: [{ type: 'text', text }], source: { kind: 'user' } })
const assistant = (turn, text, tool = false) => ev(turn * 10 + 2, 'assistant/message', {
  turn,
  message: { role: 'assistant', source: { kind: 'model' }, content: tool ? [{ type: 'tool-call', id: 't', name: 'x', arguments: '{}' }] : [{ type: 'text', text }] },
})
const toolResult = (turn) => ev(turn * 10 + 3, 'tool/result', { turn, message: { role: 'tool', source: { kind: 'tool' }, content: [{ type: 'text', text: 'tool out' }] } })
const assistantAfterTool = (turn, text) => ev(turn * 10 + 4, 'assistant/message', { turn, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text }] } })
const turnStart = (turn) => ev(turn * 10, 'turn/start', { turn })
const turnEnd = (turn) => ev(turn * 10 + 9, 'turn/end', { turn, reason: { kind: 'completed' } })
const simpleTurn = (turn) => [turnStart(turn), user(turn, `u${turn}`), assistant(turn, `a${turn}`), turnEnd(turn)]
const nodesOf = (events) => events.filter((e) => ['system/message', 'user/message', 'assistant/message', 'tool/result'].includes(e.type)).map((e) => e.seq)

test('keep-turns normalization: default, string input and bounds', () => {
  assert.equal(normalizeKeepTurns(undefined), 2)
  assert.equal(normalizeKeepTurns('abc'), 2)
  assert.equal(normalizeKeepTurns('3'), 3)
  assert.equal(normalizeKeepTurns(0), 1)
  assert.equal(normalizeKeepTurns(99), 20)
  assert.equal(normalizeKeepTurns(2.4), 2)
})

test('preferences: keep-turns defaults to 2 and survives normalization with bounds', () => {
  assert.equal(emptyState().prefs.keepTurns, 2)
  assert.equal(normalizeState({ version: 1, prefs: { keepTurns: 5 }, sessions: {} }).prefs.keepTurns, 5)
  assert.equal(normalizeState({ version: 1, prefs: { keepTurns: 99 }, sessions: {} }).prefs.keepTurns, 20)
  assert.equal(normalizeState({ version: 1, prefs: { keepTurns: 0 }, sessions: {} }).prefs.keepTurns, 1)
  assert.equal(normalizeState({ version: 1, prefs: { keepTurns: 'bad' }, sessions: {} }).prefs.keepTurns, 2)
  assert.equal(normalizeState({ version: 1, sessions: {} }).prefs.keepTurns, 2)
})

test('compaction: keep-turns needs more completed turns than it keeps', () => {
  assert.equal(selectKeepTurnsRange([], [], 2).hasRange, false)
  const onlyOne = [sys(), user(1, 'u1')]
  assert.equal(selectKeepTurnsRange(nodesOf(onlyOne), onlyOne, 2).hasRange, false)
  const twoTurns = [sys(), ...simpleTurn(1), ...simpleTurn(2)]
  const range = selectKeepTurnsRange(nodesOf(twoTurns), twoTurns, 2)
  assert.equal(range.hasRange, false)
  assert.equal(range.maxTurn, 2)
  assert.equal(range.keepFromTurn, 1)
})

test('compaction: keeps the latest N completed turns and compresses older whole turns', () => {
  const events = [sys()]
  for (let turn = 1; turn <= 4; turn++) events.push(...simpleTurn(turn))
  const nodes = nodesOf(events)
  const two = selectKeepTurnsRange(nodes, events, 2)
  assert.equal(two.hasRange, true)
  assert.equal(two.maxTurn, 4)
  assert.equal(two.keepFromTurn, 3)
  assert.equal(nodes[two.startIndex], events.find((e) => e.type === 'user/message' && e.data.turn === 1).seq)
  assert.equal(nodes[two.endIndex], events.find((e) => e.type === 'assistant/message' && e.data.turn === 2).seq)
  const one = selectKeepTurnsRange(nodes, events, 1)
  assert.equal(one.keepFromTurn, 4)
  assert.equal(nodes[one.endIndex], events.find((e) => e.type === 'assistant/message' && e.data.turn === 3).seq)
  const three = selectKeepTurnsRange(nodes, events, 3)
  assert.equal(three.keepFromTurn, 2)
  assert.equal(nodes[three.endIndex], events.find((e) => e.type === 'assistant/message' && e.data.turn === 1).seq)
  assert.equal(selectKeepTurnsRange(nodes, events, 4).hasRange, false)
  assert.equal(selectKeepTurnsRange(nodes, events, 99).keepTurns, 20)
})

test('compaction: tool-heavy turns stay whole on both sides of the cut', () => {
  const events = [sys(), ...simpleTurn(1), turnStart(2), user(2, 'u2'), assistant(2, '', true), toolResult(2), assistantAfterTool(2, 'a2 done'), turnEnd(2), ...simpleTurn(3)]
  const nodes = nodesOf(events)
  const range = selectKeepTurnsRange(nodes, events, 1)
  assert.equal(range.keepFromTurn, 3)
  assert.equal(nodes[range.startIndex], events.find((e) => e.type === 'user/message' && e.data.turn === 1).seq)
  const turn2Last = events.find((e) => e.type === 'assistant/message' && e.data.turn === 2 && !e.data.message.content.some((b) => b.type === 'tool-call'))
  assert.equal(nodes[range.endIndex], turn2Last.seq)
  // every tool call opened inside the compressed span is answered inside it
  let open = 0
  for (let index = range.startIndex; index <= range.endIndex; index++) {
    const event = events.find((e) => e.seq === nodes[index])
    if (event.type === 'assistant/message') open += event.data.message.content.filter((b) => b.type === 'tool-call').length
    else if (event.type === 'tool/result') open--
    assert.ok(open >= 0)
  }
  assert.equal(open, 0)
})

test('compaction: an open turn at pre-step is not counted as completed', () => {
  const events = [sys(), ...simpleTurn(1), ...simpleTurn(2), ...simpleTurn(3), turnStart(4), user(4, 'open')]
  const nodes = nodesOf(events)
  const range = selectKeepTurnsRange(nodes, events, 1, 4)
  assert.equal(range.maxTurn, 3)
  assert.equal(range.keepFromTurn, 3)
  assert.equal(nodes[range.endIndex], events.find((e) => e.type === 'assistant/message' && e.data.turn === 2).seq)
  assert.ok(!nodes.slice(range.startIndex, range.endIndex + 1).some((seq) => seq >= 40))
  // fallback when a log has turn numbers but no turn/end markers yet
  const bare = [sys(), user(1, 'u1'), assistant(1, 'a1'), user(2, 'u2'), assistant(2, 'a2'), user(3, 'u3')]
  const bareRange = selectKeepTurnsRange(nodesOf(bare), bare, 1, 3)
  assert.equal(bareRange.maxTurn, 2)
  assert.equal(nodesOf(bare)[bareRange.endIndex], assistant(1, 'a1').seq)
})

test('preview: labels range, counts, busy and canCompact truthfully', () => {
  const events = [sys()]
  for (let turn = 1; turn <= 4; turn++) events.push(...simpleTurn(turn))
  const nodes = nodesOf(events)
  const preview = buildCompactionPreview(nodes, events, 60, 2)
  assert.equal(preview.available, undefined)
  assert.equal(preview.busy, false)
  assert.equal(preview.hasRange, true)
  assert.equal(preview.keepTurns, 2)
  assert.equal(preview.keepFromTurn, 3)
  assert.equal(preview.total, 8)
  assert.equal(preview.kept, 4)
  assert.equal(preview.compacting, 4)
  assert.equal(preview.canCompact, true)
  assert.deepEqual(preview.items.map((i) => i.status), ['compact', 'compact', 'compact', 'compact', 'keep', 'keep', 'keep', 'keep'])
  assert.equal(preview.items[0].role, 'user')
  assert.equal(preview.items[2].turn, 2)
  assert.equal(typeof preview.items[0].seq, 'number')
  // changing retention changes the labels without touching history
  assert.deepEqual(buildCompactionPreview(nodes, events, 60, 1).items.map((i) => i.status), ['compact', 'compact', 'compact', 'compact', 'compact', 'compact', 'keep', 'keep'])
  const keepFour = buildCompactionPreview(nodes, events, 60, 4)
  assert.equal(keepFour.hasRange, false)
  assert.equal(keepFour.canCompact, false)
  // a running turn disables scheduling
  const busyEvents = [...events, turnStart(5), user(5, 'u5')]
  assert.equal(isBusyFromEvents(busyEvents), true)
  const busyPreview = buildCompactionPreview(nodes, busyEvents, 60, 2)
  assert.equal(busyPreview.busy, true)
  assert.equal(busyPreview.canCompact, false)
})

test('preview: empty when nothing can be compacted', () => {
  const events = [sys(), ...simpleTurn(1), ...simpleTurn(2)]
  const preview = buildCompactionPreview(nodesOf(events), events, 60, 2)
  assert.equal(preview.hasRange, false)
  assert.equal(preview.compacting, 0)
  assert.equal(preview.canCompact, false)
})

test('preview: text extraction handles non-text messages, context sources and long text', () => {
  const events = [
    sys(), ev(11, 'user/message', { turn: 1, source: { kind: 'runtime-context' }, content: 'ctx' }),
    assistant(1, 'answer'), turnEnd(1),
    ev(21, 'user/message', { turn: 2, source: { kind: 'user' }, content: [{ type: 'image' }] }),
    assistant(2, 'done'), turnEnd(2),
    user(3, 'x'.repeat(600)), assistant(3, 'ok'), turnEnd(3),
  ]
  const preview = buildCompactionPreview(nodesOf(events), events, 60, 1)
  assert.equal(preview.items[0].kind, 'runtime-context')
  assert.ok(preview.items.some((i) => i.text.includes('[图片]')))
  const long = preview.items.find((i) => i.turn === 3 && i.role === 'user')
  assert.equal(long.chars, 600)
  assert.equal(long.truncated, true)
  assert.equal(long.text.length, 421)
  assert.equal(preview.items.filter((i) => i.status === 'compact').length, 4)
})

test('message detail: returns full text on demand and flags oversized content', () => {
  const long = ev(11, 'assistant/message', { turn: 1, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'y'.repeat(900) }] } })
  const detail = buildMessageDetail(long)
  assert.equal(detail.seq, 11)
  assert.equal(detail.role, 'assistant')
  assert.equal(detail.turn, 1)
  assert.equal(detail.chars, 900)
  assert.equal(detail.text.length, 900)
  assert.equal(detail.truncated, false)
  const huge = ev(12, 'assistant/message', { turn: 1, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'z'.repeat(200050) }] } })
  const big = buildMessageDetail(huge)
  assert.equal(big.chars, 200050)
  assert.equal(big.truncated, true)
  assert.equal(big.text.length, 200000)
  const image = ev(13, 'user/message', { turn: 1, source: { kind: 'user' }, content: [{ type: 'image' }] })
  assert.equal(buildMessageDetail(image).text, '[图片]')
  assert.equal(buildMessageDetail(ev(14, 'turn/end', { turn: 1 })), null)
  assert.equal(buildMessageDetail(null), null)
})

test('compaction result formatting is defensive', () => {
  const out = formatCompactionResult({ summary: [{ type: 'text', text: 'abc' }, { type: 'image' }, { type: 'text', text: 'de' }], shadowedSeqs: [1, 2, 3], shadowedTokenCount: 99 })
  assert.deepEqual(out, { compacted: true, replaced: 3, shadowedTokens: 99, summaryChars: 5 })
  assert.deepEqual(formatCompactionResult(null), { compacted: true, replaced: 0, shadowedTokens: 0, summaryChars: 0 })
})

test('text cleaning keeps body formatting and caps lengths', () => {
  assert.equal(cleanTitle(' a\n\tb  c '), 'a b c')
  assert.equal(cleanTitle('x'.repeat(500)).length, 200)
  assert.equal(cleanBody('a\r\nb\rc'), 'a\nb\nc')
  assert.equal(cleanBody('x'.repeat(300000)).length, 200000)
  assert.deepEqual(clampCardPoint(Number.NaN, 10), { x: 56, y: 10 })
})

console.log(`\n${passed} tests passed`)
