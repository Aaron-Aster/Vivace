import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLIENT = join(HERE, '..', 'client.js')

function makeEnvironment() {
  const windowListeners = new Map()
  const documentListeners = new Map()
  const add = (map, type, handler) => {
    if (!map.has(type)) map.set(type, new Set())
    map.get(type).add(handler)
  }
  const remove = (map, type, handler) => { map.get(type)?.delete(handler) }
  const fire = (map, type, event) => { for (const handler of [...(map.get(type) ?? [])]) handler(event) }
  let active = false
  const calls = { request: [], exit: 0 }
  const documentElement = {
    async requestFullscreen(options) {
      calls.request.push(options)
      active = true
      fire(documentListeners, 'fullscreenchange', {})
    },
  }
  const document = {
    documentElement,
    addEventListener: (type, handler) => add(documentListeners, type, handler),
    removeEventListener: (type, handler) => remove(documentListeners, type, handler),
    async exitFullscreen() {
      calls.exit++
      active = false
      fire(documentListeners, 'fullscreenchange', {})
    },
  }
  Object.defineProperty(document, 'fullscreenElement', { get: () => (active ? documentElement : null) })
  let definition = null
  const window = {
    __ModuleLoader__: { load(def) { definition = def } },
    addEventListener: (type, handler) => add(windowListeners, type, handler),
    removeEventListener: (type, handler) => remove(windowListeners, type, handler),
  }
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  }
  const sandbox = { window, document, console, React }
  vm.runInNewContext(readFileSync(CLIENT, 'utf8'), sandbox, { filename: CLIENT })
  const plugin = definition.factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  const fireWindow = (type, event) => fire(windowListeners, type, event)
  const listeners = (map) => [...map.values()].reduce((sum, set) => sum + set.size, 0)
  return { plugin, window, document, calls, fireWindow, windowListeners, documentListeners, listeners }
}

function makeHost() {
  const slots = []
  const styles = []
  const effects = []
  const vivace = {
    locale: { active: () => 'zh' },
    ui: {
      registerSlot(name, options, component) {
        const entry = { name, options, component }
        slots.push(entry)
        return () => { const index = slots.indexOf(entry); if (index >= 0) slots.splice(index, 1) }
      },
      registerStyle(css) {
        styles.push(css)
        return () => { const index = styles.indexOf(css); if (index >= 0) styles.splice(index, 1) }
      },
    },
  }
  const ctx = {
    get(name) { return name === 'vivace' ? vivace : undefined },
    effect(fn) { const dispose = fn(); if (typeof dispose === 'function') effects.push(dispose); return dispose },
  }
  return {
    ctx, vivace, slots, styles, effects,
    cleanup() { for (const dispose of effects.splice(0).reverse()) dispose?.() },
  }
}

test('Vivace Solo injects only vivace and registers overlay slot and style', () => {
  const env = makeEnvironment()
  assert.deepEqual(Array.from(env.plugin.inject), ['vivace'])
  const host = makeHost()
  env.plugin.apply(host.ctx)
  assert.equal(host.slots.length, 1)
  assert.equal(host.slots[0].name, 'overlay')
  assert.equal(host.slots[0].options.id, 'vivace-solo')
  assert.equal(host.slots[0].options.order, 95)
  assert.equal(host.styles.length, 1)
  assert.match(host.styles[0], /\.vs-exit/)
  assert.equal(env.listeners(env.windowListeners), 1)
  assert.equal(env.listeners(env.documentListeners), 1)
  host.cleanup()
  assert.equal(host.slots.length, 0)
  assert.equal(host.styles.length, 0)
  assert.equal(env.listeners(env.windowListeners), 0)
  assert.equal(env.listeners(env.documentListeners), 0)
})

test('Vivace Solo toggles fullscreen with F11 or Ctrl+Shift+F and the exit button', async () => {
  const env = makeEnvironment()
  const host = makeHost()
  env.plugin.apply(host.ctx)
  const component = host.slots[0].component
  const render = () => {
    const element = component({ vivace: host.vivace })
    return element && typeof element.type === 'function' ? element.type(element.props) : element
  }
  assert.equal(render(), null)

  let prevented = 0
  let stopped = 0
  const key = (overrides) => ({
    key: '', ctrlKey: false, shiftKey: false,
    preventDefault() { prevented++ }, stopPropagation() { stopped++ },
    ...overrides,
  })
  env.fireWindow('keydown', key({ key: 'F11' }))
  await Promise.resolve()
  assert.equal(env.calls.request.length, 1)
  assert.equal(env.calls.request[0].navigationUI, 'hide')
  assert.equal(prevented, 1)
  assert.equal(stopped, 1)
  assert.equal(render().props.className, 'vs-exit')
  assert.equal(render().props.title, '退出全屏（F11 / Esc）')

  env.fireWindow('keydown', key({ key: 'F', ctrlKey: true, shiftKey: true }))
  await Promise.resolve()
  assert.equal(env.calls.exit, 1)
  assert.equal(render(), null)

  // Enter again and use the corner button to exit.
  env.fireWindow('keydown', key({ key: 'f', ctrlKey: true, shiftKey: true }))
  await Promise.resolve()
  assert.equal(env.calls.request.length, 2)
  let buttonEvent = { prevented: 0, stopped: 0, preventDefault() { this.prevented++ }, stopPropagation() { this.stopped++ } }
  render().props.onClick(buttonEvent)
  await Promise.resolve()
  assert.equal(env.calls.exit, 2)
  assert.equal(buttonEvent.prevented, 1)
  assert.equal(buttonEvent.stopped, 1)
  assert.equal(render(), null)

  // Unrelated keys are left alone.
  env.fireWindow('keydown', key({ key: 'Escape' }))
  assert.equal(prevented, 3)
  assert.equal(env.calls.request.length, 2)
  host.cleanup()
})

test('Vivace Solo stays quiet when the foundation service is absent', () => {
  const env = makeEnvironment()
  const effects = []
  env.plugin.apply({ get: () => undefined, effect(fn) { effects.push(fn) } })
  assert.equal(effects.length, 0)
  assert.equal(env.listeners(env.windowListeners), 0)
})
