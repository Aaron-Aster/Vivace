/**
 * Vivace Mascherata — host half.
 *
 * Display-name and custom-gear configuration only. It never renames a model,
 * provider or API request; prompt identity is an additive/overridable text
 * layer. All session files go through Vivace Tutti's files facade.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import {
  PLUGIN_ID, normalizeConfig, normalizeSessionState, resolveProfile, identityText,
  stripRichMarkup, modelKeyOf,
} from './lib/core.js'

export const name = 'vivace-mascherata'
export const inject = ['vivace']

const ROUTE = {
  state: 'vivace-mascherata.v2.state',
  setGlobal: 'vivace-mascherata.v2.setGlobal',
  setSession: 'vivace-mascherata.v2.setSession',
}

const SESSION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/
let home = ''
let configFile = ''
let vivace = null
let config = normalizeConfig({})
const sessionCache = new Map()

function writeJsonAtomic(file, value) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${randomUUID()}.tmp`
  writeFileSync(tmp, JSON.stringify(value, null, 2), { encoding: 'utf8', flag: 'wx' })
  renameSync(tmp, file)
}

function loadConfig() {
  try {
    if (existsSync(configFile)) return normalizeConfig(JSON.parse(readFileSync(configFile, 'utf8')))
  } catch {
    vivace?.logWarn?.('vivace-mascherata', 'config unreadable; using defaults')
  }
  return normalizeConfig({})
}

function saveConfig(next) {
  const normalized = normalizeConfig(next)
  const currentRevision = config.revision || 0
  if (normalized.revision !== currentRevision) {
    throw Object.assign(new Error('CONFIG_CONFLICT'), { code: 'CONFIG_CONFLICT' })
  }
  normalized.revision = currentRevision + 1
  writeJsonAtomic(configFile, normalized)
  config = normalized
  return config
}

function validSessionId(sessionId) {
  return typeof sessionId === 'string' && SESSION_ID_RE.test(sessionId)
}

function sessionFile(sessionId, create = false) {
  const dir = vivace.files.pluginDir(sessionId, PLUGIN_ID, { create })
  return join(dir, 'state.json')
}

function readSession(sessionId) {
  if (!validSessionId(sessionId)) return normalizeSessionState({})
  if (sessionCache.has(sessionId)) return sessionCache.get(sessionId)
  let state = normalizeSessionState({})
  try {
    const file = sessionFile(sessionId, false)
    if (existsSync(file)) state = normalizeSessionState(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    state = normalizeSessionState({})
  }
  sessionCache.set(sessionId, state)
  return state
}

function saveSession(sessionId, raw) {
  if (!validSessionId(sessionId)) throw Object.assign(new Error('INVALID_SESSION'), { code: 'INVALID_SESSION' })
  const state = normalizeSessionState(raw)
  writeJsonAtomic(sessionFile(sessionId, true), state)
  if (sessionCache.size >= 256 && !sessionCache.has(sessionId)) {
    sessionCache.delete(sessionCache.keys().next().value)
  }
  sessionCache.set(sessionId, state)
  return state
}

function stateFor(sessionId) {
  return {
    config,
    session: validSessionId(sessionId) ? { sessionId, ...readSession(sessionId) } : { sessionId: null, version: 1, overrides: {} },
  }
}

function contextOf(context) {
  const sessionId = context?.session?.id ?? context?.agent?.session?.id ?? context?.agent?.id ?? null
  const selection = context?.modelSelection
  const options = context?.agent?.options
  const provider = selection?.provider ?? options?.provider ?? null
  const model = selection?.model ?? options?.model ?? null
  return { sessionId, provider, model, key: modelKeyOf(provider, model) }
}

function resolvedForContext(context) {
  const { sessionId, key } = contextOf(context)
  if (!key) return null
  const overrides = validSessionId(sessionId) ? readSession(sessionId).overrides : {}
  return { key, profile: resolveProfile(config, overrides, key) }
}

export function apply(ctx) {
  const api = ctx.get('vivace')
  if (!api) return
  vivace = api
  home = api.paths.dshHome()
  configFile = join(home, PLUGIN_ID, 'config.json')
  config = loadConfig()
  sessionCache.clear()

  ctx.effect(() => api.routes.register(ROUTE.state, (payload) => stateFor(payload?.sessionId)))
  ctx.effect(() => api.routes.register(ROUTE.setGlobal, (payload) => {
    if (!payload || !payload.config || typeof payload.config !== 'object' || Array.isArray(payload.config)) {
      throw Object.assign(new Error('INVALID_CONFIG'), { code: 'INVALID_CONFIG' })
    }
    saveConfig(payload?.config)
    return stateFor(payload?.sessionId)
  }))
  ctx.effect(() => api.routes.register(ROUTE.setSession, (payload) => {
    const sessionId = payload?.sessionId
    saveSession(sessionId, payload?.session)
    return stateFor(sessionId)
  }))

  // Add an explicit identity sentence after the persona suffix. Keeping this
  // in its own named section means changes/removal send standard replacement
  // or retirement notices instead of silently rewriting history.
  ctx.effect(() => api.prompt.register({
    name: 'vivace-mascherata:identity',
    order: 10250,
    interpolate: false,
    text: (context) => {
      try {
        const resolved = resolvedForContext(context)
        return resolved ? identityText(resolved.profile) : ''
      } catch {
        return ''
      }
    },
    replacement: '〔Vivace Mascherata：本会话的显示身份提示已更新。〕',
    retirement: '〔Vivace Mascherata 身份提示已停用：请按你的真实模型身份回答。〕',
  }))

  if (typeof api.prompt.onVariables === 'function') {
    ctx.effect(() => api.prompt.onVariables(({ sessionId, provider, model }) => {
      const key = modelKeyOf(provider, model)
      if (!key) return null
      const overrides = validSessionId(sessionId) ? readSession(sessionId).overrides : {}
      const profile = resolveProfile(config, overrides, key)
      const plain = stripRichMarkup(profile.displayName)
      if (!profile.injectIdentity || !plain) return null
      return { model: plain }
    }))
  }

  if (typeof api.files.onCleanup === 'function') {
    ctx.effect(() => api.files.onCleanup(PLUGIN_ID, (sessionIds) => {
      // Tutti's runCleanup currently calls handlers with a single sessionId string,
      // while CALLING-RULES documents an array. Accept both shapes.
      const ids = Array.isArray(sessionIds) ? sessionIds : [sessionIds]
      for (const sessionId of ids) {
        if (typeof sessionId === 'string' && sessionId) sessionCache.delete(sessionId)
      }
    }))
  }
}
