/**
 * Vivace Tutti — host compatibility base.
 *
 * This is the only Vivace package that talks to DSH host services directly.
 * Feature plugins inject the `vivace` service and use the stable API v1 below.
 */

import { homedir } from 'node:os'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve, sep } from 'node:path'
import {
  API_VERSION, COMPACTION_TIMEOUT_MS, ROUTE_SESSION_ID_MAX,
  buildMessageDetail, classifyCompactionError, codeError, formatCompactionResult,
  responseJson, routeErrorCode, validateRouteEnvelope,
} from './lib/core.js'

export const name = 'vivace-tutti'
export const inject = ['connection', 'sessions', 'agents', 'systemPrompt']

export function apply(ctx) {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  const preStepHandlers = new Set()
  const disposedHandlers = new Set()
  const unarchiveHandlers = new Set()
  const variableProviders = new Set()

  const service = (serviceName) => {
    try {
      return typeof ctx.get === 'function' ? ctx.get(serviceName) : undefined
    } catch {
      return undefined
    }
  }

  const warn = (scope, message, error) => {
    const detail = error instanceof Error ? error.message : error === undefined ? '' : String(error)
    try {
      ctx.logger?.warn?.(`${scope}: ${message}${detail ? ` (${detail})` : ''}`)
    } catch { /* logging is best effort */ }
  }

  // ------------------------------------------------------- session files
  const SAFE_DATA_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/
  function safeDataId(value, label) {
    if (typeof value !== 'string' || !SAFE_DATA_ID.test(value)) throw codeError('INVALID_ARGUMENT', label)
    return value
  }

  let sessionDataRoot = join(home, 'vivace-session-data')
  try {
    const configPath = join(home, 'vivace-tutti', 'config.json')
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    if (config && typeof config.sessionDataRoot === 'string' && config.sessionDataRoot.trim()) {
      const configured = config.sessionDataRoot.trim()
      sessionDataRoot = isAbsolute(configured) ? resolve(configured) : resolve(home, configured)
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') warn('vivace', 'session-data config unreadable, using default root', error)
  }
  const cleanupHandlers = new Map()

  function liveHeaderOf(sessionId) {
    try { return ctx.sessions?.get?.(sessionId)?.header ?? null } catch { return null }
  }

  function bundleChain(sessionId) {
    const chain = [sessionId]
    const seen = new Set(chain)
    let header = liveHeaderOf(sessionId)
    while (header && (header.origin === 'subagent' || header.origin === 'side')
      && typeof header.parentSession === 'string' && header.parentSession) {
      const parentId = header.parentSession
      if (seen.has(parentId)) break
      seen.add(parentId)
      chain.unshift(parentId)
      header = liveHeaderOf(parentId)
    }
    return chain
  }

  function writeBundleManifest(dir, sessionId) {
    const header = liveHeaderOf(sessionId)
    const manifestFile = join(dir, 'manifest.json')
    if (existsSync(manifestFile)) return
    const manifest = {
      schemaVersion: 1,
      sessionId,
      parentSession: typeof header?.parentSession === 'string' ? header.parentSession : null,
      origin: typeof header?.origin === 'string' ? header.origin : null,
    }
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 2), 'utf8')
  }

  function sessionDirFor(sessionId, { create = false } = {}) {
    const id = safeDataId(sessionId, 'session-id')
    const chain = bundleChain(id)
    let dir = join(sessionDataRoot, 'sessions', chain[0])
    const dirs = [{ id: chain[0], dir }]
    for (let index = 1; index < chain.length; index++) {
      dir = join(dir, 'children', chain[index])
      dirs.push({ id: chain[index], dir })
    }
    if (create) {
      for (const item of dirs) {
        mkdirSync(item.dir, { recursive: true })
        writeBundleManifest(item.dir, item.id)
      }
    }
    return dir
  }

  function rootBundleDir(sessionId) {
    const id = safeDataId(sessionId, 'session-id')
    return join(sessionDataRoot, 'sessions', id)
  }

  function rootBundleExists(sessionId) {
    return existsSync(rootBundleDir(sessionId))
  }

  function removeSessionBundle(rootId) {
    const id = safeDataId(rootId, 'session-id')
    const base = resolve(sessionDataRoot, 'sessions')
    const target = resolve(base, id)
    if (!target.startsWith(base + sep)) throw codeError('INVALID_ARGUMENT', 'bundle-path')
    if (!existsSync(target)) return false
    rmSync(target, { recursive: true, force: true })
    return true
  }

  function onCleanup(owner, handler) {
    safeDataId(owner, 'cleanup-owner')
    if (typeof handler !== 'function') throw codeError('INVALID_ARGUMENT', 'cleanup-handler')
    if (!cleanupHandlers.has(owner)) cleanupHandlers.set(owner, new Set())
    cleanupHandlers.get(owner).add(handler)
    return () => {
      const handlers = cleanupHandlers.get(owner)
      if (!handlers) return
      handlers.delete(handler)
      if (handlers.size === 0) cleanupHandlers.delete(owner)
    }
  }

  async function runCleanup(sessionIds) {
    if (!Array.isArray(sessionIds)) throw codeError('INVALID_ARGUMENT', 'session-ids')
    const ids = [...new Set(sessionIds.filter((id) => typeof id === 'string' && SAFE_DATA_ID.test(id)))]
    const errors = []
    for (const sessionId of ids) {
      for (const [owner, handlers] of [...cleanupHandlers]) {
        for (const handler of [...handlers]) {
          try { await handler(sessionId) } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            errors.push({ owner, sessionId, message })
            warn('vivace', `cleanup hook failed for ${owner}/${sessionId}`, error)
          }
        }
      }
    }
    return { ok: errors.length === 0, errors }
  }

  async function allHeaders() {
    const headers = new Map()
    const persistence = service('sessionPersistence')
    if (!persistence || typeof persistence.list !== 'function') throw codeError('CAPABILITY_UNAVAILABLE', 'sessionPersistence')
    let snapshots
    try { snapshots = await persistence.list() } catch (error) {
      throw codeError('LIST_FAILED', error instanceof Error ? error.message : String(error))
    }
    for (const snapshot of Array.isArray(snapshots) ? snapshots : []) {
      const header = snapshot?.header
      if (header && typeof header.id === 'string') headers.set(header.id, header)
    }
    try {
      for (const session of ctx.sessions?.list?.() ?? []) {
        if (session?.header && typeof session.header.id === 'string') headers.set(session.header.id, session.header)
      }
    } catch { /* live headers are a best-effort supplement */ }
    return headers
  }

  function metaFromHeader(id, header) {
    return {
      id,
      parentSession: typeof header?.parentSession === 'string' ? header.parentSession : null,
      origin: typeof header?.origin === 'string' ? header.origin : null,
    }
  }

  async function sessionMeta(sessionId) {
    if (typeof sessionId !== 'string' || !sessionId) return null
    const live = liveHeaderOf(sessionId)
    if (live) return metaFromHeader(sessionId, live)
    try {
      const headers = await allHeaders()
      const header = headers.get(sessionId)
      return header ? metaFromHeader(sessionId, header) : null
    } catch { return null }
  }

  async function sessionTree(rootId) {
    if (typeof rootId !== 'string' || !rootId) throw codeError('INVALID_ARGUMENT', 'session-id')
    const headers = await allHeaders()
    const rootHeader = liveHeaderOf(rootId) ?? headers.get(rootId)
    if (rootHeader) headers.set(rootId, rootHeader)
    if (!rootHeader) return { rootId, members: [], forks: [] }
    const children = new Map()
    for (const header of headers.values()) {
      if (typeof header.parentSession !== 'string' || !header.parentSession) continue
      if (header.origin !== 'subagent' && header.origin !== 'side') continue
      const list = children.get(header.parentSession) ?? []
      if (!list.includes(header.id)) list.push(header.id)
      children.set(header.parentSession, list)
    }
    const members = [rootId]
    const seen = new Set(members)
    for (let index = 0; index < members.length; index++) {
      for (const child of children.get(members[index]) ?? []) {
        if (seen.has(child)) continue
        seen.add(child)
        members.push(child)
      }
    }
    const forks = []
    for (const header of headers.values()) {
      if (typeof header.parentSession !== 'string' || !seen.has(header.parentSession)) continue
      if (header.origin === 'subagent' || header.origin === 'side') continue
      if (!forks.includes(header.id)) forks.push(header.id)
    }
    return { rootId, members, forks }
  }

  // ------------------------------------------------------------- sessions
  function sessionRevision(session) {
    const surface = session?.surface
    const nodes = Array.isArray(surface?.nodes) ? surface.nodes : []
    return [
      typeof session?.seq === 'number' ? session.seq : 0,
      surface?.replaceGeneration ?? 0,
      surface?.contentGeneration ?? 0,
      nodes.join(','),
    ].join(':')
  }

  function readLiveSession(sessionId) {
    if (typeof sessionId !== 'string' || !sessionId) return null
    let session
    let agent
    try { session = ctx.sessions?.get?.(sessionId) } catch { session = undefined }
    try { agent = ctx.agents?.get?.(sessionId) } catch { agent = undefined }
    if (!session || !agent) return null
    let events = []
    try { events = [...session.snapshotEvents()] } catch { events = [] }
    const nodes = Array.isArray(session.surface?.nodes) ? [...session.surface.nodes] : []
    return { revision: sessionRevision(session), nodes, events }
  }

  function readLiveMessage(sessionId, seq) {
    if (typeof sessionId !== 'string' || !sessionId || !Number.isSafeInteger(seq) || seq < 0) return null
    let session
    try { session = ctx.sessions?.get?.(sessionId) } catch { session = undefined }
    if (!session) return null
    const nodes = session.surface?.nodes
    if (!Array.isArray(nodes) || !nodes.includes(seq)) return null
    let event = null
    try { event = session.eventAt(seq) } catch { event = null }
    return buildMessageDetail(event)
  }

  // ------------------------------------------------------------- workspace
  function registry() {
    const reg = service('workspaceRegistry')
    if (!reg) throw codeError('CAPABILITY_UNAVAILABLE', 'workspaceRegistry')
    return reg
  }

  function workspaceInfo(sessionId) {
    const reg = registry()
    let workspace = null
    let beforeSessionId = null
    for (const candidate of reg.list()) {
      const ids = candidate.sessionIds
      const index = ids.indexOf(sessionId)
      if (index >= 0) {
        workspace = candidate
        beforeSessionId = ids[index + 1] ?? null
        break
      }
    }
    return {
      workspaceId: workspace?.id ?? null,
      workspaceTitle: workspace?.title ?? '',
      beforeSessionId,
      archived: reg.archivedSessionIds.includes(sessionId),
      pinned: reg.pinnedSessionIds.includes(sessionId),
    }
  }

  // ----------------------------------------------------------- compaction
  function compactionAvailable() {
    const compaction = service('compaction')
    return Boolean(compaction && typeof compaction.compactRegion === 'function')
  }

  async function compactRegion(sessionId, startSeq, endSeq, signal) {
    const compaction = service('compaction')
    if (!compaction || typeof compaction.compactRegion !== 'function') {
      throw codeError('COMPACTION_UNAVAILABLE')
    }
    let agent
    try { agent = ctx.agents?.get?.(sessionId) } catch { agent = undefined }
    if (!agent) throw codeError('SESSION_NOT_LIVE')
    const timeout = AbortSignal.timeout(COMPACTION_TIMEOUT_MS)
    const bounded = signal ? AbortSignal.any([signal, timeout]) : timeout
    try {
      const result = await compaction.compactRegion(startSeq, endSeq, agent, bounded)
      return formatCompactionResult(result)
    } catch (error) {
      if (timeout.aborted) throw codeError('COMPACTION_TIMEOUT')
      if (signal?.aborted) throw codeError('COMPACTION_CANCELLED')
      throw classifyCompactionError(error)
    }
  }

  // ---------------------------------------------------------------- routes
  function makeRoute(method, handler, options = {}) {
    const register = ctx.connection?.fetch?.register
    if (typeof register !== 'function') throw codeError('CAPABILITY_UNAVAILABLE', 'connection.fetch.register')
    const route = {
      path: '/api/' + method,
      methods: ['POST'],
      requestBody: 'buffered',
      async fetch(request) {
        if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
        if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
          return new Response('Unsupported media type', { status: 415 })
        }
        let envelope
        try { envelope = await request.json() } catch { return new Response('Bad request', { status: 400 }) }
        if (!validateRouteEnvelope(method, envelope)) return new Response('Bad request', { status: 400 })
        const payload = envelope.payload && typeof envelope.payload === 'object' && !Array.isArray(envelope.payload) ? envelope.payload : {}
        if (options.requireSessionId === true) {
          if (typeof payload.sessionId !== 'string' || !payload.sessionId || payload.sessionId.length > ROUTE_SESSION_ID_MAX) {
            return responseJson(envelope, { ok: false, error: { code: 'INVALID_ARGUMENT', message: 'INVALID_SESSION', details: {} } })
          }
        }
        try {
          return responseJson(envelope, { ok: true, value: await handler(payload, request.signal) })
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error)
          return responseJson(envelope, {
            ok: false,
            error: { code: routeErrorCode(error), message: detail, details: {} },
          })
        }
      },
    }
    return register.call(ctx.connection.fetch, route)
  }

  // ------------------------------------------------------------- public API
  const vivace = {
    apiVersion: API_VERSION,

    capabilities() {
      return {
        apiVersion: API_VERSION,
        routes: typeof ctx.connection?.fetch?.register === 'function',
        prompt: Boolean(ctx.systemPrompt && typeof ctx.systemPrompt.section === 'function'),
        promptVariables: Boolean(ctx.systemPrompt && typeof ctx.on === 'function' && ctx.on),
        sessions: Boolean(ctx.sessions && ctx.agents),
        compaction: compactionAvailable(),
        workspaces: Boolean(service('workspaceRegistry')),
        persistedSessions: Boolean(service('sessionPersistence')),
        lifecycle: true,
      }
    },

    paths: {
      dshHome() { return home },
      sessionDataRoot() { return sessionDataRoot },
    },

    routes: {
      register(method, handler, options) {
        if (typeof method !== 'string' || !method || typeof handler !== 'function') throw codeError('INVALID_ARGUMENT', 'route')
        return makeRoute(method, handler, options)
      },
    },

    prompt: {
      register(section) {
        if (!ctx.systemPrompt || typeof ctx.systemPrompt.section !== 'function') throw codeError('CAPABILITY_UNAVAILABLE', 'systemPrompt.section')
        return ctx.systemPrompt.section(section)
      },
      onVariables(provider) {
        if (typeof provider !== 'function') throw codeError('INVALID_ARGUMENT', 'prompt-variables')
        variableProviders.add(provider)
        return () => { variableProviders.delete(provider) }
      },
    },

    sessions: {
      isLive(sessionId) {
        if (typeof sessionId !== 'string' || !sessionId) return false
        let inSessions = false
        let inAgents = false
        try { inSessions = ctx.sessions?.get?.(sessionId) !== undefined } catch { inSessions = false }
        try { inAgents = ctx.agents?.get?.(sessionId) !== undefined } catch { inAgents = false }
        return inSessions || inAgents
      },
      isRunning(sessionId) {
        try { return ctx.agents?.get?.(sessionId)?.status === 'running' } catch { return false }
      },
      read: readLiveSession,
      readMessage: readLiveMessage,
      meta: sessionMeta,
      tree: sessionTree,
    },

    files: {
      root() { return sessionDataRoot },
      sessionDir(sessionId, options) { return sessionDirFor(sessionId, options) },
      pluginDir(sessionId, pluginId, options) {
        const create = options?.create !== false
        const dir = join(sessionDirFor(sessionId, { create }), 'plugins', safeDataId(pluginId, 'plugin-id'))
        if (create) mkdirSync(dir, { recursive: true })
        return dir
      },
      tmpDir(sessionId, owner) {
        const base = join(sessionDirFor(sessionId, { create: true }), 'tmp')
        const dir = owner === undefined ? base : join(base, safeDataId(owner, 'owner'))
        mkdirSync(dir, { recursive: true })
        return dir
      },
      cacheDir(sessionId, owner) {
        const base = join(sessionDirFor(sessionId, { create: true }), 'cache')
        const dir = owner === undefined ? base : join(base, safeDataId(owner, 'owner'))
        mkdirSync(dir, { recursive: true })
        return dir
      },
      rootBundleDir,
      rootBundleExists,
      removeSessionBundle,
      onCleanup,
      runCleanup,
    },

    persisted: {
      async get(sessionId) {
        const persistence = service('sessionPersistence')
        if (!persistence || typeof persistence.list !== 'function') throw codeError('CAPABILITY_UNAVAILABLE', 'sessionPersistence')
        let snapshots
        try { snapshots = await persistence.list() } catch (error) {
          throw codeError('LIST_FAILED', error instanceof Error ? error.message : String(error))
        }
        const found = Array.isArray(snapshots) ? snapshots.find((item) => item?.header?.id === sessionId) : null
        if (!found) return null
        const location = found.location && typeof found.location === 'object'
          ? { kind: typeof found.location.kind === 'string' ? found.location.kind : '', path: typeof found.location.path === 'string' ? found.location.path : '' }
          : null
        return {
          id: sessionId,
          title: typeof found.header?.title === 'string' ? found.header.title : '',
          location,
        }
      },
    },

    compaction: {
      available: compactionAvailable,
      compactRegion,
    },

    workspace: {
      info: workspaceInfo,
      exists(workspaceId) { return Boolean(workspaceId && registry().get(workspaceId)) },
      hasSession(workspaceId, sessionId) {
        const ws = workspaceId ? registry().get(workspaceId) : undefined
        return Boolean(ws && Array.isArray(ws.sessionIds) && ws.sessionIds.includes(sessionId))
      },
      isArchived(sessionId) { return registry().archivedSessionIds.includes(sessionId) },
      isPinned(sessionId) { return registry().pinnedSessionIds.includes(sessionId) },
      async archive(sessionId) { await registry().archiveSession(sessionId) },
      async unarchive(sessionId) { await registry().unarchiveSession(sessionId) },
      async pin(sessionId) { await registry().pinSession(sessionId) },
      async unpin(sessionId) { await registry().unpinSession(sessionId) },
      async attach(workspaceId, sessionId) {
        const ws = registry().get(workspaceId)
        if (!ws) throw codeError('WORKSPACE_NOT_FOUND')
        await ws.attachSession(sessionId)
      },
      async insertBefore(workspaceId, sessionId, beforeSessionId) {
        const ws = registry().get(workspaceId)
        if (!ws) throw codeError('WORKSPACE_NOT_FOUND')
        await ws.insertSessionBefore(sessionId, beforeSessionId)
      },
      async detach(workspaceId, sessionId) {
        const reg = registry()
        let ws = workspaceId ? reg.get(workspaceId) : undefined
        if (!ws) ws = reg.list().find((candidate) => Array.isArray(candidate.sessionIds) && candidate.sessionIds.includes(sessionId))
        if (!ws) return false
        await ws.detachSession(sessionId)
        return true
      },
    },

    events: {
      onPreStep(handler) {
        if (typeof handler !== 'function') throw codeError('INVALID_ARGUMENT', 'pre-step')
        preStepHandlers.add(handler)
        return () => { preStepHandlers.delete(handler) }
      },
      onSessionDisposed(handler) {
        if (typeof handler !== 'function') throw codeError('INVALID_ARGUMENT', 'session-disposed')
        disposedHandlers.add(handler)
        return () => { disposedHandlers.delete(handler) }
      },
      onWorkspaceUnarchiving(handler) {
        if (typeof handler !== 'function') throw codeError('INVALID_ARGUMENT', 'workspace-unarchiving')
        unarchiveHandlers.add(handler)
        return () => { unarchiveHandlers.delete(handler) }
      },
    },

    logWarn(scope, message, error) {
      warn(scope || 'vivace', message || '', error)
    },
  }

  // Waterfall listeners always continue the turn; handler failures are isolated.
  ctx.on('agent/pre-step', async (payload, next) => {
    const agent = payload?.agent
    const sessionId = agent?.session?.id ?? agent?.id
    for (const handler of [...preStepHandlers]) {
      try {
        await handler({ sessionId, turn: payload?.turn ?? null, signal: payload?.signal })
      } catch (error) {
        warn('vivace', 'pre-step handler failed', error)
      }
    }
    return next()
  })

  ctx.on('session/disposed', (session) => {
    const sessionId = session?.id
    for (const handler of [...disposedHandlers]) {
      try { handler({ sessionId }) } catch (error) { warn('vivace', 'session/disposed handler failed', error) }
    }
  })

  ctx.on('workspace/session-unarchiving', (payload) => {
    const sessionId = payload?.sessionId
    for (const handler of [...unarchiveHandlers]) {
      try { handler({ sessionId }) } catch (error) { warn('vivace', 'workspace/session-unarchiving handler failed', error) }
    }
  })

  // Keep prompt variable overrides additive: providers return a plain
  // name -> string patch for the current model assembly. The actual model
  // selection and API request fields are never touched.
  if (typeof ctx.on === 'function') {
    ctx.on('system-prompt/assemble', async (assembly, context, next) => {
      const result = await next()
      if (!result || typeof result !== 'object' || !result.variables || typeof result.variables !== 'object') return result
      const sessionId = context?.session?.id ?? context?.agent?.session?.id ?? context?.agent?.id ?? null
      const selection = context?.modelSelection
      const agentOptions = context?.agent?.options
      const provider = selection?.provider ?? agentOptions?.provider ?? null
      const model = selection?.model ?? agentOptions?.model ?? null
      for (const providerFn of [...variableProviders]) {
        try {
          const patch = await providerFn({ sessionId, provider, model })
          if (patch && typeof patch === 'object') {
            for (const [name, value] of Object.entries(patch)) {
              if (typeof value === 'string') result.variables[name] = value
            }
          }
        } catch (error) {
          warn('vivace', 'prompt variable provider failed', error)
        }
      }
      return result
    }, { prepend: true })
  }

  ctx.provide('vivace', vivace)
}
