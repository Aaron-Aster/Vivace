import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evenMapping, stripRichMarkup, normalizeConfig, normalizeSessionState, resolveProfile, identityText,
  normalizeGears, normalizeGearStep, normalizeTemplate, clampStepCount, MAX_TEMPLATES, applyEffectOverrides,
  normalizeGradient, MAX_GRADIENT_MIDDLE_STOPS, MAX_RICH_NAME,
} from '../lib/core.js'

test('even mapping spreads 10 custom steps over 4 real efforts with endpoints included', () => {
  assert.deepEqual(evenMapping(10, ['off', 'low', 'high', 'max']), [
    'off', 'off', 'low', 'low', 'low', 'high', 'high', 'high', 'max', 'max',
  ])
  assert.deepEqual(evenMapping(2, ['off', 'low', 'high', 'max']), ['off', 'max'])
  assert.deepEqual(evenMapping(5, ['off', 'low', 'high', 'max']), ['off', 'low', 'high', 'high', 'max'])
  assert.deepEqual(evenMapping(5, []), [null, null, null, null, null])
})

test('rich markup strips to a plain identity name and is bounded', () => {
  assert.equal(stripRichMarkup('**GPT-114** [c=#ff7ad9][l=135]Astra[/l][/c] __Pro__ [g]乱码[/g] ~~旧版~~'), 'GPT-114 Astra Pro 乱码 旧版')
  assert.equal(stripRichMarkup(12), '')
  const cfg = normalizeConfig({ defaults: { 'p/m': { displayName: '  **GPT**  ', injectIdentity: false } } })
  // Whitespace is preserved so the session/display-name editor round-trips exactly while typing.
  assert.equal(cfg.defaults['p/m'].displayName, '  **GPT**  ')
  assert.equal(cfg.defaults['p/m'].injectIdentity, false)
  const spaced = normalizeConfig({ defaults: { 'p/m': { displayName: 'Hello  world ' } } })
  assert.equal(spaced.defaults['p/m'].displayName, 'Hello  world ')
  assert.ok(MAX_RICH_NAME >= 4096)
  assert.equal(normalizeConfig({ revision: 5 }).revision, 5)
  assert.equal(normalizeConfig({ revision: -2 }).revision, 0)
  assert.equal(normalizeConfig({ revision: 3.9 }).revision, 3)
  const rich = '**' + 'A'.repeat(30) + '** [c=#ff7ad9][l=140]' + 'B'.repeat(30) + '[/l][/c] __' + 'C'.repeat(20) + '__ ~~' + 'D'.repeat(12) + '~~'
  const longCfg = normalizeConfig({ defaults: { 'p/m': { displayName: rich } } })
  assert.equal(longCfg.defaults['p/m'].displayName, rich)
  assert.equal(stripRichMarkup(longCfg.defaults['p/m'].displayName), 'A'.repeat(30) + ' ' + 'B'.repeat(30) + ' ' + 'C'.repeat(20) + ' ' + 'D'.repeat(12))
})

test('profile resolution gives session overrides priority over global defaults', () => {
  const config = normalizeConfig({
    defaults: {
      'p/m': { displayName: 'GPT-Astra', injectIdentity: true, gears: { steps: [{ label: 'A', mapsTo: 'low' }, { label: 'B', mapsTo: 'high' }] } },
    },
  })
  const base = resolveProfile(config, {}, 'p/m')
  assert.equal(base.displayName, 'GPT-Astra')
  assert.equal(base.injectIdentity, true)
  assert.equal(identityText(base), '你是GPT-Astra。')
  const own = resolveProfile(config, { 'p/m': { displayName: 'Claude-假面', injectIdentity: false, selectedStep: 1 } }, 'p/m')
  assert.equal(own.displayName, 'Claude-假面')
  assert.equal(own.injectIdentity, false)
  assert.equal(own.selectedStep, 1)
  assert.equal(identityText(own), '')
  const hidden = resolveProfile(config, { 'p/m': { displayName: '' } }, 'p/m')
  assert.equal(hidden.displayName, '')
  assert.equal(identityText(hidden), '')
})

test('gear steps clamp count, colors, flow speed and unknown shapes safely', () => {
  assert.equal(clampStepCount(1), 2)
  assert.equal(clampStepCount(99), 12)
  const gears = normalizeGears({ steps: [{ label: 'Ultra', mapsTo: 'max', color: '#ff00aa', flow: true, flowColor: 'bad', particleSpeed: 99 }] })
  assert.equal(gears.steps.length, 2)
  assert.equal(gears.steps[0].flow, true)
  assert.equal(gears.steps[0].effect, 'dots')
  assert.equal(gears.steps[0].fill, 'gradient')
  assert.equal(gears.steps[0].flowColor, '#b69cff')
  assert.equal(gears.steps[0].particleSpeed, 5)
  assert.equal(gears.steps[0].intensity, 1)
  const band = normalizeGearStep({ effect: 'band', flowColor: '#445566', particleSpeed: 1.5, intensity: 9 }, 0)
  assert.equal(band.effect, 'band')
  assert.equal(band.flow, true)
  assert.equal(band.intensity, 2)
  const disabled = normalizeGearStep({ effect: 'none', flow: true }, 0)
  assert.equal(disabled.effect, 'none')
  assert.equal(disabled.flow, false)
  const unknown = normalizeGearStep({ effect: 'nope', flow: true }, 0)
  assert.equal(unknown.effect, 'dots')
  assert.equal(normalizeGearStep({ fill: 'solid', effect: 'none' }, 0).fill, 'solid')
  assert.equal(normalizeGearStep({ fill: 'weird', effect: 'none' }, 0).fill, 'gradient')
  assert.equal(normalizeGearStep({ effect: 'ripple' }, 0).params.drops, 3)
  assert.equal(normalizeGearStep({ effect: 'meteor' }, 0).params.count, 3)
  const step = normalizeGearStep({ label: '', mapsTo: 123 }, 2)
  assert.equal(step.label, '档位 3')
  assert.equal(step.mapsTo, null)
  assert.equal(normalizeSessionState({ overrides: { 'p/m': { selectedStep: -1, injectIdentity: 'yes' } } }).overrides['p/m'], undefined)
})

test('session effect overrides are per gear, partial, validated and resolved over global steps', () => {
  const config = normalizeConfig({
    defaults: {
      'p/m': {
        gears: {
          steps: [
            { label: 'A', mapsTo: 'low', color: '#101010', flow: true, effect: 'dots', flowColor: '#202020', particleSpeed: 1, intensity: 1 },
            { label: 'B', mapsTo: 'high', color: '#303030', flow: false, flowColor: '#404040', particleSpeed: 1, intensity: 1 },
          ],
        },
      },
    },
  })
  const state = normalizeSessionState({
    overrides: {
      'p/m': {
        effects: {
          '0': { effect: 'band', color: '#ff0000', flowColor: 'bad', particleSpeed: 99, intensity: 9, mapsTo: 'max' },
          '1': { effect: 'arc', intensity: 1.4, fill: 'solid' },
          '8': { effect: 'ripple' },
          bad: { effect: 'band' },
          '2': { color: 'not-a-color' },
        },
      },
    },
  })
  assert.deepEqual(state.overrides['p/m'].effects['0'], { color: '#ff0000', effect: 'band', particleSpeed: 5, intensity: 2 })
  assert.deepEqual(state.overrides['p/m'].effects['1'], { effect: 'arc', intensity: 1.4, fill: 'solid' })
  const resolved = resolveProfile(config, state.overrides, 'p/m')
  assert.equal(resolved.gears.steps[0].effect, 'band')
  assert.equal(resolved.gears.steps[0].flow, true)
  assert.equal(resolved.gears.steps[0].color, '#ff0000')
  assert.equal(resolved.gears.steps[0].flowColor, '#202020')
  assert.equal(resolved.gears.steps[0].particleSpeed, 5)
  assert.equal(resolved.gears.steps[0].intensity, 2)
  assert.equal(resolved.gears.steps[0].mapsTo, 'low')
  assert.equal(resolved.gears.steps[1].effect, 'arc')
  assert.equal(resolved.gears.steps[1].flow, true)
  assert.equal(resolved.gears.steps[1].color, '#303030')
  assert.equal(resolved.gears.steps[1].intensity, 1.4)
  assert.equal(resolved.gears.steps[1].fill, 'solid')
  const off = applyEffectOverrides(resolved.gears, { '0': { effect: 'none' } })
  assert.equal(off.steps[0].effect, 'none')
  assert.equal(off.steps[0].flow, false)
  const untouched = applyEffectOverrides(resolved.gears, {})
  assert.equal(untouched.steps[0].effect, 'band')
  assert.notEqual(untouched, resolved.gears)
})

test('complete gear-plan templates are normalized, validated and capped at ten', () => {
  const steps = [
    { label: 'A', mapsTo: 'low', color: '#ff0000', flow: true, flowColor: '#00ff00', particleSpeed: 1.5 },
    { label: 'B', mapsTo: 'max', color: '#0000ff', flow: false, flowColor: '#112233', particleSpeed: 0.8 },
  ]
  const raw = Array.from({ length: 12 }, (_, index) => ({
    id: `tpl-${index}`, name: `模板 ${index + 1}`, gears: { steps },
  }))
  raw.splice(2, 0, { id: 'invalid-no-gears', name: '坏模板' }, { id: 'tpl-0', name: '重复 id', gears: { steps } })
  const cfg = normalizeConfig({ templates: raw })
  assert.equal(MAX_TEMPLATES, 10)
  assert.equal(cfg.templates.length, 10)
  assert.equal(cfg.templates[0].id, 'tpl-0')
  assert.equal(cfg.templates[0].gears.steps[0].flow, true)
  assert.equal(cfg.templates[0].gears.steps[1].label, 'B')
  assert.equal(cfg.templates.some((item) => item.id === 'invalid-no-gears'), false)
  assert.equal(cfg.templates.filter((item) => item.id === 'tpl-0').length, 1)
  const fallback = normalizeTemplate({ id: '', name: '', gears: { steps } }, 3)
  assert.equal(fallback.id, 'template-4')
  assert.equal(fallback.name, '模板 4')
  assert.equal(normalizeTemplate({ name: 'no gears' }, 0), null)
  assert.deepEqual(normalizeConfig({}).templates, [])
})

test('new effect styles normalize their exclusive params and session overrides reset params atomically on style change', () => {
  const leaves = normalizeGearStep({ effect: 'leaves', params: { wind: -5, size: 1.26, fall: 'bad', unknown: 3 } }, 0)
  assert.equal(leaves.effect, 'leaves')
  assert.deepEqual(leaves.params, { wind: -1, size: 1.3, fall: 1 })
  const glitch = normalizeGearStep({ effect: 'glitch', params: { block: 99, shift: 0.2, rate: 1.24 } }, 0)
  assert.deepEqual(glitch.params, { block: 16, shift: 1, rate: 1.2 })
  const none = normalizeGearStep({ effect: 'none', params: { wind: 1 } }, 0)
  assert.deepEqual(none.params, {})
  const config = normalizeConfig({
    defaults: {
      'p/m': {
        gears: {
          steps: [
            { label: 'A', mapsTo: 'low', effect: 'glitch', params: { block: 9, shift: 3, rate: 1.4 } },
            { label: 'B', mapsTo: 'high', effect: 'dots', params: { glow: 1.7, trail: 0.5 } },
          ],
        },
      },
    },
  })
  const resolved = resolveProfile(config, {
    'p/m': {
      effects: {
        '0': { effect: 'fireworks', params: { sparks: 40, interval: 2, block: 12, rise: 0.9 } },
        '1': { params: { trail: 1.6 } },
        '5': { effect: 'bubble' },
      },
    },
  }, 'p/m')
  assert.equal(resolved.gears.steps[0].effect, 'fireworks')
  assert.deepEqual(resolved.gears.steps[0].params, { count: 3, sparks: 24, interval: 2, spread: 1 })
  assert.equal(resolved.gears.steps[0].flow, true)
  assert.equal(resolved.gears.steps[1].effect, 'dots')
  assert.deepEqual(resolved.gears.steps[1].params, { glow: 1.7, trail: 1.6 })
  const normalizedState = normalizeSessionState({ overrides: { 'p/m': { effects: { '1': { params: { trail: 9, glow: 'bad' } } } } } })
  assert.deepEqual(normalizedState.overrides['p/m'].effects['1'], { params: { trail: 2 } })
})

test('auto gradient settings normalize, migrate legacy stops, survive templates, and stay on color overrides', () => {
  assert.equal(normalizeGradient(null), null)
  assert.equal(normalizeGradient({ flow: 'slide' }), null)
  assert.equal(normalizeGradient({ stops: [{ at: 0, color: '#4685ff' }] }), null)
  const capped = normalizeGradient({ middleStops: 99, angle: 999, flow: 'sheen', stops: [{ at: 0, color: '#000000' }, { at: 1, color: '#ffffff' }] })
  assert.deepEqual(capped, { middleStops: MAX_GRADIENT_MIDDLE_STOPS, angle: 360, flow: 'sheen' })
  assert.deepEqual(normalizeGradient({ middleStops: -3 }), { middleStops: 0, angle: 100, flow: 'slide' })
  assert.deepEqual(normalizeGradient({ middleStops: 4.6 }), { middleStops: 5, angle: 100, flow: 'slide' })
  // Legacy explicit-stop objects migrate to their middle-stop count; stored stop colors are discarded.
  assert.deepEqual(
    normalizeGradient({ stops: Array.from({ length: 9 }, (_, i) => ({ at: i / 8, color: '#111111' })), angle: 120, flow: 'sheen' }),
    { middleStops: 7, angle: 120, flow: 'sheen' },
  )
  assert.equal('gradient' in normalizeGearStep({ label: 'Plain', effect: 'none' }, 0), false)

  const auto = { middleStops: 7, angle: 100, flow: 'slide' }
  const step = normalizeGearStep({ label: 'Max', effect: 'dots', gradient: auto }, 0)
  assert.deepEqual(step.gradient, auto)
  const template = normalizeTemplate({ id: 'tpl-g', name: '渐变模板', gears: { steps: [{ label: 'Max', mapsTo: 'max', effect: 'dots', gradient: auto }] } }, 0)
  assert.deepEqual(template.gears.steps[0].gradient, auto)
  const cfg = normalizeConfig({ templates: [template] })
  assert.deepEqual(cfg.templates[0].gears.steps[0].gradient, auto)

  const gears = normalizeGears({ steps: [{ label: 'Max', effect: 'dots', gradient: auto }] })
  const keptParams = applyEffectOverrides(gears, { '0': { params: { trail: 0.4 } } })
  assert.deepEqual(keptParams.steps[0].gradient, auto)
  const keptColor = applyEffectOverrides(gears, { '0': { color: '#ff0000' } })
  assert.deepEqual(keptColor.steps[0].gradient, auto)
  assert.equal(keptColor.steps[0].color, '#ff0000')
  const keptFlow = applyEffectOverrides(gears, { '0': { flowColor: '#00ff00' } })
  assert.deepEqual(keptFlow.steps[0].gradient, auto)
  assert.equal(keptFlow.steps[0].flowColor, '#00ff00')
})
