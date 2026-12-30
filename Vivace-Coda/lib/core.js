/**
 * Vivace Coda — shared pure helpers.
 * No DSH imports and no filesystem access so every rule can be unit-tested.
 */

export const VERSION = 1
export const DAY_MS = 24 * 60 * 60 * 1000
export const DEFAULT_AUTO_CLEAN_DAYS = 7
export const MIN_AUTO_CLEAN_DAYS = 1
export const MAX_AUTO_CLEAN_DAYS = 30
export const MAX_TITLE = 200

const SESSION_ID_RE = /^session-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ENTRY_ID_RE = /^[0-9]{8}T[0-9]{6}-[0-9a-f]{8}$/
const CONTROL_RE = /[\u0000-\u001f\u007f]/g

export function isValidSessionId(value) {
  return typeof value === 'string' && SESSION_ID_RE.test(value)
}

export function isValidEntryId(value) {
  return typeof value === 'string' && ENTRY_ID_RE.test(value)
}

/** Keep a display title only: trim, drop control characters, bound the length. */
export function normalizeTitle(value) {
  if (typeof value !== 'string') return ''
  return value.replace(CONTROL_RE, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE)
}

/**
 * Clamp a user-entered retention period.
 * Empty / non-numeric / non-finite input is invalid (returns null); otherwise
 * round to the nearest integer and clamp to 1..30.
 */
export function clampAutoCleanDays(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null
  const n = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isFinite(n)) return null
  return Math.min(MAX_AUTO_CLEAN_DAYS, Math.max(MIN_AUTO_CLEAN_DAYS, Math.round(n)))
}

/** Build the durable config shape from whatever was on disk (defaults are safe, auto clean off). */
export function normalizeConfig(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const days = clampAutoCleanDays(source.autoCleanDays)
  return {
    version: VERSION,
    autoCleanEnabled: source.autoCleanEnabled === true,
    autoCleanDays: days === null ? DEFAULT_AUTO_CLEAN_DAYS : days,
  }
}

/** Validate a requested config update; returns null when the days value is unusable. */
export function normalizeConfigUpdate(current, input) {
  const base = normalizeConfig(current)
  if (!input || typeof input !== 'object') return null
  const enabled = typeof input.autoCleanEnabled === 'boolean' ? input.autoCleanEnabled : base.autoCleanEnabled
  let days = base.autoCleanDays
  if (Object.prototype.hasOwnProperty.call(input, 'autoCleanDays')) {
    const clamped = clampAutoCleanDays(input.autoCleanDays)
    if (clamped === null) return null
    days = clamped
  }
  return { version: VERSION, autoCleanEnabled: enabled, autoCleanDays: days }
}

/** Normalize a stored relative session directory to forward slashes; null when unsafe or misplaced. */
export function normalizeOriginalRelDir(value, sessionId) {
  if (typeof value !== 'string' || !isValidSessionId(sessionId)) return null
  const normalized = value.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '')
  if (!normalized || normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) return null
  const parts = normalized.split('/')
  if (parts.length < 3) return null
  if (parts[0] !== 'sessions') return null
  if (parts.some((part) => part === '' || part === '.' || part === '..' || part.includes(':'))) return null
  if (parts[parts.length - 1] !== sessionId) return null
  return normalized
}

export function relDirToSegments(relDir, sessionId) {
  const normalized = normalizeOriginalRelDir(relDir, sessionId)
  return normalized === null ? null : normalized.split('/')
}

export function normalizePendingRecord(raw) {
  if (!raw || typeof raw !== 'object' || !isValidSessionId(raw.sessionId)) return null
  const requestedAt = Number.isFinite(raw.requestedAt) ? Math.floor(raw.requestedAt) : Date.now()
  const workspaceId = typeof raw.workspaceId === 'string' && raw.workspaceId.length > 0 && raw.workspaceId.length <= 128
    ? raw.workspaceId : null
  const beforeSessionId = isValidSessionId(raw.beforeSessionId) ? raw.beforeSessionId : null
  const members = []
  if (Array.isArray(raw.members)) {
    for (const id of raw.members) {
      if (isValidSessionId(id) && !members.includes(id)) members.push(id)
    }
  }
  if (!members.includes(raw.sessionId)) members.unshift(raw.sessionId)
  return {
    sessionId: raw.sessionId,
    members,
    title: normalizeTitle(raw.title),
    requestedAt,
    autoArchived: raw.autoArchived === true,
    wasArchived: raw.wasArchived === true,
    wasPinned: raw.wasPinned === true,
    workspaceId,
    workspaceTitle: normalizeTitle(raw.workspaceTitle),
    beforeSessionId,
  }
}

/** Validate a trash meta.json object and return a clean copy, or null when malformed. */
export function normalizeTrashMeta(raw) {
  if (!raw || typeof raw !== 'object') return null
  if (raw.version !== VERSION) return null
  if (!isValidSessionId(raw.sessionId) || !isValidEntryId(raw.id)) return null
  const originalRelDir = normalizeOriginalRelDir(raw.originalRelDir, raw.sessionId)
  if (originalRelDir === null) return null
  if (raw.status !== 'moving' && raw.status !== 'trashed') return null
  const createdAt = Number.isFinite(raw.createdAt) ? Math.floor(raw.createdAt) : 0
  const deletedAt = Number.isFinite(raw.deletedAt) ? Math.floor(raw.deletedAt) : null
  const sizeBytes = Number.isFinite(raw.sizeBytes) && raw.sizeBytes >= 0 ? Math.floor(raw.sizeBytes) : 0
  const members = []
  if (Array.isArray(raw.members)) {
    for (const item of raw.members) {
      if (!item || typeof item !== 'object' || !isValidSessionId(item.sessionId)) continue
      const rel = normalizeOriginalRelDir(item.originalRelDir, item.sessionId)
      if (rel === null || members.some((member) => member.sessionId === item.sessionId)) continue
      members.push({ sessionId: item.sessionId, originalRelDir: rel })
    }
  }
  if (!members.some((member) => member.sessionId === raw.sessionId)) {
    members.unshift({ sessionId: raw.sessionId, originalRelDir })
  }
  return {
    version: VERSION,
    id: raw.id,
    sessionId: raw.sessionId,
    members,
    title: normalizeTitle(raw.title),
    originalRelDir,
    workspaceId: typeof raw.workspaceId === 'string' && raw.workspaceId.length > 0 && raw.workspaceId.length <= 128 ? raw.workspaceId : null,
    workspaceTitle: normalizeTitle(raw.workspaceTitle),
    beforeSessionId: isValidSessionId(raw.beforeSessionId) ? raw.beforeSessionId : null,
    originalArchived: raw.originalArchived === true,
    originalPinned: raw.originalPinned === true,
    status: raw.status,
    createdAt,
    deletedAt,
    sizeBytes,
    cleanupPending: raw.cleanupPending === true,
  }
}

export function formatBytes(bytes) {
  const n = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

export function isExpired(deletedAt, now, days) {
  if (!Number.isFinite(deletedAt) || deletedAt <= 0) return false
  const safeDays = clampAutoCleanDays(days)
  if (safeDays === null) return false
  return now - deletedAt >= safeDays * DAY_MS
}

export function codeError(code, detail) {
  const error = new Error(detail ? `${code}: ${detail}` : code)
  error.code = code
  return error
}
