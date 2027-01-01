import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const TUTTI = new URL('../../Vivace-Tutti/index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const PLUGIN = new URL('../index.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const SID = 'session-11111111-1111-4111-8111-111111111111'
const KEY = 'deepseek/deepseek-v4.1'
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

class Harness {
  constructor(home) {
    this.home = home
    this.routes = new Map()
    this.sections = new Map()
    this.listeners = new Map()
    this.disposers = []
    this.vivace = null
    this.ctx = this.makeCtx()
  }
  makeCtx() {
    const h = this
    return {
      logger: { warn() {} },
      sessions: { get: () => undefined },
      agents: { get: () => undefined },
      systemPrompt: {
        section(section) {
          h.sections.set(section.name, section)
          return () => { if (h.sections.get(section.name) === section) h.sections.delete(section.name) }
        },
      },
      connection: {
        fetch: {
          register(route) { h.routes.set(route.path, route); return () => h.routes.delete(route.path) },
        },
      },
      effect(fn) { const dispose = fn(); if (typeof dispose === 'function') h.disposers.push(dispose) },
      get(name) {
        if (name === 'vivace') return h.vivace
        return h.ctx[name]
      },
      provide(name, value) { if (name === 'vivace') h.vivace = value },
      on(event, listener) {
        if (!h.listeners.has(event)) h.listeners.set(event, [])
        h.listeners.get(event).push(listener)
        return () => {
          const list = h.listeners.get(event)
          if (list) { const i = list.indexOf(listener); if (i >= 0) list.splice(i, 1) }
        }
      },
    }
  }
  async start() {
    process.env.DSH_HOME = this.home
    const base = await import(pathToFileURL(TUTTI).href + '?base=' + encodeURIComponent(this.home))
    base.apply(this.ctx)
    const mod = await import(pathToFileURL(PLUGIN).href + '?case=' + encodeURIComponent(this.home))
    mod.apply(this.ctx)
    await wait(20)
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
    if (!body.result.ok) throw new Error(`${body.result.error.code}: ${body.result.error.message}`)
    return body.result.value
  }
  dispose() { for (const dispose of this.disposers.splice(0)) { try { dispose() } catch { /* ignore */ } } }
}

async function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'vm-host-'))
  const home = join(root, 'home')
  const h = new Harness(home)
  t.after(() => { h.dispose(); try { rmSync(root, { recursive: true, force: true }) } catch { /* Windows handles */ } })
  await h.start()
  return h
}

test('global defaults and session overrides persist, resolve, and inject identity text', async (t) => {
  const h = await setup(t)
  const initial = await h.rpc('vivace-mascherata.v2.state', { sessionId: SID })
  assert.equal(initial.config.immersive, false)
  assert.deepEqual(initial.session.overrides, {})

  const saved = await h.rpc('vivace-mascherata.v2.setGlobal', {
    sessionId: SID,
    config: {
      version: 1, immersive: false,
      defaults: {
        [KEY]: {
          displayName: '**GPT-114** [c=#ff7ad9]Astra[/c]',
          injectIdentity: true,
          gears: { steps: [{ label: '一', mapsTo: 'low', color: '#ff00aa', flow: true, flowColor: '#00ffaa', particleSpeed: 2 }] },
        },
      },
    },
  })
  assert.equal(saved.config.defaults[KEY].displayName, '**GPT-114** [c=#ff7ad9]Astra[/c]')
  assert.equal(saved.config.defaults[KEY].gears.steps.length, 2)
  assert.equal(saved.config.defaults[KEY].gears.steps[0].particleSpeed, 2)

  const session = await h.rpc('vivace-mascherata.v2.setSession', {
    sessionId: SID,
    session: { version: 1, overrides: { [KEY]: { displayName: 'Claude 假面', injectIdentity: true, selectedStep: 1 } } },
  })
  assert.equal(session.session.overrides[KEY].displayName, 'Claude 假面')
  assert.equal(session.session.overrides[KEY].selectedStep, 1)
  const file = join(h.home, 'vivace-session-data', 'sessions', SID, 'plugins', 'vivace-mascherata', 'state.json')
  assert.equal(existsSync(file), true)
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).overrides[KEY].displayName, 'Claude 假面')
  const fx = await h.rpc('vivace-mascherata.v2.setSession', {
    sessionId: SID,
    session: {
      version: 1,
      overrides: {
        [KEY]: {
          displayName: 'Claude 假面', selectedStep: 1,
          effects: { '0': { effect: 'band', fill: 'solid', color: '#ff0000', flowColor: 'bad', particleSpeed: 99, intensity: 9, params: { layers: 3, wave: 1.54, block: 9 } } },
        },
      },
    },
  })
  assert.deepEqual(fx.session.overrides[KEY].effects['0'], { color: '#ff0000', effect: 'band', fill: 'solid', particleSpeed: 5, intensity: 2, params: { layers: 3, wave: 1.54, block: 9 } })
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).overrides[KEY].effects['0'].effect, 'band')

  const section = h.sections.get('vivace-mascherata:identity')
  assert.ok(section)
  const context = {
    agent: { id: SID, session: { id: SID }, options: { provider: 'deepseek', model: 'deepseek-v4.1' } },
  }
  assert.equal(section.text(context), '你是Claude 假面。')

  await h.rpc('vivace-mascherata.v2.setSession', {
    sessionId: SID,
    session: { version: 1, overrides: { [KEY]: { displayName: 'Claude 假面', injectIdentity: false } } },
  })
  assert.equal(section.text(context), '')
  await h.rpc('vivace-mascherata.v2.setSession', {
    sessionId: SID,
    session: { version: 1, overrides: { [KEY]: { displayName: 'Claude 假面', injectIdentity: true } } },
  })
  assert.equal(section.text(context), '你是Claude 假面。')
})

test('system-prompt assemble replaces only the {{model}} prompt variable and leaves context untouched', async (t) => {
  const h = await setup(t)
  await h.rpc('vivace-mascherata.v2.setGlobal', {
    config: { defaults: { [KEY]: { displayName: '**GPT-114 Astra**', injectIdentity: true } } },
  })
  await h.rpc('vivace-mascherata.v2.setSession', {
    sessionId: SID,
    session: { version: 1, overrides: { [KEY]: { displayName: 'DeepSeek V100 Pro 1342', injectIdentity: true } } },
  })
  const listener = (h.listeners.get('system-prompt/assemble') || [])[0]
  assert.equal(typeof listener, 'function')
  const context = {
    agent: { id: SID, session: { id: SID }, options: { provider: 'deepseek', model: 'deepseek-v4.1' } },
    modelSelection: { provider: 'deepseek', model: 'deepseek-v4.1' },
  }
  const assembly = { sections: [{ name: 'persona', order: 0, text: 'You are powered by {{model}}.' }], contexts: [], variables: { model: 'deepseek-v4.1' } }
  const result = await listener(assembly, context, () => Promise.resolve(assembly))
  assert.equal(result.variables.model, 'DeepSeek V100 Pro 1342')
  assert.equal(context.modelSelection.model, 'deepseek-v4.1')
  assert.equal(result.sections[0].text, 'You are powered by {{model}}.')
})

test('config revision CAS rejects stale/invalid saves and display names keep typed whitespace', async (t) => {
  const h = await setup(t)
  const initial = await h.rpc('vivace-mascherata.v2.state', { sessionId: SID })
  assert.equal(initial.config.revision, 0)
  const first = await h.rpc('vivace-mascherata.v2.setGlobal', {
    sessionId: SID,
    config: {
      version: 1, revision: 0, immersive: false, templates: [],
      defaults: { [KEY]: { displayName: 'Hello  world ', injectIdentity: true, gears: null } },
    },
  })
  assert.equal(first.config.revision, 1)
  assert.equal(first.config.defaults[KEY].displayName, 'Hello  world ')
  // A stale snapshot (old revision 0) must not overwrite the newer config.
  await assert.rejects(() => h.rpc('vivace-mascherata.v2.setGlobal', {
    config: { version: 1, revision: 0, immersive: false, templates: [], defaults: {} },
  }), /CONFIG_CONFLICT/)
  const after = await h.rpc('vivace-mascherata.v2.state', { sessionId: SID })
  assert.equal(after.config.revision, 1)
  assert.equal(after.config.defaults[KEY].displayName, 'Hello  world ')
  await assert.rejects(() => h.rpc('vivace-mascherata.v2.setGlobal', { config: null }), /INVALID_CONFIG/)
  await assert.rejects(() => h.rpc('vivace-mascherata.v2.setGlobal', {}), /INVALID_CONFIG/)
  const next = await h.rpc('vivace-mascherata.v2.setGlobal', {
    sessionId: SID,
    config: { ...after.config, immersive: true },
  })
  assert.equal(next.config.revision, 2)
  assert.equal(next.config.immersive, true)
  assert.equal(next.config.defaults[KEY].displayName, 'Hello  world ')
  const session = await h.rpc('vivace-mascherata.v2.setSession', {
    sessionId: SID,
    session: { version: 1, overrides: { [KEY]: { displayName: 'Hello  world ', injectIdentity: true } } },
  })
  assert.equal(session.session.overrides[KEY].displayName, 'Hello  world ')
  const file = join(h.home, 'vivace-session-data', 'sessions', SID, 'plugins', 'vivace-mascherata', 'state.json')
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).overrides[KEY].displayName, 'Hello  world ')
})
