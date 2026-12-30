/**
 * Vivace Coda — host half.
 *
 * Lightweight session-bin for DSH:
 *  - cold persisted sessions move atomically into DSH_HOME/vivace-coda/trash;
 *  - live-but-idle sessions are archived and queued until the host releases them
 *    (or until the next DSH start), and can be cancelled while queued;
 *  - workspace accounting is cleaned only through Vivace Tutti's workspace facade;
 *  - optional daily auto purge of old trash entries, off by default.
 *
 * It never touches attachments, other plugins' data, or workspace files.
 */

import { unlinkSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { createTrashStore } from './lib/trash.js'
import {
  codeError, normalizeTitle, isValidSessionId, isValidEntryId, DAY_MS, isExpired,
} from './lib/core.js'

export const name = 'vivace-coda'
export const inject = ['vivace']

const ROUTE = {
  state: 'vivace-coda.state',
  deleteSession: 'vivace-coda.delete',
  cancelPending: 'vivace-coda.cancelPending',
  restore: 'vivace-coda.restore',
  purge: 'vivace-coda.purge',
  emptyTrash: 'vivace-coda.emptyTrash',
  setConfig: 'vivace-coda.setConfig',
}

// Let the renderer finish its first Session-list pull before startup cleanup
// moves pending Session directories or rewrites the workspace registry.
const STARTUP_GRACE_MS = 4000

let home = ''
let vivace = null
let store = null
let nextCheckAt = 0
let startupTimer = null

// All mutations and state reads are serialized: an unarchive event, a release
// event, a startup sweep and a button click can never interleave half-steps.
let opTail = Promise.resolve()
function enqueue(task) {
  const run = opTail.then(task, task)
  opTail = run.catch(() => {})
  return run
}

function warn(message, error) {
  vivace?.logWarn?.('vivace-coda', message, error)
}

// ------------------------------------------------------------------ helpers

function isLive(sessionId) {
  return Boolean(vivace?.sessions?.isLive(sessionId))
}

async function findSnapshot(sessionId) {
  return vivace.persisted.get(sessionId)
}

function pendingMembers(record) {
  return Array.isArray(record?.members) && record.members.length > 0 ? record.members : [record.sessionId]
}

function trashMembers(entry) {
  return Array.isArray(entry?.members) && entry.members.length > 0
    ? entry.members.map((member) => member.sessionId)
    : [entry.sessionId]
}

async function membersForRoot(rootId, stored = null) {
  let members = [rootId]
  let forks = []
  try {
    const tree = await vivace.sessions.tree(rootId)
    if (tree && Array.isArray(tree.members) && tree.members.length > 0) members = [...tree.members]
    if (tree && Array.isArray(tree.forks)) forks = [...tree.forks]
  } catch (error) {
    warn(`could not compute session tree for ${rootId}; using root only`, error)
  }
  if (Array.isArray(stored)) {
    for (const id of stored) {
      if (isValidSessionId(id) && !members.includes(id)) members.push(id)
    }
  }
  return { members, forks }
}

function workspaceInfo(sessionId) {
  return vivace.workspace.info(sessionId)
}

/** The physical directory comes from DSH's own persistence snapshot, never guessed from a slug. */
function sourceDirFromSnapshot(snapshot, sessionId) {
  const location = snapshot?.location
  if (!location || location.kind !== 'jsonl' || typeof location.path !== 'string' || !location.path) {
    throw codeError('UNSUPPORTED_BACKEND', 'only the built-in JSONL session store is supported')
  }
  const abs = resolve(location.path)
  const dir = dirname(abs)
  const base = dir.split(/[\\/]/).pop()
  if (base !== sessionId) throw codeError('BAD_SESSION_PATH', 'session directory name mismatch')
  const rel = relative(store.sessionsRoot, dir)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw codeError('BAD_SESSION_PATH', 'session is outside DSH_HOME/sessions')
  return dir
}

/** Remove a deleted session from workspace accounting, archive set and pin set. */
async function performCleanup(meta) {
  let ok = true
  for (const sessionId of trashMembers(meta)) {
    let workspaceId = sessionId === meta.sessionId ? meta.workspaceId : null
    try {
      const info = await vivace.workspace.info(sessionId)
      if (info?.workspaceId) workspaceId = info.workspaceId
    } catch { /* fall back to the id recorded in trash metadata */ }
    if (workspaceId) {
      try { await vivace.workspace.detach(workspaceId, sessionId) } catch (error) { ok = false; warn(`detach failed for ${sessionId}`, error) }
    }
    try { await vivace.workspace.unarchive(sessionId) } catch (error) { ok = false; warn(`unarchive cleanup failed for ${sessionId}`, error) }
    try { await vivace.workspace.unpin(sessionId) } catch (error) { ok = false; warn(`unpin cleanup failed for ${sessionId}`, error) }
  }
  return ok
}

async function finalizeTrashEntry(entry) {
  for (const sessionId of trashMembers(entry)) cleanupProjectionCache(sessionId)
  const ok = await performCleanup(entry)
  if (ok) return entry
  store.markCleanupPending(entry.id, true)
  return { ...entry, cleanupPending: true }
}

async function purgeTrashEntryLocked(entryId) {
  const entry = store.getEntry(entryId)
  if (!entry) throw codeError('ENTRY_NOT_FOUND')
  const members = trashMembers(entry)
  try {
    const result = await vivace.files.runCleanup(members)
    for (const failure of result?.errors ?? []) {
      warn(`cleanup hook failed for ${failure.owner}/${failure.sessionId}`, failure.message)
    }
  } catch (error) {
    warn(`cleanup hooks failed for ${entry.sessionId}`, error)
  }
  store.purgeEntry(entryId)
  try {
    await vivace.files.removeSessionBundle(entry.sessionId)
  } catch (error) {
    warn(`could not remove session data bundle for ${entry.sessionId}`, error)
  }
  return entry
}

/** The per-session projection checkpoint is derived, small, and rebuilt from the log on restore. */
function cleanupProjectionCache(sessionId) {
  const file = join(store.home, 'storages', 'session_projcache', 'sessions', `${sessionId}.json`)
  try { unlinkSync(file) } catch (error) {
    if (error?.code === 'ENOENT') return
    warn(`could not remove projection cache for ${sessionId}`, error)
  }
}

function publicState() {
  const config = store.readConfig()
  const pending = store.readPending()
    .slice()
    .sort((left, right) => left.requestedAt - right.requestedAt)
    .map((record) => ({
      sessionId: record.sessionId,
      memberCount: pendingMembers(record).length,
      title: record.title,
      requestedAt: record.requestedAt,
      autoArchived: record.autoArchived,
      wasArchived: record.wasArchived,
      wasPinned: record.wasPinned,
    }))
  const trash = store.listTrash().map((entry) => ({
    id: entry.id,
    sessionId: entry.sessionId,
    memberCount: trashMembers(entry).length,
    title: entry.title,
    deletedAt: entry.deletedAt,
    sizeBytes: entry.sizeBytes,
    workspaceTitle: entry.workspaceTitle,
    originalArchived: entry.originalArchived,
    originalPinned: entry.originalPinned,
    cleanupPending: entry.cleanupPending === true,
  }))
  return {
    config,
    pending,
    trash,
    nextCheckAt: config.autoCleanEnabled ? nextCheckAt : null,
    serverNow: Date.now(),
  }
}

function readRecord(sessionId) {
  return store.readPending().find((item) => item.sessionId === sessionId) ?? null
}

function removePendingRecord(sessionId) {
  const rest = store.readPending().filter((item) => item.sessionId !== sessionId)
  store.writePending(rest)
  return rest
}

// ------------------------------------------------------------------ actions

async function deleteColdLocked(sessionId, snapshot, title, members = [sessionId]) {
  const info = workspaceInfo(sessionId)
  const sources = []
  for (const id of members) {
    let memberSnapshot = snapshot
    if (id !== sessionId) {
      try { memberSnapshot = await findSnapshot(id) } catch (error) {
        warn(`cannot read persisted snapshot for child session ${id}`, error)
        memberSnapshot = null
      }
      if (!memberSnapshot) continue
    }
    sources.push({ sessionId: id, sourceDir: sourceDirFromSnapshot(memberSnapshot, id) })
  }
  const entry = store.moveToTrash({
    sessionId,
    sources,
    meta: {
      title,
      wasArchived: info.archived,
      wasPinned: info.pinned,
      workspaceId: info.workspaceId,
      workspaceTitle: info.workspaceTitle,
      beforeSessionId: info.beforeSessionId,
    },
  })
  return finalizeTrashEntry(entry)
}

/**
 * Move one pending session into the trash once its host memory is gone.
 * Must be called while holding the operation lock.
 */
async function executePendingLocked(record) {
  const sessionId = record.sessionId
  const current = readRecord(sessionId)
  if (!current) return null
  const { members } = await membersForRoot(sessionId, pendingMembers(current))
  if (members.some(isLive)) return null
  if (!vivace.workspace.isArchived(sessionId)) {
    // The user unarchived it in the sidebar: that means "keep it".
    removePendingRecord(sessionId)
    if (current.wasPinned && !current.wasArchived) {
      try { await vivace.workspace.pin(sessionId) } catch (error) { warn(`could not restore pin for ${sessionId}`, error) }
    }
    return null
  }
  let rootSnapshot
  try { rootSnapshot = await findSnapshot(sessionId) } catch (error) { warn(`cannot list persisted sessions for ${sessionId}`, error); return null }
  if (!rootSnapshot) {
    removePendingRecord(sessionId)
    return null
  }
  const sources = [{ sessionId, sourceDir: sourceDirFromSnapshot(rootSnapshot, sessionId) }]
  for (const id of members) {
    if (id === sessionId) continue
    let snapshot = null
    try { snapshot = await findSnapshot(id) } catch (error) {
      warn(`cannot read persisted snapshot for child session ${id}`, error)
    }
    if (!snapshot) continue
    sources.push({ sessionId: id, sourceDir: sourceDirFromSnapshot(snapshot, id) })
  }
  const entry = store.moveToTrash({
    sessionId,
    sources,
    meta: {
      title: current.title,
      wasArchived: current.wasArchived,
      wasPinned: current.wasPinned,
      workspaceId: current.workspaceId,
      workspaceTitle: current.workspaceTitle,
      beforeSessionId: current.beforeSessionId,
    },
  })
  // The bytes are safely in the trash. Drop the pending mark before cleanup
  // calls unarchiveSession, so our own unarchive listener cannot mistake it
  // for the user cancelling.
  removePendingRecord(sessionId)
  return finalizeTrashEntry(entry)
}

function handleState() {
  return enqueue(async () => publicState())
}

function handleDelete(payload) {
  return enqueue(async () => {
    const sessionId = payload?.sessionId
    if (!isValidSessionId(sessionId)) throw codeError('INVALID_SESSION')
    const title = normalizeTitle(payload?.title)
    if (store.readPending().some((record) => record.sessionId === sessionId || pendingMembers(record).includes(sessionId))) {
      throw codeError('ALREADY_PENDING')
    }
    let snapshot = await findSnapshot(sessionId)
    if (!snapshot) throw codeError('SESSION_NOT_PERSISTED')
    const { members } = await membersForRoot(sessionId)
    if (members.some((id) => vivace.sessions.isRunning(id))) throw codeError('SESSION_RUNNING')
    if (!isLive(sessionId) && members.some((id) => id !== sessionId && isLive(id))) {
      throw codeError('SESSION_RUNNING', 'a child session is still live')
    }

    if (isLive(sessionId)) {
      const archivedBefore = vivace.workspace.isArchived(sessionId)
      const pinnedBefore = vivace.workspace.isPinned(sessionId)
      const info = workspaceInfo(sessionId)
      let autoArchived = false
      if (!archivedBefore) {
        try {
          await vivace.workspace.archive(sessionId)
          autoArchived = vivace.workspace.isArchived(sessionId)
        } catch (error) {
          // The session may have been released while we were archiving it.
          if (isLive(sessionId)) {
            const msg = error instanceof Error ? error.message : String(error)
            if (/active|busy|in progress|进行/i.test(msg)) throw codeError('SESSION_ACTIVE', msg)
            throw codeError('ARCHIVE_FAILED', msg)
          }
        }
      }
      if (isLive(sessionId)) {
        if (!vivace.workspace.isArchived(sessionId)) {
          throw codeError('ARCHIVE_FAILED', 'session could not be archived for suspension')
        }
        const record = {
          sessionId,
          members,
          title,
          requestedAt: Date.now(),
          autoArchived,
          wasArchived: archivedBefore,
          wasPinned: pinnedBefore,
          workspaceId: info.workspaceId,
          workspaceTitle: info.workspaceTitle,
          beforeSessionId: info.beforeSessionId,
        }
        store.writePending([...store.readPending(), record])
        if (isLive(sessionId)) {
          return { ...publicState(), outcome: 'pending' }
        }
      }
    }

    // Cold path: re-read the storage snapshot just before moving; a persisted
    // blank/draft session must never be touched.
    snapshot = await findSnapshot(sessionId)
    if (!snapshot) throw codeError('SESSION_NOT_PERSISTED')
    const entry = await deleteColdLocked(sessionId, snapshot, title, members)
    return { ...publicState(), outcome: 'trashed', entryId: entry.id, sessionId }
  })
}

function handleCancelPending(payload) {
  return enqueue(async () => {
    const sessionId = payload?.sessionId
    if (!isValidSessionId(sessionId)) throw codeError('INVALID_SESSION')
    const items = store.readPending()
    const record = items.find((item) => item.sessionId === sessionId)
    if (!record) throw codeError('NOT_PENDING')
    try {
      if (record.autoArchived && vivace.workspace.isArchived(sessionId)) {
        await vivace.workspace.unarchive(sessionId)
      }
      if (record.wasPinned && !record.wasArchived) {
        await vivace.workspace.pin(sessionId)
      }
    } catch (error) {
      throw codeError('CANCEL_FAILED', error instanceof Error ? error.message : String(error))
    }
    removePendingRecord(sessionId)
    return { ...publicState(), outcome: 'cancelled', sessionId }
  })
}

function handleRestore(payload) {
  return enqueue(async () => {
    const entryId = payload?.entryId
    if (!isValidEntryId(entryId)) throw codeError('ENTRY_NOT_FOUND')
    const meta = store.restoreEntry(entryId)
    const sessionId = meta.sessionId
    let warning = null
    const workspaceExists = meta.workspaceId ? await vivace.workspace.exists(meta.workspaceId) : false
    if (workspaceExists) {
      try {
        await vivace.workspace.attach(meta.workspaceId, sessionId)
        if (meta.beforeSessionId && await vivace.workspace.hasSession(meta.workspaceId, meta.beforeSessionId)) {
          try { await vivace.workspace.insertBefore(meta.workspaceId, sessionId, meta.beforeSessionId) } catch (error) {
            warning = 'ORDER_NOT_RESTORED'
            warn(`could not restore position for ${sessionId}`, error)
          }
        }
      } catch (error) {
        warning = 'ATTACH_FAILED'
        warn(`restored ${sessionId} but could not attach it to its workspace`, error)
      }
    }
    if (meta.originalArchived) {
      try { await vivace.workspace.archive(sessionId) } catch (error) {
        warning = warning ?? 'ARCHIVED_STATE_NOT_RESTORED'
        warn(`restored ${sessionId} but could not restore archived state`, error)
      }
    } else if (meta.originalPinned) {
      try { await vivace.workspace.pin(sessionId) } catch (error) {
        warning = warning ?? 'PIN_NOT_RESTORED'
        warn(`restored ${sessionId} but could not restore pin`, error)
      }
    }
    return { ...publicState(), outcome: 'restored', entryId, sessionId, warning }
  })
}

function handlePurge(payload) {
  return enqueue(async () => {
    const entryId = payload?.entryId
    if (!isValidEntryId(entryId)) throw codeError('ENTRY_NOT_FOUND')
    const entry = await purgeTrashEntryLocked(entryId)
    return { ...publicState(), outcome: 'purged', entryId, sessionId: entry.sessionId }
  })
}

function handleEmptyTrash() {
  return enqueue(async () => {
    const removed = []
    const failed = []
    for (const entry of store.listTrash()) {
      try { await purgeTrashEntryLocked(entry.id); removed.push(entry.id) } catch (error) {
        failed.push({ id: entry.id, message: error instanceof Error ? error.message : String(error) })
      }
    }
    return { ...publicState(), outcome: 'emptied', removed: removed.length, failed }
  })
}

function handleSetConfig(payload) {
  return enqueue(async () => {
    const current = store.readConfig()
    const input = {
      autoCleanEnabled: typeof payload?.autoCleanEnabled === 'boolean' ? payload.autoCleanEnabled : current.autoCleanEnabled,
      autoCleanDays: Object.prototype.hasOwnProperty.call(payload ?? {}, 'autoCleanDays') ? payload.autoCleanDays : current.autoCleanDays,
    }
    store.saveConfig(input)
    return { ...publicState(), outcome: 'config' }
  })
}

// ------------------------------------------------------------ background work

let manualUnarchiveTimers = new Set()

function scheduleManualUnarchive(sessionId, attempt = 0) {
  // Deferred: unarchiving is dispatched before the archive mark is removed.
  const timer = setTimeout(() => {
    manualUnarchiveTimers.delete(timer)
    void enqueue(async () => {
      const record = readRecord(sessionId)
      if (!record) return
      if (vivace.workspace.isArchived(sessionId)) {
        if (attempt < 10) scheduleManualUnarchive(sessionId, attempt + 1)
        return
      }
      removePendingRecord(sessionId)
      if (record.wasPinned && !record.wasArchived) {
        try { await vivace.workspace.pin(sessionId) } catch (error) { warn(`could not restore pin for ${sessionId}`, error) }
      }
    }).catch((error) => warn(`manual unarchive reconciliation failed for ${sessionId}`, error))
  }, 80)
  manualUnarchiveTimers.add(timer)
}

function scheduleReleased(sessionId) {
  setImmediate(() => {
    void enqueue(async () => {
      const record = store.readPending().find((item) => item.sessionId === sessionId || pendingMembers(item).includes(sessionId))
      if (!record) return
      if (pendingMembers(record).some(isLive)) return
      try { await executePendingLocked(record) } catch (error) {
        warn(`could not move released session ${record.sessionId} to trash; it stays pending`, error)
      }
    }).catch((error) => warn(`release processing failed for ${sessionId}`, error))
  })
}

async function runAutoCleanLocked() {
  const config = store.readConfig()
  if (!config.autoCleanEnabled) return null
  const removed = []
  const failed = []
  for (const entry of store.listTrash()) {
    if (!isExpired(entry.deletedAt, Date.now(), config.autoCleanDays)) continue
    try { await purgeTrashEntryLocked(entry.id); removed.push(entry.id) } catch (error) {
      failed.push({ id: entry.id, message: error instanceof Error ? error.message : String(error) })
    }
  }
  for (const failure of failed) warn(`auto clean could not remove ${failure.id}`, failure.message)
  return { removed, failed, days: config.autoCleanDays }
}

async function startupLocked() {
  await store.reconcileTrash({
    onCleanup: async (meta) => {
      const ok = await performCleanup(meta)
      if (!ok) throw new Error('registration cleanup incomplete; will retry next start')
    },
  })
  for (const record of store.readPending()) {
    if (pendingMembers(record).some(isLive)) continue
    try { await executePendingLocked(record) } catch (error) {
      warn(`pending delete for ${record.sessionId} could not run; keeping it queued`, error)
    }
  }
  await runAutoCleanLocked()
}

export function apply(ctx) {
  const api = ctx.get('vivace')
  if (!api) return
  vivace = api
  home = api.paths.dshHome()
  store = createTrashStore({
    home,
    logger: {
      warn: (...args) => api.logWarn('vivace-coda', args.map((item) => (item instanceof Error ? item.message : String(item))).join(' ')),
    },
  })
  nextCheckAt = Date.now() + DAY_MS

  // Recover journals and drain pending deletions after the renderer's first
  // list pull has had time to land. Doing this in the same startup tick as the
  // UI load let a concurrent directory move overlap the first session.list
  // request on DSH 0.4.0-rc.2, which does not retry a failed first pull.
  startupTimer = setTimeout(() => {
    startupTimer = null
    void enqueue(startupLocked)
      .catch((error) => warn('startup sweep failed', error))
      .finally(() => { nextCheckAt = Date.now() + DAY_MS })
  }, STARTUP_GRACE_MS)
  startupTimer.unref?.()

  const timer = setInterval(() => {
    void enqueue(async () => {
      try { await runAutoCleanLocked() } catch (error) { warn('daily auto clean failed', error) }
      nextCheckAt = Date.now() + DAY_MS
    }).catch((error) => warn('daily timer failed', error))
  }, DAY_MS)
  timer.unref?.()
  ctx.effect(() => () => {
    clearInterval(timer)
    if (startupTimer !== null) { clearTimeout(startupTimer); startupTimer = null }
    for (const pendingTimer of manualUnarchiveTimers) clearTimeout(pendingTimer)
    manualUnarchiveTimers = new Set()
  })

  const routes = [
    [ROUTE.state, handleState],
    [ROUTE.deleteSession, handleDelete],
    [ROUTE.cancelPending, handleCancelPending],
    [ROUTE.restore, handleRestore],
    [ROUTE.purge, handlePurge],
    [ROUTE.emptyTrash, handleEmptyTrash],
    [ROUTE.setConfig, handleSetConfig],
  ]
  for (const [method, handler] of routes) {
    ctx.effect(() => api.routes.register(method, handler))
  }

  ctx.effect(() => api.events.onSessionDisposed(({ sessionId }) => {
    if (!isValidSessionId(sessionId)) return
    if (!store.readPending().some((record) => record.sessionId === sessionId || pendingMembers(record).includes(sessionId))) return
    scheduleReleased(sessionId)
  }))

  ctx.effect(() => api.events.onWorkspaceUnarchiving(({ sessionId }) => {
    if (!isValidSessionId(sessionId)) return
    if (!readRecord(sessionId)) return
    scheduleManualUnarchive(sessionId)
  }))
}
