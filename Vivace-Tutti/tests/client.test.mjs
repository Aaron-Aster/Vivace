import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')

function fakeReact() {
  const React = {
    Fragment: 'Fragment',
    createElement: (type, props, ...children) => ({ type, props, children }),
    memo: (component) => component,
    useRef: (value) => ({ current: value }),
    useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
    useEffect: () => {},
    useLayoutEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useSyncExternalStore: (_subscribe, get) => get(),
  }
  return React
}

function loadPlugin(file, { React, ReactDOM, document, globals = {} }) {
  let definition = null
  const sandbox = {
    document,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    React,
    ReactDOM,
    ...globals,
    window: {
      __ModuleLoader__: { load(def) { definition = def } },
      ...(globals.window || {}),
    },
  }
  vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: file })
  assert.ok(definition, `no module definition in ${file}`)
  assert.equal(typeof definition.factory, 'function')
  const require = (name) => {
    if (name === 'react') return React
    if (name === 'react-dom') return ReactDOM
    throw new Error('unexpected module: ' + name)
  }
  return { id: definition.id, plugin: definition.factory(require) }
}

function makeDocument() {
  const styles = []
  return {
    styles,
    head: { append(el) { styles.push(el) } },
    body: {},
    createElement() { return { textContent: '', remove() { this.removed = true } } },
  }
}

function makeClientCtx({ includeWorkspace = true, includeContextMenus = false, rpcHandler = null, document, sessionsService = null } = {}) {
  const services = {}
  const listeners = []
  const entries = []
  const menuContributions = []
  const effects = []
  const state = { refreshCount: 0, rpcCalls: [], selected: 's1', selectionListeners: new Set(), menuService: null }
  services.locale = { getSnapshot: () => ({ active: 'zh' }) }
  services.slots = {
    inject(name, callback) {
      const dispose = callback()
      return () => { try { dispose?.() } catch { /* ignore */ } }
    },
    register(options, component) {
      const entry = { ...options, component }
      entries.push(entry)
      return () => { const i = entries.indexOf(entry); if (i >= 0) entries.splice(i, 1) }
    },
  }
  services.connection = {
    rpc: {
      async call(base, method, payload, signal) {
        state.rpcCalls.push({ base, method, payload, signal })
        if (typeof rpcHandler === 'function') return rpcHandler(method, payload, signal)
        return { ok: true, value: { apiVersion: 1 } }
      },
    },
  }
  services.sessions = sessionsService || { refresh: async () => { state.refreshCount++ } }
  if (includeWorkspace) {
    services.uiWorkspace = {
      selection: {
        getSnapshot: () => ({ sessionId: state.selected }),
        subscribe(listener) { state.selectionListeners.add(listener); return () => state.selectionListeners.delete(listener) },
      },
    }
  }
  if (includeContextMenus) {
    state.menuService = {
      register(contribution) {
        menuContributions.push(contribution)
        return () => { const i = menuContributions.indexOf(contribution); if (i >= 0) menuContributions.splice(i, 1) }
      },
    }
    services.contextMenus = state.menuService
  }
  let ctx
  const makeSubCtx = () => {
    const sub = {
      get: (name) => services[name],
      effect: (fn, label) => ctx.effect(fn, label),
    }
    for (const name of Object.keys(services)) sub[name] = services[name]
    return sub
  }
  const tryPending = () => {
    for (const pending of [...listeners]) {
      if (pending.deps.every((dep) => services[dep])) {
        listeners.splice(listeners.indexOf(pending), 1)
        pending.callback(makeSubCtx())
      }
    }
  }
  ctx = {
    get: (name) => services[name],
    provide(name, value) { services[name] = value; return () => { delete services[name] } },
    effect(fn, label) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
      return typeof dispose === 'function' ? dispose : () => {}
    },
    inject(deps, callback) {
      const list = Array.isArray(deps) ? deps : [deps]
      if (list.every((dep) => services[dep])) callback(makeSubCtx())
      else listeners.push({ deps: list, callback })
    },
  }
  for (const name of Object.keys(services)) ctx[name] = services[name]
  return {
    ctx,
    services,
    state,
    entries,
    menuContributions,
    effects,
    document,
    addService(name, value) { services[name] = value; ctx[name] = value; if (name === 'contextMenus') state.menuService = value; tryPending() },
    selectSession(id) {
      state.selected = id
      for (const listener of [...state.selectionListeners]) listener()
    },
    cleanup() { for (const dispose of effects.splice(0).reverse()) { try { dispose() } catch { /* ignore */ } } },
  }
}

function base({ clientEnv = {}, sessionsService = null } = {}) {
  const React = fakeReact()
  const document = makeDocument()
  const def = loadPlugin(join(ROOT, 'Vivace-Tutti', 'client.js'), { React, document, globals: clientEnv })
  assert.equal(def.id, 'dsh-vivace-tutti')
  const ctx = makeClientCtx({ document, sessionsService })
  def.plugin.apply(ctx.ctx)
  return { api: ctx.services.vivace, host: ctx, document }
}

function fakeWatchdogEnv() {
  const timers = new Map()
  let nextTimerId = 0
  const storage = new Map()
  const state = { refreshes: 0, reloads: 0, ready: false, readyOnRefresh: false, listeners: new Set() }
  const sessionsService = {
    async refresh() {
      state.refreshes += 1
      if (!state.readyOnRefresh) return
      state.ready = true
      for (const listener of [...state.listeners]) listener()
    },
    list: {
      getSnapshot: () => ({ phase: state.ready ? 'ready' : 'pending' }),
      subscribe(listener) { state.listeners.add(listener); return () => state.listeners.delete(listener) },
    },
  }
  const clientEnv = {
    setTimeout(fn, ms) {
      const id = ++nextTimerId
      timers.set(id, { fn, ms })
      return { id, unref() {} }
    },
    clearTimeout(handle) { timers.delete(handle && handle.id) },
    window: {
      sessionStorage: {
        getItem: (key) => (storage.has(key) ? storage.get(key) : null),
        setItem: (key, value) => { storage.set(key, String(value)) },
      },
      location: { reload() { state.reloads += 1 } },
    },
  }
  const takeTimer = () => {
    const entry = timers.entries().next().value
    assert.ok(entry, 'watchdog should have a pending timer')
    timers.delete(entry[0])
    return entry[1]
  }
  return { state, sessionsService, clientEnv, timers, storage, takeTimer }
}

test('client base provides the vivace service and UI/RPC/locale helpers', async () => {
  const { api, host, document } = base()
  assert.equal(api.apiVersion, 1)
  assert.equal(api.locale.active(), 'zh')
  assert.equal(api.capabilities().ui, true)
  assert.equal(api.capabilities().rpc, true)
  assert.equal(api.capabilities().locale, true)
  assert.equal(api.capabilities().contextMenu, false)
  assert.equal(api.capabilities().sessionList, true)
  assert.equal(api.capabilities().settingsNavigation, false)
  assert.deepEqual(api.selection.current(), 's1')

  const seenSelection = []
  const offSelection = api.selection.subscribe((id) => seenSelection.push(id))
  assert.deepEqual(seenSelection, ['s1'])
  host.selectSession('s2')
  assert.equal(api.selection.current(), 's2')
  assert.deepEqual(seenSelection, ['s1', 's2'])
  offSelection()
  host.selectSession('s3')
  assert.equal(api.selection.current(), 's3')
  assert.deepEqual(seenSelection, ['s1', 's2'])

  // The base keeps the Desktop caption menubar (应用/编辑) visible in fullscreen.
  assert.equal(document.styles.length, 1)
  assert.match(document.styles[0].textContent, /data-windows-menu/)
  assert.match(document.styles[0].textContent, /data-fullscreen/)

  const baseStyleCount = document.styles.length
  const styleDispose = api.ui.registerStyle('.demo { color: red; }')
  assert.equal(document.styles.length, baseStyleCount + 1)
  assert.equal(document.styles[baseStyleCount].textContent, '.demo { color: red; }')
  styleDispose()
  assert.equal(document.styles[baseStyleCount].removed, true)

  const Component = () => null
  const offSlot = api.ui.registerSlot('input.toolbar.left', { id: 'demo', order: 4 }, Component)
  assert.equal(host.entries.length, 1)
  assert.equal(host.entries[0].name, 'conversation.input.left')
  assert.equal(host.entries[0].id, 'demo')
  assert.equal(host.entries[0].component, Component)
  offSlot()
  assert.equal(host.entries.length, 0)
  assert.throws(() => api.ui.registerSlot('nope', {}, Component), (error) => error.code === 'UNKNOWN_SLOT')

  assert.equal(await api.sessionsList.refresh(), true)
  assert.equal(host.state.refreshCount, 1)

  const opened = []
  host.addService('settingsNavigation', { open(target) { opened.push(target) } })
  assert.equal(api.capabilities().settingsNavigation, true)
  assert.equal(api.ui.openSettings('vivace-mascherata'), true)
  assert.equal(opened.length, 1)
  assert.equal(opened[0].section, 'vivace-mascherata')
  assert.equal(api.ui.openSettings(''), false)
})

test('session list watchdog retries a stalled first pull once and disarms when ready', async () => {
  const env = fakeWatchdogEnv()
  const { host } = base({ clientEnv: env.clientEnv, sessionsService: env.sessionsService })
  assert.equal(env.timers.size, 1)
  const first = env.takeTimer()
  assert.equal(first.ms, 5000)
  env.state.readyOnRefresh = true
  first.fn()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(env.state.refreshes, 1)
  assert.equal(env.state.reloads, 0)
  assert.equal(env.timers.size, 0)
  assert.equal(env.state.listeners.size, 0)
  host.cleanup()
})

test('session list watchdog reloads once when the pull stays stalled, then rate-limits itself', async () => {
  const env = fakeWatchdogEnv()
  let run = base({ clientEnv: env.clientEnv, sessionsService: env.sessionsService })
  const first = env.takeTimer()
  assert.equal(first.ms, 5000)
  first.fn()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(env.state.refreshes, 1)
  const second = env.takeTimer()
  assert.equal(second.ms, 7000)
  second.fn()
  assert.equal(env.state.reloads, 1)
  assert.equal(env.timers.size, 0)
  run.host.cleanup()

  // A fresh window that is still pending inside the guard window does not
  // enter a reload loop.
  run = base({ clientEnv: env.clientEnv, sessionsService: env.sessionsService })
  env.takeTimer().fn()
  await Promise.resolve()
  await Promise.resolve()
  env.takeTimer().fn()
  assert.equal(env.state.reloads, 1)
  run.host.cleanup()
})

test('client base maps every logical slot name to its official slot', () => {
  const { api, host } = base()
  const expected = {
    'input.toolbar.left': 'conversation.input.left',
    'input.toolbar.right': 'conversation.input.right',
    overlay: 'shell.overlay',
    'settings.page': 'settings.section',
    'settings.icon': 'settings.section.icon',
    'contextMenu.icon': 'contextMenu.icon',
    'model.label': 'conversation.input.model.label',
    'model.options': 'conversation.input.model.options',
    'model.pane': 'conversation.input.model.pane',
  }
  for (const [logical, official] of Object.entries(expected)) {
    const off = api.ui.registerSlot(logical, { id: 'x-' + logical, key: 'k-' + logical, order: 5 }, () => null)
    const entry = host.entries.find((item) => item.id === 'x-' + logical || item.key === 'k-' + logical)
    assert.ok(entry, 'missing slot for ' + logical)
    assert.equal(entry.name, official)
    off()
  }
  assert.equal(host.entries.length, 0)
})

test('client base RPC unwraps values and reports server failures', async () => {
  let mode = 'ok'
  const React = fakeReact()
  const document = makeDocument()
  const def = loadPlugin(join(ROOT, 'Vivace-Tutti', 'client.js'), { React, document })
  const host = makeClientCtx({
    document,
    rpcHandler: async (method, payload, signal) => mode === 'ok'
      ? { ok: true, value: { method, payload, hadSignal: Boolean(signal) } }
      : { ok: false, error: { message: 'DEMO_FAILED: nope' } },
  })
  def.plugin.apply(host.ctx)
  const api = host.services.vivace
  const signal = new AbortController().signal
  assert.deepEqual(await api.rpc.call('demo.method', { a: 1 }, signal), { method: 'demo.method', payload: { a: 1 }, hadSignal: true })
  assert.equal(host.state.rpcCalls[0].base, '/api')
  mode = 'error'
  await assert.rejects(() => api.rpc.call('demo.method', {}), /DEMO_FAILED: nope/)
})

test('client base binds optional context menus late and unregisters cleanly', () => {
  const React = fakeReact()
  const document = makeDocument()
  const def = loadPlugin(join(ROOT, 'Vivace-Tutti', 'client.js'), { React, document })
  const host = makeClientCtx({ document })
  def.plugin.apply(host.ctx)
  const api = host.services.vivace
  const ran = []
  const off = api.contextMenu.registerSessionAction({
    id: 'demo.menu',
    actionId: 'do',
    order: 900,
    iconKey: 'demo.icon',
    label: () => 'Do it',
    danger: true,
    afterContent: true,
    separatorBefore: true,
    visible: ({ title }) => title === 'Show',
    run: ({ sessionId, title }) => { ran.push({ sessionId, title }) },
  })
  assert.equal(host.menuContributions.length, 0)
  const menuService = {
    register(contribution) {
      host.menuContributions.push(contribution)
      return () => { const i = host.menuContributions.indexOf(contribution); if (i >= 0) host.menuContributions.splice(i, 1) }
    },
  }
  host.addService('contextMenus', menuService)
  assert.equal(api.capabilities().contextMenu, true)
  assert.equal(host.menuContributions.length, 1)
  const contribution = host.menuContributions[0]
  assert.equal(contribution.id, 'demo.menu')
  assert.equal(contribution.target, 'session')
  assert.equal(contribution.order, 900)
  assert.equal(contribution.resolve({ sessionId: 's1', displayTitle: 'Hide' }).length, 0)
  const actions = Array.from(contribution.resolve({ sessionId: 's1', displayTitle: 'Show' }))
  assert.equal(actions.length, 1)
  assert.equal(actions[0].id, 'do')
  assert.equal(actions[0].label, 'Do it')
  assert.equal(actions[0].icon.key, 'demo.icon')
  assert.equal(actions[0].danger, true)
  assert.equal(actions[0].afterContent, true)
  assert.equal(actions[0].separatorBefore, true)
  actions[0].run()
  assert.deepEqual(ran, [{ sessionId: 's1', title: 'Show' }])
  off()
  assert.equal(host.menuContributions.length, 0)
  assert.equal(api.contextMenu.registerSessionAction({ id: 'x', label: 'x', run() {} })(), undefined)
  host.cleanup()
})

test('Prelude client injects only vivace and registers its two logical slots', () => {
  const React = fakeReact()
  const document = makeDocument()
  const { api, host } = base()
  // Reuse a fresh host so we can inspect the feature plugin's own registrations.
  const featureHost = makeClientCtx({ document })
  const baseDef = loadPlugin(join(ROOT, 'Vivace-Tutti', 'client.js'), { React, document })
  baseDef.plugin.apply(featureHost.ctx)
  const prelude = loadPlugin(join(ROOT, 'Vivace-Prelude', 'client.js'), { React, document })
  assert.deepEqual(Array.from(prelude.plugin.inject), ['vivace'])
  prelude.plugin.apply(featureHost.ctx)
  const slots = featureHost.entries.filter((item) => String(item.id).startsWith('vivace-prelude'))
  assert.deepEqual(slots.map((item) => item.name).sort(), ['conversation.input.left', 'shell.overlay'])
  assert.equal(slots.find((item) => item.name === 'conversation.input.left').order, 40)
  assert.equal(slots.find((item) => item.name === 'shell.overlay').order, 60)
  assert.equal(featureHost.document.styles.length, 2)
  featureHost.cleanup()
  host.cleanup()
  assert.ok(api)
})

test('Coda client injects only vivace and registers menu, overlay and settings', async () => {
  const React = fakeReact()
  const ReactDOM = { createPortal: (node) => node }
  const document = makeDocument()
  const featureHost = makeClientCtx({
    document,
    includeContextMenus: true,
    rpcHandler: async (method) => {
      if (method === 'vivace-coda.state') {
        return { ok: true, value: { config: { autoCleanEnabled: false, autoCleanDays: 7 }, pending: [], trash: [], nextCheckAt: null } }
      }
      return { ok: true, value: {} }
    },
  })
  const baseDef = loadPlugin(join(ROOT, 'Vivace-Tutti', 'client.js'), { React, document })
  baseDef.plugin.apply(featureHost.ctx)
  const coda = loadPlugin(join(ROOT, 'Vivace-Coda', 'client.js'), { React, ReactDOM, document })
  assert.deepEqual(Array.from(coda.plugin.inject), ['vivace'])
  coda.plugin.apply(featureHost.ctx)
  await new Promise((resolve) => setTimeout(resolve, 20))
  const names = featureHost.entries.map((item) => item.name).sort()
  assert.deepEqual(names, ['contextMenu.icon', 'settings.section', 'settings.section.icon', 'shell.overlay'])
  const settings = featureHost.entries.find((item) => item.name === 'settings.section')
  assert.equal(settings.id, 'vivace-coda')
  assert.equal(settings.order, 900)
  assert.equal(settings.label(), '会话回收站')
  const overlay = featureHost.entries.find((item) => item.name === 'shell.overlay')
  assert.equal(overlay.id, 'vivace-coda')
  assert.equal(overlay.order, 80)
  const icon = featureHost.entries.find((item) => item.name === 'contextMenu.icon')
  assert.equal(icon.key, 'vivace-coda.delete')
  const contributions = featureHost.menuContributions.filter((item) => item.id === 'vivace-coda.delete')
  assert.equal(contributions.length, 1)
  const actions = Array.from(contributions[0].resolve({ sessionId: 's1', displayTitle: 'Demo' }))
  assert.equal(actions.length, 1)
  assert.equal(actions[0].label, '删除会话…')
  assert.equal(actions[0].icon.key, 'vivace-coda.delete')
  assert.equal(actions[0].danger, true)
  assert.deepEqual(featureHost.state.rpcCalls.map((call) => call.method), ['vivace-coda.state'])
  featureHost.cleanup()
  assert.equal(featureHost.entries.length, 0)
  assert.equal(featureHost.menuContributions.length, 0)
  assert.equal(featureHost.document.styles[0].removed, true)
})
