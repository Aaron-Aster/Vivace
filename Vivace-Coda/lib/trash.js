/**
 * Vivace Coda — durable trash + pending + config store.
 *
 * Layout under DSH_HOME/vivace-coda:
 *   config.json                 tiny settings file (auto clean off by default)
 *   pending.json                sessions waiting for their host memory to be released
 *   trash/<entry-id>/meta.json  journal written before the session directory moves
 *   trash/<entry-id>/<session>  the original session directory, moved atomically
 *
 * Every move is a same-volume rename. Nothing here deletes a session directly:
 * purge only removes entries that live inside the trash directory and carry a
 * valid meta.json.
 */

import {
  closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import {
  VERSION, DAY_MS, codeError, normalizeConfig, normalizeConfigUpdate, normalizeTitle, normalizeTrashMeta,
  normalizePendingRecord, isValidSessionId, isValidEntryId, normalizeOriginalRelDir, relDirToSegments,
  clampAutoCleanDays, isExpired,
} from './core.js'

function pad(n) { return String(n).padStart(2, '0') }

function stampOf(now) {
  const d = new Date(now)
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`
}

export function createTrashStore({ home, logger = null }) {
  if (typeof home !== 'string' || !home) throw new Error('home is required')
  const homeDir = resolve(home)
  const rootDir = join(homeDir, 'vivace-coda')
  const trashDir = join(rootDir, 'trash')
  const configFile = join(rootDir, 'config.json')
  const pendingFile = join(rootDir, 'pending.json')
  const sessionsRoot = resolve(homeDir, 'sessions')

  const warn = (...args) => { try { logger?.warn?.(...args) } catch { /* logging is best effort */ } }
  const exists = (p) => { try { return existsSync(p) } catch { return false } }

  function writeJsonAtomic(file, value) {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.${randomUUID()}.tmp`
    let fd = null
    try {
      fd = openSync(tmp, 'wx')
      writeFileSync(fd, JSON.stringify(value, null, 2), 'utf8')
      try { fsyncSync(fd) } catch { /* fsync is unavailable on some filesystems */ }
      closeSync(fd)
      fd = null
      renameSync(tmp, file)
    } catch (error) {
      if (fd !== null) { try { closeSync(fd) } catch { /* best effort */ } }
      try { unlinkSync(tmp) } catch { /* best effort */ }
      throw error
    }
  }

  // ---------------------------------------------------------------- config

  function readConfig() {
    try {
      let text
      try { text = readFileSync(configFile, 'utf8') } catch (error) {
        if (error?.code === 'ENOENT') return normalizeConfig(null)
        throw error
      }
      return normalizeConfig(JSON.parse(text))
    } catch (error) {
      warn('vivace-coda: config unreadable, using defaults:', error instanceof Error ? error.message : String(error))
      return normalizeConfig(null)
    }
  }

  function saveConfig(input) {
    const current = readConfig()
    const next = normalizeConfigUpdate(current, input)
    if (next === null) throw codeError('INVALID_DAYS')
    writeJsonAtomic(configFile, next)
    return next
  }

  // --------------------------------------------------------------- pending

  function readPending() {
    try {
      let text
      try { text = readFileSync(pendingFile, 'utf8') } catch (error) {
        if (error?.code === 'ENOENT') return []
        throw error
      }
      const raw = JSON.parse(text)
      const items = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
      const seen = new Set()
      const result = []
      for (const entry of items) {
        const record = normalizePendingRecord(entry)
        if (!record || seen.has(record.sessionId)) continue
        seen.add(record.sessionId)
        result.push(record)
      }
      return result
    } catch (error) {
      warn('vivace-coda: pending list unreadable, treating as empty:', error instanceof Error ? error.message : String(error))
      return []
    }
  }

  function writePending(items) {
    const clean = []
    const seen = new Set()
    for (const entry of items) {
      const record = normalizePendingRecord(entry)
      if (!record || seen.has(record.sessionId)) continue
      seen.add(record.sessionId)
      clean.push(record)
    }
    writeJsonAtomic(pendingFile, { version: VERSION, items: clean })
    return clean
  }

  // ----------------------------------------------------------------- trash

  function insideTrash(entryDir) {
    const rel = relative(trashDir, entryDir)
    return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel) && !rel.includes(sep)
  }

  function originalDirForMember(member) {
    const segments = relDirToSegments(member.originalRelDir, member.sessionId)
    if (segments === null) throw codeError('BAD_META', 'invalid original directory')
    const dir = resolve(homeDir, ...segments)
    const rel = relative(sessionsRoot, dir)
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw codeError('BAD_META', 'original directory outside sessions')
    return dir
  }

  function originalDirFor(meta) {
    return originalDirForMember({ sessionId: meta.sessionId, originalRelDir: meta.originalRelDir })
  }

  function readMeta(entryDir) {
    const name = entryDir.split(/[\\/]/).pop()
    try {
      const raw = JSON.parse(readFileSync(join(entryDir, 'meta.json'), 'utf8'))
      const meta = normalizeTrashMeta(raw)
      if (!meta || meta.id !== name) return null
      return meta
    } catch {
      return null
    }
  }

  function writeMeta(entryDir, meta) {
    writeJsonAtomic(join(entryDir, 'meta.json'), meta)
  }

  function dirSize(dir) {
    let total = 0
    let entries
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return 0 }
    for (const entry of entries) {
      const full = join(dir, entry.name)
      try {
        if (entry.isDirectory()) total += dirSize(full)
        else if (entry.isFile()) total += statSync(full).size
      } catch { /* unreadable members do not block the size hint */ }
    }
    return total
  }

  function withPaths(meta, entryDir) {
    const members = meta.members.map((member) => ({
      ...member,
      originalDir: originalDirForMember(member),
      movedDir: join(entryDir, member.sessionId),
    }))
    return {
      ...meta,
      entryDir,
      movedDir: members[0].movedDir,
      originalDir: members[0].originalDir,
      members,
    }
  }

  function membersPresent(meta, entryDir) {
    return meta.members.length > 0 && meta.members.every((member) => exists(join(entryDir, member.sessionId)))
  }

  /** Read the currently trashed entries without modifying the disk. */
  function listTrash() {
    if (!exists(trashDir)) return []
    const result = []
    let entries
    try { entries = readdirSync(trashDir, { withFileTypes: true }) } catch { return [] }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isValidEntryId(entry.name)) continue
      const entryDir = join(trashDir, entry.name)
      const meta = readMeta(entryDir)
      if (!meta || meta.status !== 'trashed') continue
      if (!membersPresent(meta, entryDir)) continue
      try { result.push(withPaths(meta, entryDir)) } catch { /* unsafe metadata is never exposed */ }
    }
    result.sort((left, right) => (right.deletedAt ?? 0) - (left.deletedAt ?? 0))
    return result
  }

  function getEntry(entryId) {
    if (!isValidEntryId(entryId)) return null
    const entryDir = join(trashDir, entryId)
    if (!insideTrash(entryDir)) return null
    const meta = readMeta(entryDir)
    if (!meta || meta.status !== 'trashed') return null
    if (!membersPresent(meta, entryDir)) return null
    try { return withPaths(meta, entryDir) } catch { return null }
  }

  /**
   * Finish interrupted operations detected on disk. `onCleanup(meta)` lets the
   * host retry workspace-registration cleanup for entries already moved.
   */
  async function reconcileTrash({ onCleanup } = {}) {
    if (!exists(trashDir)) return
    let entries
    try { entries = readdirSync(trashDir, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isValidEntryId(entry.name)) continue
      const entryDir = join(trashDir, entry.name)
      let meta = readMeta(entryDir)
      if (!meta || meta.id !== entry.name) continue
      let states
      try {
        states = meta.members.map((member) => ({
          member,
          movedDir: join(entryDir, member.sessionId),
          originalDir: originalDirForMember(member),
        }))
      } catch { continue }
      const movedDirs = states.filter((item) => exists(item.movedDir))
      const originalDirs = states.filter((item) => exists(item.originalDir))
      const moved = movedDirs.length > 0
      const allMoved = movedDirs.length === states.length
      const anyOriginal = originalDirs.length > 0
      const allOriginal = originalDirs.length === states.length
      if (meta.status === 'moving') {
        if (allMoved && !anyOriginal) {
          meta.status = 'trashed'
          if (!Number.isFinite(meta.deletedAt) || meta.deletedAt <= 0) {
            let mtime = 0
            try { mtime = Math.round(Math.max(...movedDirs.map((item) => statSync(item.movedDir).mtimeMs))) } catch { /* use now */ }
            meta.deletedAt = mtime > 0 ? mtime : Date.now()
          }
          meta.sizeBytes = meta.sizeBytes > 0 ? meta.sizeBytes : movedDirs.reduce((sum, item) => sum + dirSize(item.movedDir), 0)
          try { writeMeta(entryDir, meta) } catch (error) { warn('vivace-coda: cannot finish moving journal:', String(error)); continue }
        } else if (!moved && allOriginal) {
          // The rename never happened: drop only the empty staging journal.
          try { rmSync(entryDir, { recursive: true, force: true }) } catch (error) { warn('vivace-coda: cannot clear staging entry:', String(error)) }
          continue
        } else {
          warn(`vivace-coda: trash entry '${meta.id}' is inconsistent; leaving it untouched`)
          continue
        }
      }
      if (meta.status !== 'trashed' || !allMoved) continue
      if (meta.cleanupPending && typeof onCleanup === 'function') {
        try {
          await onCleanup({ ...meta })
          meta.cleanupPending = false
          try { writeMeta(entryDir, meta) } catch (error) { warn('vivace-coda: cannot save cleanup journal:', String(error)) }
        } catch (error) {
          warn(`vivace-coda: registration cleanup for '${meta.sessionId}' still pending:`, error instanceof Error ? error.message : String(error))
        }
      }
    }
  }

  /**
   * Atomically move one persisted session directory into a fresh trash entry.
   * Returns after meta.json says "trashed"; registration cleanup is the host's job.
   */
  function moveToTrash({ sessionId, sourceDir, sources, meta = {} }) {
    if (!isValidSessionId(sessionId)) throw codeError('INVALID_SESSION')
    const requested = Array.isArray(sources) && sources.length > 0 ? sources : [{ sessionId, sourceDir }]
    const seen = new Set()
    const validated = []
    for (const item of requested) {
      if (!item || !isValidSessionId(item.sessionId)) throw codeError('INVALID_SESSION')
      if (seen.has(item.sessionId)) throw codeError('BAD_SESSION_PATH', 'duplicate session member')
      seen.add(item.sessionId)
      if (typeof item.sourceDir !== 'string' || !item.sourceDir) throw codeError('BAD_SESSION_PATH')
      const source = resolve(item.sourceDir)
      let sourceStat
      try { sourceStat = lstatSync(source) } catch { throw codeError('SESSION_DIR_MISSING') }
      if (!sourceStat.isDirectory() || sourceStat.isSymbolicLink()) throw codeError('BAD_SESSION_PATH', 'not a plain session directory')
      const originalRelDir = normalizeOriginalRelDir(relative(homeDir, source).split(sep).join('/'), item.sessionId)
      if (originalRelDir === null) throw codeError('BAD_SESSION_PATH', 'outside DSH_HOME sessions')
      try {
        const realSessions = realpathSync(sessionsRoot)
        const realSource = realpathSync(source)
        const rel = relative(realSessions, realSource)
        if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('real path is outside sessions')
      } catch (error) {
        throw codeError('BAD_SESSION_PATH', error instanceof Error ? error.message : String(error))
      }
      if (exists(join(source, 'session.lock'))) {
        // JSONL uses an OS-level lock without a filesystem footprint; a stray lock
        // file is not expected here, so refuse rather than guess.
        throw codeError('SESSION_BUSY')
      }
      validated.push({ sessionId: item.sessionId, source, originalRelDir })
    }
    const rootIndex = validated.findIndex((member) => member.sessionId === sessionId)
    if (rootIndex < 0) throw codeError('INVALID_SESSION', 'root session missing from sources')
    if (rootIndex > 0) {
      const [root] = validated.splice(rootIndex, 1)
      validated.unshift(root)
    }

    const now = Date.now()
    mkdirSync(trashDir, { recursive: true })
    let entryId
    let entryDir
    for (let attempt = 0; attempt < 8; attempt++) {
      entryId = `${stampOf(now)}-${randomUUID().slice(0, 8)}`
      entryDir = join(trashDir, entryId)
      if (!exists(entryDir)) break
      entryDir = null
    }
    if (!entryDir) throw codeError('TRASH_FULL', 'cannot allocate a trash entry id')
    if (!insideTrash(entryDir)) throw codeError('BAD_TRASH_PATH')
    const members = validated.map((member) => ({ sessionId: member.sessionId, originalRelDir: member.originalRelDir }))
    const record = normalizeTrashMeta({
      version: VERSION,
      id: entryId,
      sessionId,
      members,
      title: normalizeTitle(meta.title),
      originalRelDir: validated[0].originalRelDir,
      workspaceId: meta.workspaceId ?? null,
      workspaceTitle: meta.workspaceTitle ?? '',
      beforeSessionId: meta.beforeSessionId ?? null,
      originalArchived: meta.wasArchived === true,
      originalPinned: meta.wasPinned === true,
      status: 'moving',
      createdAt: now,
      deletedAt: null,
      sizeBytes: validated.reduce((sum, member) => sum + dirSize(member.source), 0),
      cleanupPending: false,
    })
    if (!record) throw codeError('BAD_META')
    mkdirSync(entryDir, { recursive: false })
    try { writeMeta(entryDir, record) } catch (error) {
      try { rmSync(entryDir, { recursive: true, force: true }) } catch { /* best effort */ }
      throw error
    }
    const moved = []
    try {
      for (const member of validated) {
        const dest = join(entryDir, member.sessionId)
        renameSync(member.source, dest)
        moved.push({ source: member.source, dest })
      }
    } catch (error) {
      // Rename is atomic per directory; put back the members already moved.
      for (const item of moved.reverse()) {
        try { renameSync(item.dest, item.source) } catch { /* best effort */ }
      }
      try { rmSync(entryDir, { recursive: true, force: true }) } catch { /* best effort */ }
      throw codeError('MOVE_FAILED', error instanceof Error ? error.message : String(error))
    }
    record.status = 'trashed'
    record.deletedAt = Date.now()
    try { writeMeta(entryDir, record) } catch (error) {
      // The session is safely in the trash; startup reconciliation completes the journal.
      warn('vivace-coda: moved session but could not update meta.json:', String(error))
    }
    return { ...withPaths(record, entryDir), deletedAt: record.deletedAt ?? Date.now() }
  }

  /** Move a trashed entry back to its recorded original path, never overwriting anything. */
  function restoreEntry(entryId) {
    if (!isValidEntryId(entryId)) throw codeError('ENTRY_NOT_FOUND')
    const entry = getEntry(entryId)
    if (!entry) throw codeError('ENTRY_NOT_FOUND')
    if (!insideTrash(entry.entryDir)) throw codeError('BAD_TRASH_PATH')
    for (const member of entry.members) {
      if (exists(member.originalDir)) throw codeError('RESTORE_TARGET_EXISTS')
    }
    const restored = []
    try {
      for (const member of entry.members) {
        mkdirSync(dirname(member.originalDir), { recursive: true })
        renameSync(member.movedDir, member.originalDir)
        restored.push(member)
      }
    } catch (error) {
      for (const member of restored.reverse()) {
        try { renameSync(member.originalDir, member.movedDir) } catch { /* best effort */ }
      }
      throw codeError('RESTORE_MOVE_FAILED', error instanceof Error ? error.message : String(error))
    }
    try {
      rmSync(entry.entryDir, { recursive: true, force: true })
    } catch (error) {
      // The bytes are already back in place; an empty journal directory is harmless.
      warn('vivace-coda: restored session but could not remove trash entry:', String(error))
    }
    return entry
  }

  function purgeEntry(entryId) {
    if (!isValidEntryId(entryId)) throw codeError('ENTRY_NOT_FOUND')
    const entry = getEntry(entryId)
    if (!entry) throw codeError('ENTRY_NOT_FOUND')
    if (!insideTrash(entry.entryDir)) throw codeError('BAD_TRASH_PATH')
    try {
      rmSync(entry.entryDir, { recursive: true, force: true })
    } catch (error) {
      throw codeError('PURGE_FAILED', error instanceof Error ? error.message : String(error))
    }
    if (exists(entry.entryDir)) throw codeError('PURGE_FAILED', 'files remain after deletion')
    return entry
  }

  function emptyTrash() {
    const removed = []
    const failed = []
    for (const entry of listTrash()) {
      try { purgeEntry(entry.id); removed.push(entry.id) } catch (error) {
        failed.push({ id: entry.id, message: error instanceof Error ? error.message : String(error) })
      }
    }
    return { removed, failed }
  }

  /** Delete trash entries whose retention window elapsed. Returns removed ids. */
  function purgeExpired({ days, now = Date.now() }) {
    const safeDays = clampAutoCleanDays(days)
    if (safeDays === null) throw codeError('INVALID_DAYS')
    const removed = []
    const failed = []
    for (const entry of listTrash()) {
      if (!isExpired(entry.deletedAt, now, safeDays)) continue
      try { purgeEntry(entry.id); removed.push(entry.id) } catch (error) {
        failed.push({ id: entry.id, message: error instanceof Error ? error.message : String(error) })
      }
    }
    return { removed, failed, days: safeDays }
  }

  /** Persist the registration-cleanup flag after a move, best effort. */
  function markCleanupPending(entryId, pending) {
    const entry = getEntry(entryId)
    if (!entry) return null
    const meta = normalizeTrashMeta({ ...entry, cleanupPending: pending === true })
    if (!meta) return null
    try { writeMeta(entry.entryDir, meta) } catch (error) {
      warn('vivace-coda: cannot update cleanup flag:', String(error))
    }
    return meta
  }

  return {
    home: homeDir,
    rootDir,
    trashDir,
    sessionsRoot,
    configFile,
    pendingFile,
    readConfig,
    saveConfig,
    readPending,
    writePending,
    listTrash,
    getEntry,
    reconcileTrash,
    moveToTrash,
    restoreEntry,
    purgeEntry,
    emptyTrash,
    purgeExpired,
    markCleanupPending,
    dirSize,
  }
}
