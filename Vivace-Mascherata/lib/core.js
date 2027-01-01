/**
 * Vivace Mascherata — pure configuration helpers shared by the host and tests.
 * No DSH imports and no filesystem access live here.
 */

export const PLUGIN_ID = 'vivace-mascherata'
export const MIN_STEPS = 2
export const MAX_STEPS = 12
export const MAX_TEMPLATES = 10
export const MAX_TEMPLATE_NAME = 24
export const MAX_DISPLAY_NAME = 80
export const MAX_RICH_NAME = 4096
export const MAX_STEP_LABEL = 24
export const DEFAULT_COLOR = '#8b7cff'
export const DEFAULT_FLOW_COLOR = '#b69cff'
export const EFFECT_NONE = 'none'
export const EFFECT_DOTS = 'dots'
export const EFFECT_BAND = 'band'
export const EFFECT_BARS = 'bars'
export const EFFECT_RIPPLE = 'ripple'
export const EFFECT_ARC = 'arc'
export const EFFECT_LEAVES = 'leaves'
export const EFFECT_FIREWORKS = 'fireworks'
export const EFFECT_GLITCH = 'glitch'
export const EFFECT_METEOR = 'meteor'
export const EFFECT_BUBBLE = 'bubble'
export const EFFECT_STRINGS = 'strings'
export const EFFECT_IDS = [
  EFFECT_NONE, EFFECT_DOTS, EFFECT_BAND, EFFECT_BARS, EFFECT_RIPPLE, EFFECT_ARC,
  EFFECT_LEAVES, EFFECT_FIREWORKS, EFFECT_GLITCH, EFFECT_METEOR, EFFECT_BUBBLE, EFFECT_STRINGS,
]
export const DEFAULT_EFFECT = EFFECT_NONE
export const MIN_INTENSITY = 0.2
export const MAX_INTENSITY = 2
/** Exclusive numeric parameters per effect. Every key is optional in stored data. */
export const EFFECT_PARAM_DEFS = {
  [EFFECT_NONE]: [],
  [EFFECT_DOTS]: [
    { key: 'glow', label: '光晕大小', min: 0.5, max: 2, step: 0.1, default: 1 },
    { key: 'trail', label: '拖尾长度', min: 0, max: 2, step: 0.1, default: 1 },
  ],
  [EFFECT_BAND]: [
    { key: 'layers', label: '光带层数', min: 1, max: 4, step: 1, default: 2 },
    { key: 'wave', label: '波动幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
  ],
  [EFFECT_BARS]: [
    { key: 'gap', label: '柱子间距', min: 5, max: 12, step: 1, default: 7 },
    { key: 'wave', label: '起伏幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
  ],
  [EFFECT_RIPPLE]: [
    { key: 'drops', label: '波滴数量', min: 1, max: 4, step: 1, default: 3 },
    { key: 'spread', label: '扩散范围', min: 0.6, max: 1.8, step: 0.1, default: 1 },
  ],
  [EFFECT_ARC]: [
    { key: 'branches', label: '分叉数量', min: 0, max: 3, step: 1, default: 1 },
    { key: 'rest', label: '电弧间隔', min: 0.5, max: 2, step: 0.1, default: 1 },
  ],
  [EFFECT_LEAVES]: [
    { key: 'wind', label: '风向（左负右正）', min: -1, max: 1, step: 0.1, default: 1 },
    { key: 'size', label: '叶片大小', min: 0.6, max: 1.8, step: 0.1, default: 1 },
    { key: 'fall', label: '飘落幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
  ],
  [EFFECT_FIREWORKS]: [
    { key: 'count', label: '生成数量', min: 1, max: 5, step: 1, default: 3 },
    { key: 'sparks', label: '火星数量', min: 6, max: 24, step: 1, default: 14 },
    { key: 'interval', label: '爆发间隔', min: 0.6, max: 2.5, step: 0.1, default: 1.5 },
    { key: 'spread', label: '扩散幅度', min: 0.6, max: 1.6, step: 0.1, default: 1 },
  ],
  [EFFECT_GLITCH]: [
    { key: 'block', label: '块大小', min: 4, max: 16, step: 1, default: 8 },
    { key: 'shift', label: '错位强度', min: 1, max: 14, step: 1, default: 5 },
    { key: 'rate', label: '闪烁频率', min: 0.5, max: 3, step: 0.1, default: 1.2 },
  ],
  [EFFECT_METEOR]: [
    { key: 'count', label: '生成数量', min: 1, max: 6, step: 1, default: 3 },
    { key: 'tail', label: '拖尾长度', min: 8, max: 48, step: 1, default: 26 },
    { key: 'interval', label: '出现间隔', min: 0.6, max: 2.5, step: 0.1, default: 1.4 },
    { key: 'slant', label: '倾斜', min: -0.6, max: 0.6, step: 0.05, default: 0.2 },
  ],
  [EFFECT_BUBBLE]: [
    { key: 'size', label: '气泡大小', min: 0.6, max: 1.8, step: 0.1, default: 1 },
    { key: 'wobble', label: '摆动幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
  ],
  [EFFECT_STRINGS]: [
    { key: 'lines', label: '弦线数量', min: 1, max: 4, step: 1, default: 3 },
    { key: 'wave', label: '拨动幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
    { key: 'pluck', label: '拨动间隔', min: 0.6, max: 2.2, step: 0.1, default: 1.2 },
  ],
}
export const EFFECT_PARAM_DEFS_BY_KEY = Object.values(EFFECT_PARAM_DEFS).flat().reduce((map, def) => {
  if (!map[def.key]) map[def.key] = []
  map[def.key].push(def)
  return map
}, {})

const CONTROL_RE = /[\u0000-\u001f\u007f]/g
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value)

function cleanText(value, max) {
  if (typeof value !== 'string') return ''
  return value.replace(CONTROL_RE, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

// Rich names carry markup on top of the visible 80-character limit, so the
// stored string needs headroom beyond MAX_DISPLAY_NAME. The client enforces
// the visible limit; this bound only protects config files from runaway input.
function cleanRichName(value) {
  if (typeof value !== 'string') return ''
  // Keep intentional spaces while the user is typing (leading/trailing/double spaces);
  // only control characters are replaced. Prompt identity still trims via stripRichMarkup.
  return value.replace(CONTROL_RE, ' ').slice(0, MAX_RICH_NAME)
}

function cleanColor(value, fallback) {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim()) ? value.trim() : fallback
}

function snapParam(def, value) {
  const clamped = Math.max(def.min, Math.min(def.max, value))
  const stepped = def.step > 0 ? Math.round(clamped / def.step) * def.step : clamped
  return Number(Math.max(def.min, Math.min(def.max, stepped)).toFixed(3))
}

export function defaultEffectParams(effect) {
  const defs = EFFECT_PARAM_DEFS[effect] || []
  const result = {}
  for (const def of defs) result[def.key] = def.default
  return result
}

export function normalizeEffectParams(effect, raw) {
  const defs = EFFECT_PARAM_DEFS[effect] || []
  const input = isRecord(raw) ? raw : {}
  const result = {}
  for (const def of defs) {
    result[def.key] = isFiniteNumber(input[def.key]) ? snapParam(def, input[def.key]) : def.default
  }
  return result
}

function sanitizeAnyEffectParams(raw) {
  if (!isRecord(raw)) return null
  const result = {}
  for (const [key, value] of Object.entries(raw)) {
    const defs = EFFECT_PARAM_DEFS_BY_KEY[key]
    if (!defs || !isFiniteNumber(value)) continue
    const min = Math.min(...defs.map((def) => def.min))
    const max = Math.max(...defs.map((def) => def.max))
    result[key] = Number(Math.max(min, Math.min(max, value)).toFixed(3))
  }
  return Object.keys(result).length > 0 ? result : null
}

export function modelKeyOf(provider, model) {
  if (typeof provider !== 'string' || !provider || typeof model !== 'string' || !model) return ''
  const key = `${provider}/${model}`
  return key.length <= 240 ? key : ''
}

/** Plain text a model may see; formatting markers never reach the prompt. */
export function stripRichMarkup(value) {
  if (typeof value !== 'string') return ''
  return value
    .replace(/\[c=#[0-9a-fA-F]{3,8}\]/g, '')
    .replace(/\[\/c\]/g, '')
    .replace(/\[l=\d{1,3}\]/g, '')
    .replace(/\[\/l\]/g, '')
    .replace(/\[g\]/g, '')
    .replace(/\[\/g\]/g, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/~~/g, '')
    .replace(CONTROL_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function clampStepCount(value) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return 5
  return Math.max(MIN_STEPS, Math.min(MAX_STEPS, n))
}

/** Evenly spread N custom steps over M real effort ids, endpoints included. */
export function evenMapping(stepCount, effortIds) {
  const n = clampStepCount(stepCount)
  const ids = Array.isArray(effortIds) ? effortIds.filter((id) => typeof id === 'string' && id) : []
  if (ids.length === 0) return Array.from({ length: n }, () => null)
  return Array.from({ length: n }, (_, index) => {
    const target = n === 1 ? 0 : Math.round(index * (ids.length - 1) / (n - 1))
    return ids[Math.max(0, Math.min(ids.length - 1, target))]
  })
}

export const MAX_GRADIENT_MIDDLE_STOPS = 12
export const GRADIENT_FLOW_MODES = ['slide', 'sheen']

/**
 * Optional auto-gradient settings attached to a gear step. Intermediate color stops are
 * derived from the step's own color / flowColor at render time; only the count and flow
 * mode are persisted. Legacy explicit-stop objects are migrated by their stop count.
 */
export function normalizeGradient(raw) {
  if (!isRecord(raw)) return null
  let middleStops = null
  if (isFiniteNumber(raw.middleStops)) middleStops = Math.round(raw.middleStops)
  else if (Array.isArray(raw.stops) && raw.stops.length >= 2) middleStops = raw.stops.length - 2
  if (middleStops === null || !Number.isFinite(middleStops)) return null
  middleStops = Math.max(0, Math.min(MAX_GRADIENT_MIDDLE_STOPS, middleStops))
  const angle = isFiniteNumber(raw.angle) ? Math.max(0, Math.min(360, raw.angle)) : 100
  const flow = raw.flow === 'sheen' ? 'sheen' : 'slide'
  return { middleStops, angle, flow }
}

export function normalizeGearStep(raw, index) {
  const input = isRecord(raw) ? raw : {}
  const label = cleanText(input.label, MAX_STEP_LABEL) || `档位 ${index + 1}`
  const color = cleanColor(input.color, DEFAULT_COLOR)
  const flowColor = cleanColor(input.flowColor, DEFAULT_FLOW_COLOR)
  const mapsTo = typeof input.mapsTo === 'string' && input.mapsTo.trim().length <= 80 ? input.mapsTo.trim() : null
  const fill = input.fill === 'solid' ? 'solid' : 'gradient'
  const effect = typeof input.effect === 'string' && EFFECT_IDS.includes(input.effect)
    ? input.effect
    : (input.flow === true ? EFFECT_DOTS : EFFECT_NONE)
  const flow = effect !== EFFECT_NONE
  const params = normalizeEffectParams(effect, input.params)
  const gradient = normalizeGradient(input.gradient)
  return {
    label,
    mapsTo: mapsTo || null,
    color,
    fill,
    flow,
    effect,
    params,
    flowColor,
    particleSpeed: isFiniteNumber(input.particleSpeed) ? Math.max(0, Math.min(5, input.particleSpeed)) : 1,
    intensity: isFiniteNumber(input.intensity) ? Math.max(MIN_INTENSITY, Math.min(MAX_INTENSITY, input.intensity)) : 1,
    ...(gradient ? { gradient } : {}),
  }
}

export function normalizeGears(raw) {
  if (!isRecord(raw) || !Array.isArray(raw.steps) || raw.steps.length === 0) return null
  const steps = raw.steps.slice(0, MAX_STEPS).map((step, index) => normalizeGearStep(step, index))
  while (steps.length < MIN_STEPS) {
    const index = steps.length
    steps.push(normalizeGearStep({ label: `档位 ${index + 1}`, mapsTo: null }, index))
  }
  return { steps }
}

export function normalizeProfile(raw) {
  const input = isRecord(raw) ? raw : {}
  return {
    displayName: cleanRichName(input.displayName),
    injectIdentity: input.injectIdentity !== false,
    gears: normalizeGears(input.gears),
  }
}

export function normalizeTemplate(raw, index = 0) {
  if (!isRecord(raw)) return null
  const gears = normalizeGears(raw.gears)
  if (!gears) return null
  const id = cleanText(typeof raw.id === 'string' ? raw.id : '', 80) || `template-${index + 1}`
  const name = cleanText(typeof raw.name === 'string' ? raw.name : '', MAX_TEMPLATE_NAME) || `模板 ${index + 1}`
  return { id, name, gears }
}

export function normalizeConfig(raw) {
  const input = isRecord(raw) ? raw : {}
  const revision = isFiniteNumber(input.revision) && input.revision >= 0 ? Math.floor(input.revision) : 0
  const defaults = {}
  if (isRecord(input.defaults)) {
    for (const [key, profile] of Object.entries(input.defaults)) {
      if (typeof key !== 'string' || !key || key.length > 240) continue
      defaults[key] = normalizeProfile(profile)
    }
  }
  const templates = []
  const templateIds = new Set()
  if (Array.isArray(input.templates)) {
    for (const item of input.templates) {
      if (templates.length >= MAX_TEMPLATES) break
      const template = normalizeTemplate(item, templates.length)
      if (!template || templateIds.has(template.id)) continue
      templateIds.add(template.id)
      templates.push(template)
    }
  }
  return { version: 1, revision, immersive: input.immersive === true, templates, defaults }
}

function normalizeOverride(raw) {
  if (!isRecord(raw)) return {}
  const result = {}
  if (typeof raw.displayName === 'string') result.displayName = cleanRichName(raw.displayName)
  if (typeof raw.injectIdentity === 'boolean') result.injectIdentity = raw.injectIdentity
  if (raw.fill === 'gradient' || raw.fill === 'solid') result.fill = raw.fill
  if (typeof raw.selectedStep === 'number' && Number.isInteger(raw.selectedStep) && raw.selectedStep >= 0 && raw.selectedStep < MAX_STEPS) {
    result.selectedStep = raw.selectedStep
  }
  if (isRecord(raw.effects)) {
    const effects = {}
    for (const [indexKey, rawEffect] of Object.entries(raw.effects)) {
      if (!/^\d+$/.test(indexKey)) continue
      const index = Number(indexKey)
      if (index < 0 || index >= MAX_STEPS || !isRecord(rawEffect)) continue
      const effect = {}
      if (typeof rawEffect.color === 'string' && HEX_COLOR_RE.test(rawEffect.color.trim())) effect.color = rawEffect.color.trim()
      if (typeof rawEffect.effect === 'string' && EFFECT_IDS.includes(rawEffect.effect)) effect.effect = rawEffect.effect
      if (rawEffect.fill === 'gradient' || rawEffect.fill === 'solid') effect.fill = rawEffect.fill
      if (typeof rawEffect.flowColor === 'string' && HEX_COLOR_RE.test(rawEffect.flowColor.trim())) effect.flowColor = rawEffect.flowColor.trim()
      if (isFiniteNumber(rawEffect.particleSpeed)) effect.particleSpeed = Math.max(0, Math.min(5, rawEffect.particleSpeed))
      if (isFiniteNumber(rawEffect.intensity)) effect.intensity = Math.max(MIN_INTENSITY, Math.min(MAX_INTENSITY, rawEffect.intensity))
      const params = sanitizeAnyEffectParams(rawEffect.params)
      if (params) effect.params = params
      if (Object.keys(effect).length > 0) effects[String(index)] = effect
    }
    if (Object.keys(effects).length > 0) result.effects = effects
  }
  return result
}

export function applyEffectOverrides(gears, effects) {
  if (!isRecord(gears) || !Array.isArray(gears.steps)) return gears
  const source = isRecord(effects) ? effects : {}
  return {
    ...gears,
    steps: gears.steps.map((step, index) => {
      const override = source[String(index)]
      const baseEffect = typeof step.effect === 'string' && EFFECT_IDS.includes(step.effect)
        ? step.effect
        : (step.flow === true ? EFFECT_DOTS : EFFECT_NONE)
      if (!isRecord(override)) {
        return {
          ...step,
          effect: baseEffect,
          fill: step.fill === 'solid' ? 'solid' : 'gradient',
          flow: baseEffect !== EFFECT_NONE,
          params: normalizeEffectParams(baseEffect, step.params),
        }
      }
      const next = { ...step }
      for (const field of ['color', 'effect', 'flowColor', 'particleSpeed', 'intensity']) {
        if (override[field] !== undefined) next[field] = override[field]
      }
      if (override.fill === 'gradient' || override.fill === 'solid') next.fill = override.fill
      if (next.fill !== 'solid') next.fill = 'gradient'
      const effect = typeof next.effect === 'string' && EFFECT_IDS.includes(next.effect)
        ? next.effect
        : (next.flow === true ? EFFECT_DOTS : EFFECT_NONE)
      const styleChanged = Object.prototype.hasOwnProperty.call(override, 'effect') && override.effect !== baseEffect
      const mergedParams = styleChanged ? {} : { ...(isRecord(step.params) ? step.params : {}) }
      if (isRecord(override.params)) Object.assign(mergedParams, override.params)
      next.effect = effect
      next.flow = effect !== EFFECT_NONE
      next.params = normalizeEffectParams(effect, mergedParams)
      return next
    }),
  }
}

export function normalizeSessionState(raw) {
  const input = isRecord(raw) ? raw : {}
  const overrides = {}
  if (isRecord(input.overrides)) {
    for (const [key, override] of Object.entries(input.overrides)) {
      if (typeof key !== 'string' || !key || key.length > 240) continue
      const normalized = normalizeOverride(override)
      if (Object.keys(normalized).length > 0) overrides[key] = normalized
    }
  }
  return { version: 1, overrides }
}

export function resolveProfile(config, sessionOverrides, modelKey) {
  const normalizedConfig = normalizeConfig(config)
  const normalizedSession = normalizeSessionState({ overrides: sessionOverrides })
  const base = normalizedConfig.defaults[modelKey] || normalizeProfile({})
  const override = normalizedSession.overrides[modelKey] || {}
  const displayName = Object.prototype.hasOwnProperty.call(override, 'displayName')
    ? override.displayName
    : base.displayName
  const injectIdentity = typeof override.injectIdentity === 'boolean' ? override.injectIdentity : base.injectIdentity
  return {
    displayName,
    injectIdentity,
    gears: applyEffectOverrides(base.gears, override.effects),
    selectedStep: typeof override.selectedStep === 'number' ? override.selectedStep : null,
  }
}

/** Identity text injected for a resolved display name; empty means no section. */
export function identityText(profile) {
  if (!profile || !profile.injectIdentity) return ''
  const plain = stripRichMarkup(profile.displayName)
  return plain ? `你是${plain}。` : ''
}
