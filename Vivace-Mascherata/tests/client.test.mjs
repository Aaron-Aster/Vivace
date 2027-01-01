import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const FILE = join(ROOT, 'Vivace-Mascherata', 'client.js')
const SOURCE = readFileSync(FILE, 'utf8')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function fakeReact() {
  return {
    Fragment: 'Fragment',
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (value) => ({ current: value }),
    useCallback: (fn) => fn,
    useSyncExternalStore: (_subscribe, get) => get(),
  }
}

test('Mascherata client injects only vivace and registers label, menu, pane, immersive and settings entries', async () => {
  let definition = null
  const entries = []
  const styles = []
  const effects = []
  const services = {}
  const state = { sessionId: 'session-11111111-1111-4111-8111-111111111111' }
  const React = fakeReact()
  const fakeDocument = {
    head: { append(el) { styles.push(el) } },
    documentElement: { dataset: {} },
    body: {},
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement() { return { textContent: '', remove() { this.removed = true } } },
  }
  services.vivace = {
    apiVersion: 1,
    selection: {
      current: () => state.sessionId,
      subscribe(listener) { listener(state.sessionId); return () => {} },
    },
    rpc: {
      async call(_method, _payload) {
        return { config: { version: 1, immersive: false, defaults: {} }, session: { version: 1, overrides: {} } }
      },
    },
    model: {
      readCatalog: async () => ({ status: 'ready', value: { groups: [] } }),
      directory: () => null,
    },
    ui: {
      registerStyle(css) {
        const el = { textContent: css, remove() { this.removed = true } }
        styles.push(el)
        return () => { el.removed = true }
      },
      registerSlot(name, options, Component) {
        const entry = { name, options, component: Component }
        entries.push(entry)
        return () => { const i = entries.indexOf(entry); if (i >= 0) entries.splice(i, 1) }
      },
    },
  }
  const ctx = {
    get(name) { return services[name] },
    effect(fn) { const dispose = fn(); if (typeof dispose === 'function') effects.push(dispose) },
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(def) { definition = def } } },
    document: fakeDocument,
    console: { warn() {}, error() {} },
    setTimeout,
    clearTimeout,
    setInterval: () => ({ unref() {} }),
    clearInterval() {},
    React,
    ReactDOM: { createPortal: (node) => node },
  }
  vm.runInNewContext(SOURCE, sandbox, { filename: FILE })
  assert.ok(definition)
  assert.equal(definition.id, 'dsh-vivace-mascherata')
  const plugin = definition.factory((name) => (name === 'react' ? React : sandbox.ReactDOM))
  assert.deepEqual(Array.from(plugin.inject), ['vivace'])
  plugin.apply(ctx)
  await wait(10)

  assert.deepEqual(entries.map((entry) => entry.name).sort(), [
    'input.toolbar.right',
    'model.label',
    'model.options',
    'model.pane',
    'settings.icon',
    'settings.page',
  ])
  assert.equal(entries.find((entry) => entry.name === 'model.pane').options.key, 'vivace-mascherata')
  assert.equal(entries.find((entry) => entry.name === 'settings.page').options.label(), '模型显示与档位')
  const zhMeta = JSON.parse(readFileSync(join(ROOT, 'Vivace-Mascherata', 'locale', 'zh.json'), 'utf8'))
  const enMeta = JSON.parse(readFileSync(join(ROOT, 'Vivace-Mascherata', 'locale', 'en.json'), 'utf8'))
  assert.equal(zhMeta.meta.title, 'Vivace Mascherata · 模型显示与档位')
  assert.equal(enMeta.meta.title, 'Vivace Mascherata · Model Display & Gears')
  // Opening the immersive card/menu must not move or scale any component (only opacity may fade).
  assert.match(styles[0].textContent, /@keyframes vm-pop-in \{ from \{ opacity:0; \} to \{ opacity:1; \} \}/)
  assert.match(styles[0].textContent, /@keyframes vm-menu-in \{ from \{ opacity:0; \} to \{ opacity:1; \} \}/)
  assert.match(styles[0].textContent, /\.vm-popover \.vm-stage-label \{ animation:none; \}/)
  assert.match(styles[0].textContent, /data-vm-native-model/)
  assert.match(styles[0].textContent, /vm-glitch/)
  assert.match(styles[0].textContent, /--dsw-alias-button-primary-fill/)
  assert.match(styles[0].textContent, /--dsw-alias-button-primary-hover/)
  assert.doesNotMatch(styles[0].textContent, /linear-gradient\(135deg, #5865ff/)
  assert.match(styles[0].textContent, /\.vm-popover\s*\{[^}]*width:min\(252px/)
  assert.match(styles[0].textContent, /\.vm-track\s*\{[^}]*height:24px/)
  assert.match(styles[0].textContent, /\.vm-knob\s*\{[^}]*width:28px[^}]*height:28px/)
  assert.match(styles[0].textContent, /\.vm-track-wrap\.vm-dragging \.vm-knob\s*\{[^}]*scale\(1\.145\)/)
  assert.match(styles[0].textContent, /\.vm-center-btn\s*\{[^}]*height:43px/)
  assert.match(styles[0].textContent, /\.vm-dot\s*\{[^}]*width:4px[^}]*height:4px/)
  assert.match(styles[0].textContent, /\.vm-model-menu\s*\{\s*position:absolute/)
  assert.match(styles[0].textContent, /\.vm-editor-input\s*\{/)
  assert.match(styles[0].textContent, /\.vm-brightness-range\s*\{/)
  assert.doesNotMatch(styles[0].textContent, /vm-flow-hint/)
  assert.match(styles[0].textContent, /\.vm-selectbox\s*\{/)
  assert.match(styles[0].textContent, /\.vm-select-list\s*\{/)
  assert.match(styles[0].textContent, /\.vm-pane\s*\{[^}]*width:252px/)
  assert.match(styles[0].textContent, /\.vm-model-menu\s*\{[^}]*bottom:calc\(100% \+ 6px\)/)
  assert.match(styles[0].textContent, /\.vm-particle-canvas\s*\{/)
  assert.match(styles[0].textContent, /@keyframes vm-flow/)
  assert.match(styles[0].textContent, /@keyframes vm-scan/)
  assert.match(styles[0].textContent, /\.vm-model-search\s*\{/)
  assert.match(styles[0].textContent, /\[data-model-menu\]:has\(\.vm-pane\)\s*\{[^}]*--dsw-menu-surface-fill:transparent/)
  assert.match(styles[0].textContent, /\.vm-track-fill, \.vm-rail-canvas, \.vm-scan-wrap\s*\{[^}]*transition:width/)
  assert.match(styles[0].textContent, /\.vm-track-wrap\.vm-dragging \.vm-knob\s*\{[^}]*transition:left 0s/)
  assert.match(styles[0].textContent, /\.vm-track-wrap\.vm-dragging \.vm-track-fill[^}]*transition:none/)
  assert.match(styles[0].textContent, /\.vm-center-model \.vm-rich\s*\{[^}]*white-space:nowrap/)
  assert.match(styles[0].textContent, /\.vm-center-model\.vm-center-name-long\s*\{[^}]*font-size:11px/)
  assert.doesNotMatch(SOURCE, /h\('select'|<select\b/)
  assert.match(SOURCE, /placement !== 'trigger'/)
  assert.match(SOURCE, /MusicGlyph/)
  assert.doesNotMatch(SOURCE, /h\(BoltIcon\)/)
  assert.doesNotMatch(SOURCE, /vm-model-chevron|vm-chevron/)
  assert.match(styles[0].textContent, /\.vm-settings-layout\s*\{/)
  assert.match(styles[0].textContent, /\.vm-preview-panel\s*\{/)
  assert.match(styles[0].textContent, /\.vm-template-row\s*\{/)
  assert.match(SOURCE, /builtin:default/)
  assert.match(SOURCE, /function builtinDefaultSteps/)
  assert.doesNotMatch(SOURCE, /builtin:ultra|builtinUltraSteps/)
  assert.match(SOURCE, /还没有我的模板，点右上角「＋ 存为模板」把当前档位方案存下来/)
  assert.match(SOURCE, /LAST_MODEL_STORAGE_KEY = 'vivace\.mascherata\.settings\.lastModel'/)
  assert.match(SOURCE, /flow: false/)
  assert.doesNotMatch(SOURCE, /EditGlyph|vm-edit-mark/)
  assert.doesNotMatch(SOURCE, /ui\.openSettings/)
  assert.match(styles[0].textContent, /\.vm-center-static/)
  assert.match(SOURCE, /TEMPLATE_SCROLL_ROWS = 10/)
  assert.match(SOURCE, /vm-template-search/)
  assert.match(SOURCE, /当前档位特效/)
  assert.match(SOURCE, /自动保存到本会话/)
  assert.match(SOURCE, /defer: 180/)
  assert.doesNotMatch(SOURCE, /builtin:glitch|builtinGlitchSteps/)
  assert.match(SOURCE, /清除本档改动/)
  assert.match(SOURCE, /清除显示名改动/)
  assert.match(SOURCE, /保存失败，请重试/)
  assert.doesNotMatch(SOURCE, /SETTINGS_DRAFT_CACHE|已恢复上次未保存的草稿/)
  assert.match(SOURCE, /EFFECT_DESCRIPTIONS/)
  assert.match(styles[0].textContent, /\.vm-edit-tabs/)
  assert.match(styles[0].textContent, /\.vm-effect-editor/)
  assert.match(styles[0].textContent, /\.vm-settings-topbar/)
  assert.match(styles[0].textContent, /\.vm-detail-section/)
  assert.match(styles[0].textContent, /\.vm-preview-dock/)
  assert.match(styles[0].textContent, /\.vm-template-confirm/)
  assert.match(styles[0].textContent, /\.vm-template-list\s*\{[^}]*overflow-y:auto/)
  assert.match(styles[0].textContent, /\[data-vm-effect="bars"\] \.vm-scan-wrap/)
  assert.match(styles[0].textContent, /html\[data-vivace-mascherata-theme="light"\] \.vm-settings-topbar/)
  assert.match(styles[0].textContent, /\.vm-detail-palettes/)
  assert.match(styles[0].textContent, /\.vm-step-quick/)
  assert.match(styles[0].textContent, /data-vm-fill="solid"/)
  assert.match(SOURCE, /const renderQuickEditor = \(index\)/)
  assert.match(SOURCE, /快捷设置第/)
  assert.match(styles[0].textContent, /\.vm-track-wrap\.vm-grad-slide \.vm-track-fill/)
  assert.match(styles[0].textContent, /\.vm-track-wrap\.vm-grad-sheen \.vm-track-fill::after/)
  assert.match(styles[0].textContent, /@keyframes vm-grad-sheen/)
  assert.match(SOURCE, /data-vm-gradient-flow/)
  assert.match(SOURCE, /渐变流动/)
  assert.match(SOURCE, /光波流动/)
  assert.match(SOURCE, /镜像流动/)
  assert.match(SOURCE, /经典双色/)
  assert.match(SOURCE, /中间色标数/)
  assert.match(SOURCE, /自动色标：共/)
  assert.match(SOURCE, /aria-label': '删除线'/)
  assert.match(styles[0].textContent, /\.vm-strike-glyph\s*\{[^}]*text-decoration:line-through/)
  assert.match(styles[0].textContent, /\.vm-flow-layer\s*\{[^}]*animation:vm-flow-slide/)
  assert.match(styles[0].textContent, /@keyframes vm-flow-slide/)
  assert.match(styles[0].textContent, /@keyframes vm-flow-slide \{ 0% \{ transform:translateX\(0\); \} 100% \{ transform:translateX\(-50%\); \} \}/)
  assert.match(styles[0].textContent, /\.vm-paused \.vm-flow-layer/)
  assert.match(SOURCE, /vm-flow-layer/)
  assert.match(SOURCE, /if \(event\.isComposing \|\| event\.keyCode === 229\) return/)
  assert.match(SOURCE, /if \(!snapshot\.configLoaded\) throw new Error\('配置尚未加载完成，请稍后重试'\)/)
  assert.match(SOURCE, /CONFIG_CONFLICT/)
  assert.match(SOURCE, /if \(!st\.sessionLoaded\) \{\s*return h\('div'/)
  assert.match(SOURCE, /读取当前会话失败/)
  assert.match(SOURCE, /catalogState/)
  assert.match(SOURCE, /重新读取模型目录/)
  assert.match(SOURCE, /hostLocked/)
  assert.match(SOURCE, /sessionLoaded: false/)

  const helpers = plugin.__test
  assert.deepEqual(Array.from(helpers.EFFECT_OPTIONS.map((option) => option.value)), ['none', 'dots', 'band', 'bars', 'ripple', 'arc', 'leaves', 'fireworks', 'glitch', 'meteor', 'bubble', 'strings'])
  assert.equal(helpers.effectOf({ flow: true }), 'dots')
  assert.equal(helpers.effectOf({ flow: false }), 'none')
  assert.equal(helpers.effectOf({ effect: 'band', flow: false }), 'band')
  const expectedThemes = [
    ['极光飘带', 'band'], ['声浪频谱', 'bars'], ['清泉涟漪', 'ripple'], ['紫青电弧', 'arc'], ['金秋落叶', 'leaves'],
    ['火树银花', 'fireworks'], ['赛博故障', 'glitch'], ['流星雨夜', 'meteor'], ['深海气泡', 'bubble'], ['月下琴弦', 'strings'],
  ]
  assert.deepEqual(Array.from(helpers.BUILTIN_TEMPLATES, (t) => ({ id: t.id, name: t.name, builtin: t.builtin })), [
    { id: 'builtin:default', name: '默认', builtin: 'default' },
    ...expectedThemes.map(([name, effect]) => ({ id: `builtin:theme:${effect}`, name, builtin: 'theme' })),
  ])
  assert.ok(Array.from(helpers.BUILTIN_EFFECT_TEMPLATES).every((theme) => Array.from(theme.name).length === 4))
  assert.deepEqual(Array.from(helpers.BUILTIN_EFFECT_TEMPLATES, (theme) => theme.effect), expectedThemes.map(([, effect]) => effect))
  assert.equal(new Set(expectedThemes.map(([, effect]) => effect)).size, 10)
  const builtEfforts = [{ id: 'off', name: 'Off' }, { id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }]
  const plainGradient = (g) => (g ? { middleStops: g.middleStops, angle: g.angle, flow: g.flow } : null)
  const builtSteps = Array.from(helpers.builtinDefaultSteps(builtEfforts), (s) => ({ label: s.label, mapsTo: s.mapsTo, color: s.color, fill: s.fill, flow: s.flow, effect: s.effect, flowColor: s.flowColor, params: { ...s.params }, gradient: plainGradient(s.gradient) }))
  assert.deepEqual(builtSteps, [
    { label: 'Off', mapsTo: 'off', color: '#4685ff', fill: 'solid', flow: false, effect: 'none', flowColor: '#4685ff', params: {}, gradient: null },
    { label: 'Low', mapsTo: 'low', color: '#4685ff', fill: 'solid', flow: false, effect: 'none', flowColor: '#4685ff', params: {}, gradient: null },
    { label: 'High', mapsTo: 'high', color: '#4685ff', fill: 'solid', flow: false, effect: 'none', flowColor: '#4685ff', params: {}, gradient: null },
    { label: 'Max', mapsTo: 'max', color: '#2a42d2', fill: 'gradient', flow: true, effect: 'dots', flowColor: '#a473ff', params: { glow: 1, trail: 1 }, gradient: { middleStops: 7, angle: 100, flow: 'slide' } },
  ])
  const builtSix = helpers.builtinDefaultSteps(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id.toUpperCase() })))
  assert.equal(builtSix.length, 6)
  assert.deepEqual(Array.from(builtSix, (s) => s.fill), ['solid', 'solid', 'solid', 'solid', 'solid', 'gradient'])
  assert.deepEqual(Array.from(builtSix, (s) => s.effect), ['none', 'none', 'none', 'none', 'none', 'dots'])
  assert.equal(builtSix[5].color, '#2a42d2')
  assert.equal(builtSix[5].flowColor, '#a473ff')
  assert.equal(builtSix[0].gradient, undefined)
  assert.equal(plainGradient(builtSix[5].gradient).flow, 'slide')
  assert.deepEqual(plainGradient(builtSix[5].gradient), { middleStops: 7, angle: 100, flow: 'slide' })
  const autoMax = builtSix[5].gradient
  const autoColor = builtSix[5].color
  const autoFlow = builtSix[5].flowColor
  const stops = Array.from(helpers.buildFlowGradientStops(autoMax, autoColor, autoFlow), (stop) => ({ ...stop }))
  assert.equal(stops.length, 9)
  assert.deepEqual(stops[0], { at: 0, color: '#2a42d2' })
  assert.deepEqual(stops[8], { at: 1, color: '#a473ff' })
  assert.deepEqual(stops.map((stop) => stop.at), [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1])
  assert.equal(new Set(stops.map((stop) => stop.color)).size, 9)
  assert.ok(stops.every((stop) => /^#[0-9a-f]{6}$/.test(stop.color)))
  assert.notEqual(stops[4].color, stops[0].color)
  assert.notEqual(stops[4].color, stops[8].color)
  // User-chosen middle stop count controls the generated stop list: 0 → just the two endpoints.
  assert.deepEqual(Array.from(helpers.buildFlowGradientStops({ middleStops: 0 }, '#111111', '#222222'), (stop) => ({ ...stop })), [{ at: 0, color: '#111111' }, { at: 1, color: '#222222' }])
  const threeMiddle = Array.from(helpers.buildFlowGradientStops({ middleStops: 3, angle: 100, flow: 'sheen' }, '#4647dd', '#a473ff'), (stop) => ({ ...stop }))
  assert.equal(threeMiddle.length, 5)
  assert.deepEqual(threeMiddle.map((stop) => stop.at), [0, 0.25, 0.5, 0.75, 1])
  for (let i = 1; i < threeMiddle.length; i += 1) assert.ok(threeMiddle[i].at > threeMiddle[i - 1].at)
  // OKLab interpolation keeps endpoints exact and is symmetric; different theme colors regenerate stops.
  assert.equal(helpers.mixGradientColor('#2a42d2', '#a473ff', 0), '#2a42d2')
  assert.equal(helpers.mixGradientColor('#2a42d2', '#a473ff', 1), '#a473ff')
  const midColor = helpers.mixGradientColor('#2a42d2', '#a473ff', 0.5)
  assert.match(midColor, /^#[0-9a-f]{6}$/)
  assert.notEqual(midColor, '#2a42d2')
  assert.notEqual(midColor, '#a473ff')
  assert.equal(helpers.mixGradientColor('#000000', '#ffffff', 0.5), helpers.mixGradientColor('#ffffff', '#000000', 0.5))
  const blueStops = Array.from(helpers.buildFlowGradientStops({ middleStops: 5, angle: 100, flow: 'slide' }, '#4685ff', '#ff7ad9'), (stop) => ({ ...stop }))
  assert.equal(blueStops.length, 7)
  assert.deepEqual(blueStops[0], { at: 0, color: '#4685ff' })
  assert.deepEqual(blueStops[6], { at: 1, color: '#ff7ad9' })
  assert.notEqual(blueStops[3].color, stops[4].color)
  // slide CSS = mirrored auto stops: main color at 0%, effect color once at 50%, main color again at 100%.
  const slideCss = helpers.buildFlowGradientImage(autoMax, autoColor, autoFlow)
  assert.ok(slideCss.startsWith(`linear-gradient(100deg, #2a42d2 0%, ${stops[1].color} 6.25%, `))
  assert.ok(slideCss.includes(`#a473ff 50%,`))
  assert.ok(slideCss.endsWith('#2a42d2 100%)'))
  assert.equal((slideCss.match(/#a473ff 50%/g) || []).length, 1)
  assert.equal((slideCss.match(/%/g) || []).length, 17)
  // sheen CSS = forward auto ramp only (9 stops at 0, 12.5, ..., 100%).
  const sheenCss = helpers.buildFlowGradientImage({ middleStops: 7, angle: 100, flow: 'sheen' }, autoColor, autoFlow)
  assert.ok(sheenCss.startsWith(`linear-gradient(100deg, #2a42d2 0%, ${stops[1].color} 12.5%, `))
  assert.ok(sheenCss.endsWith('#a473ff 100%)'))
  assert.equal((sheenCss.match(/%/g) || []).length, 9)
  assert.equal(helpers.buildFlowGradientImage(null, '#2a42d2', '#a473ff'), '')
  assert.equal(helpers.buildFlowGradientImage({ middleStops: 7 }, '#2a42d2', '#a473ff').includes('#2a42d2 0%'), true)
  const mirrored = helpers.mirrorGradientStops([{ at: 0, color: '#111111' }, { at: 0.5, color: '#222222' }, { at: 1, color: '#333333' }])
  assert.deepEqual(Array.from(mirrored, (stop) => ({ ...stop })), [
    { at: 0, color: '#111111' }, { at: 0.25, color: '#222222' }, { at: 0.5, color: '#333333' },
    { at: 0.75, color: '#222222' }, { at: 1, color: '#111111' },
  ])
  assert.deepEqual({ ...helpers.normalizeStepGradient({ middleStops: 4.4, angle: 90, flow: 'sheen' }) }, { middleStops: 4, angle: 90, flow: 'sheen' })
  assert.deepEqual({ ...helpers.normalizeStepGradient({ middleStops: 999 }) }, { middleStops: 12, angle: 100, flow: 'slide' })
  // legacy explicit stops migrate to their middle-stop count; stored stop colors are ignored.
  assert.deepEqual({ ...helpers.normalizeStepGradient({ stops: [{ at: 0 }, { at: 1 }, { at: 0.5 }], angle: 90, flow: 'sheen' }) }, { middleStops: 1, angle: 90, flow: 'sheen' })
  assert.equal(helpers.normalizeStepGradient({ flow: 'slide' }), null)
  assert.equal(helpers.normalizeStepGradient({ stops: [] }), null)
  assert.equal(helpers.normalizeStepGradient(null), null)
  assert.equal(helpers.normalizeStepGradient({ middleStops: '7' }), null)
  assert.deepEqual({ ...helpers.normalizeStepGradient({ middleStops: 2, angle: '90' }) }, { middleStops: 2, angle: 100, flow: 'slide' })
  assert.deepEqual(Array.from(helpers.GRADIENT_FLOW_OPTIONS, (option) => ({ ...option })), [
    { value: 'classic', label: '经典双色' }, { value: 'slide', label: '镜像流动' }, { value: 'sheen', label: '光波流动' },
  ])
  assert.equal(helpers.DEFAULT_GRADIENT_MIDDLE_STOPS, 7)
  assert.equal(helpers.MAX_GRADIENT_MIDDLE_STOPS, 12)
  const gradientBase = {
    steps: [{
      label: 'Max', color: '#4647dd', effect: 'dots', flow: true, flowColor: '#a473ff', particleSpeed: 1, intensity: 1,
      params: { glow: 1, trail: 1 }, gradient: { middleStops: 7, angle: 100, flow: 'slide' },
    }],
  }
  const gradientKept = helpers.applyEffectOverrides(gradientBase, { '0': { params: { trail: 0.4 } } })
  assert.equal(gradientKept.steps[0].gradient.middleStops, 7)
  // Session color overrides keep the auto-gradient settings; the rendered stops follow the new colors.
  const recolored = helpers.applyEffectOverrides(gradientBase, { '0': { color: '#ff0000', flowColor: '#00ff00' } })
  assert.equal(recolored.steps[0].color, '#ff0000')
  assert.equal(recolored.steps[0].flowColor, '#00ff00')
  assert.deepEqual({ ...recolored.steps[0].gradient }, { middleStops: 7, angle: 100, flow: 'slide' })
  const recoloredCss = helpers.buildFlowGradientImage(recolored.steps[0].gradient, recolored.steps[0].color, recolored.steps[0].flowColor)
  assert.ok(recoloredCss.startsWith('linear-gradient(100deg, #ff0000 0%, '))
  assert.ok(recoloredCss.includes('#00ff00 50%,'))
  assert.ok(recoloredCss.endsWith('#ff0000 100%)'))
  // Themed fixed templates: four-character names, one per effect (光点 is covered by 默认).
  for (const theme of Array.from(helpers.BUILTIN_EFFECT_TEMPLATES)) {
    const themeSteps = Array.from(helpers.builtinThemeSteps(theme, builtEfforts))
    assert.equal(themeSteps.length, 4)
    assert.deepEqual(themeSteps.map((s) => ({ label: s.label, mapsTo: s.mapsTo })), builtEfforts.map((e) => ({ label: e.name, mapsTo: e.id })))
    assert.equal(themeSteps[0].effect, 'none')
    assert.equal(themeSteps[0].fill, 'solid')
    assert.equal(themeSteps[0].flow, false)
    assert.equal(themeSteps[0].color, theme.main)
    assert.equal(themeSteps[0].gradient, null)
    for (const index of [1, 2, 3]) {
      const step = themeSteps[index]
      assert.equal(step.effect, theme.effect)
      assert.equal(step.fill, 'gradient')
      assert.equal(step.flow, true)
      assert.equal(step.color, theme.main)
      assert.equal(step.flowColor, theme.flow)
      assert.equal(step.gradient.flow, theme.flowMode)
      assert.equal(step.gradient.angle, 100)
      assert.deepEqual(Object.keys(step.params).sort(), Object.keys(theme.params).sort())
      for (const key of Object.keys(theme.params)) assert.equal(step.params[key], theme.params[key][index - 1])
    }
    assert.deepEqual(themeSteps.map((s) => (s.gradient ? s.gradient.middleStops : null)), [null, 3, 5, 7])
    assert.deepEqual(themeSteps.map((s) => s.particleSpeed), [1, 1, 1.2, 1.5])
    assert.deepEqual(themeSteps.map((s) => s.intensity), [1, 0.9, 1.2, 1.5])
  }
  const leavesTheme = Array.from(helpers.BUILTIN_EFFECT_TEMPLATES).find((theme) => theme.effect === 'leaves')
  const sixEfforts = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id.toUpperCase() }))
  const leavesSix = Array.from(helpers.builtinThemeSteps(leavesTheme, sixEfforts))
  assert.equal(leavesSix.length, 6)
  assert.deepEqual(leavesSix.map((s) => s.effect), ['none', 'leaves', 'leaves', 'leaves', 'leaves', 'leaves'])
  assert.deepEqual(leavesSix.map((s) => s.gradient ? s.gradient.middleStops : null), [null, 3, 4, 5, 6, 7])
  assert.deepEqual(leavesSix.map((s) => s.particleSpeed), [1, 1, 1.1, 1.2, 1.4, 1.5])
  assert.deepEqual(leavesSix.map((s) => s.intensity), [1, 0.9, 1.1, 1.2, 1.4, 1.5])
  assert.deepEqual(leavesSix.slice(1).map((s) => s.params.wind), [0.6, 0.7, 0.8, 0.9, 1])
  assert.deepEqual(leavesSix.slice(1).map((s) => s.params.size), [1, 1.1, 1.1, 1.2, 1.3])
  const twoEfforts = [{ id: 'off', name: 'Off' }, { id: 'max', name: 'Max' }]
  const leavesTwo = Array.from(helpers.builtinThemeSteps(leavesTheme, twoEfforts))
  assert.deepEqual(leavesTwo.map((s) => s.effect), ['none', 'leaves'])
  assert.equal(leavesTwo[1].gradient.middleStops, 7)
  assert.equal(leavesTwo[1].particleSpeed, 1.5)
  assert.equal(leavesTwo[1].intensity, 1.5)
  assert.deepEqual({ ...leavesTwo[1].params }, { wind: 1, size: 1.3, fall: 1.5 })
  const threeEfforts = [{ id: 'off', name: 'Off' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }]
  const leavesThree = Array.from(helpers.builtinThemeSteps(leavesTheme, threeEfforts))
  assert.deepEqual(leavesThree.map((s) => s.effect), ['none', 'leaves', 'leaves'])
  assert.deepEqual(leavesThree.map((s) => s.gradient ? s.gradient.middleStops : null), [null, 3, 7])
  assert.deepEqual(leavesThree.slice(1).map((s) => s.intensity), [0.9, 1.5])
  const merged = helpers.applyEffectOverrides({
    steps: [{ label: 'Max', color: '#101010', effect: 'dots', flow: true, flowColor: '#202020', particleSpeed: 1, intensity: 1, params: { glow: 1.7, trail: 0.5 } }],
  }, { '0': { effect: 'arc', color: '#ff0000', particleSpeed: 2, intensity: 1.5 }, '5': { effect: 'band' } })
  assert.equal(merged.steps[0].effect, 'arc')
  assert.equal(merged.steps[0].flow, true)
  assert.equal(merged.steps[0].color, '#ff0000')
  assert.equal(merged.steps[0].flowColor, '#202020')
  assert.equal(merged.steps[0].intensity, 1.5)
  assert.deepEqual({ ...merged.steps[0].params }, { branches: 1, rest: 1 })
  const paramsMerged = helpers.applyEffectOverrides({
    steps: [{ label: 'Max', color: '#101010', effect: 'dots', flow: true, flowColor: '#202020', particleSpeed: 1, intensity: 1, params: { glow: 1.7, trail: 0.5 } }],
  }, { '0': { params: { trail: 1.6 } } })
  assert.equal(paramsMerged.steps[0].effect, 'dots')
  assert.deepEqual({ ...paramsMerged.steps[0].params }, { glow: 1.7, trail: 1.6 })
  const leavesMerged = helpers.applyEffectOverrides(merged, { '0': { effect: 'leaves', params: { wind: -0.5, size: 1.4, block: 9 } } })
  assert.equal(leavesMerged.steps[0].effect, 'leaves')
  assert.deepEqual({ ...leavesMerged.steps[0].params }, { wind: -0.5, size: 1.4, fall: 1 })
  const offMerged = helpers.applyEffectOverrides(merged, { '0': { effect: 'none' } })
  assert.equal(offMerged.steps[0].effect, 'none')
  assert.equal(offMerged.steps[0].flow, false)
  const markup = '**GPT-114** [c=#ff7ad9][l=135]Astra[/l][/c] __Pro__ [g]乱码[/g] ~~旧版~~'
  const runs = helpers.parseRich(markup)
  assert.equal(runs.find((run) => run.text.includes('GPT')).bold, true)
  assert.equal(runs.find((run) => run.text.includes('Astra')).color, '#ff7ad9')
  assert.equal(runs.find((run) => run.text.includes('Astra')).brightness, 135)
  assert.equal(runs.find((run) => run.text.includes('Pro')).underline, true)
  assert.equal(runs.find((run) => run.text.includes('乱码')).glitch, true)
  assert.equal(runs.find((run) => run.text.includes('旧版')).strike, true)
  assert.equal(helpers.plainOf(markup), 'GPT-114 Astra Pro 乱码 旧版')
  assert.equal(helpers.serializeRich(runs), markup)
  const strikeStyle = helpers.runStyle(helpers.parseRich('~~旧版~~')[0])
  assert.match(strikeStyle.textDecoration, /line-through/)
  const combinedStyle = helpers.runStyle(helpers.parseRich('__~~双重~~__')[0])
  assert.ok(combinedStyle.textDecoration.includes('line-through') && combinedStyle.textDecoration.includes('underline'))
  const nestedStrike = helpers.parseRich('~~**粗**删~~')
  assert.ok(nestedStrike.every((run) => run.strike === true))
  assert.equal(nestedStrike.find((run) => run.text === '粗').bold, true)
  // Worst-case legitimate editor output: 80 visible chars, every run fully styled, still fits the host cap.
  const worstRuns = Array.from({ length: 80 }, (_, index) => ({
    text: 'x', bold: index % 2 === 0, underline: index % 3 === 0, strike: index % 5 === 0,
    color: index % 2 ? '#ff7ad9' : '#6677ff', brightness: index % 2 ? 135 : 100, glitch: index % 7 === 0,
  }))
  const worstSerialized = helpers.serializeRich(worstRuns)
  assert.ok(worstSerialized.length > 1280)
  assert.ok(worstSerialized.length <= 4096)
  assert.equal(helpers.plainOf(worstSerialized).length, 80)
  assert.equal(helpers.parseRich('[l=999]x[/l]')[0].brightness, 150)
  assert.equal(helpers.adjustColor('#808080', 50, true), '#404040')
  assert.equal(helpers.adjustColor('#808080', 100, true), '#808080')
  assert.ok(helpers.adjustColor('#808080', 150, true) > '#808080')
  assert.equal(helpers.glowShadow(120, '#ff7ad9', true), '')
  assert.ok(helpers.glowShadow(121, '#ff7ad9', true).length > 0)
  assert.ok(helpers.glowShadow(150, '#ff7ad9', true).split('rgba(').length >= 4)

  // Meteor entry points spread evenly across the track; consecutive waves shift half a slot.
  const meteorWave0 = helpers.meteorEntryLayout(5, 0)
  assert.deepEqual(Array.from(meteorWave0, (slot) => Number(slot.x.toFixed(4))), [0.1, 0.3, 0.5, 0.7, 0.9])
  assert.deepEqual(Array.from(meteorWave0, (slot) => slot.y), [0.14, 0.44, 0.14, 0.44, 0.14])
  assert.deepEqual(Array.from(helpers.meteorEntryLayout(3, 0, true), (slot) => slot.y), [0.58, 0.86, 0.58])
  const meteorWave1 = helpers.meteorEntryLayout(5, 1)
  assert.deepEqual(Array.from(meteorWave1, (slot) => Number(slot.x.toFixed(4))), [0.2, 0.4, 0.6, 0.8, 0])
  const meteorWave2 = helpers.meteorEntryLayout(5, 2)
  assert.deepEqual(Array.from(meteorWave2, (slot) => slot.x), Array.from(meteorWave0, (slot) => slot.x))
  for (const count of [1, 2, 3, 4, 5, 6]) {
    const slots = helpers.meteorEntryLayout(count, 0)
    assert.equal(slots.length, count)
    for (let i = 1; i < slots.length; i += 1) assert.ok(Math.abs((slots[i].x - slots[i - 1].x) - 1 / count) < 1e-9)
  }
  assert.match(SOURCE, /meteorEntryLayout\(spawnCount, meteorWave, params\.slant < 0\)/)
  assert.match(SOURCE, /randRange\(0\.72, 1\.02\)/)
  assert.match(SOURCE, /const vy = vx \* slant \* 0\.5/)
  assert.match(SOURCE, /const bottomOut = y > height \+ 1/)
  assert.match(SOURCE, /life \* 0\.55/)
  // Spawn frame must stay visible (non-zero fade-in), and vertical out-of-frame fade limits hold.
  assert.ok(helpers.meteorOpacity(0, 0.8, 8, 24) > 0.05)
  assert.equal(helpers.meteorOpacity(0.08, 0.8, 8, 24), 1)
  assert.equal(helpers.meteorOpacity(0.3, 0.8, 8, 24), 1)
  assert.equal(helpers.meteorOpacity(0.8, 0.8, 8, 24), 0)
  assert.equal(helpers.meteorOpacity(0.3, 0.8, 36, 24), 0)
  assert.equal(helpers.meteorOpacity(0.3, 0.8, -12, 24), 0)
  assert.ok(helpers.meteorOpacity(0.3, 0.8, 30, 24) > 0.5 && helpers.meteorOpacity(0.3, 0.8, 30, 24) < 0.6)

  // createApp guards: no saves before load, session rollback uses the confirmed baseline, config conflicts refresh & explain.
  {
    const baseConfig = { version: 1, revision: 3, immersive: false, templates: [], defaults: {} }
    const baseSession = { version: 1, overrides: {} }
    let rpcHandler = async () => ({ config: baseConfig, session: baseSession })
    const fakeVivace = {
      selection: { current: () => 's1', subscribe: () => () => {} },
      rpc: { call: (method, payload) => rpcHandler(method, payload) },
      model: { readCatalog: async () => ({ value: { groups: [] } }), catalogState: null },
    }
    const app = helpers.createApp(fakeVivace)
    await assert.rejects(() => app.saveGlobal({ ...baseConfig }), /配置尚未加载完成/)
    await assert.rejects(() => app.updateOverride('p/m', { displayName: 'A' }), /会话状态尚未加载完成/)
    app.start()
    await wait(10)
    assert.equal(app.getSnapshot().configLoaded, true)
    assert.equal(app.getSnapshot().sessionLoaded, true)
    // A failed deferred session save rejects both waiters and rolls back to the confirmed baseline (not either optimistic state).
    const originalSession = app.getSnapshot().session
    rpcHandler = async (method) => {
      if (method === 'vivace-mascherata.v2.setSession') throw new Error('disk full')
      return { config: baseConfig, session: baseSession }
    }
    const p1 = app.updateOverride('p/m', { displayName: 'A' }, { defer: 5 })
    const p2 = app.updateOverride('p/m', { displayName: 'B' }, { defer: 5 })
    assert.equal(app.getSnapshot().session.overrides['p/m'].displayName, 'B')
    await assert.rejects(p1, /disk full/)
    await assert.rejects(p2, /disk full/)
    assert.deepEqual(app.getSnapshot().session, originalSession)
    // Config conflicts surface a friendly error and reload state so the next attempt uses the new revision.
    let stateReloads = 0
    rpcHandler = async (method, payload) => {
      if (method === 'vivace-mascherata.v2.setGlobal') {
        assert.equal(payload.config.revision, 3)
        throw new Error('CONFIG_CONFLICT')
      }
      if (method === 'vivace-mascherata.v2.state') {
        stateReloads += 1
        return { config: { ...baseConfig, revision: 4 }, session: baseSession }
      }
      return { config: baseConfig, session: baseSession }
    }
    await assert.rejects(() => app.saveGlobal({ ...baseConfig, immersive: true }), /已刷新为最新配置/)
    assert.equal(stateReloads, 1)
    assert.equal(app.getSnapshot().config.revision, 4)
    app.dispose()
  }

  for (const dispose of effects.splice(0).reverse()) dispose()
  assert.equal(entries.length, 0)
  assert.equal(styles[0].removed, true)
})
