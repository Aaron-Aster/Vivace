/**
 * Vivace Tutti — pure helpers used by the host adapter and its tests.
 * No DSH or Node runtime APIs live here.
 */

export const API_VERSION = 1
export const ROUTE_SESSION_ID_MAX = 200
export const DETAIL_CHARS = 200000
export const COMPACTION_TIMEOUT_MS = 120000

export function codeError(code, detail) {
  const error = new Error(detail ? `${code}: ${detail}` : code)
  error.code = code
  return error
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function extractText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  let out = ''
  for (const block of content) {
    if (!isRecord(block)) continue
    if (block.type === 'text' && typeof block.text === 'string') out += block.text
    else if (block.type === 'image') out += '[图片]'
    else if (block.type === 'file') out += `[文件 ${block.attachment?.name ?? ''}]`
    else if (block.type === 'tool-call') out += `[调用工具 ${block.name ?? ''}]`
  }
  return out
}

/** Normalize one surface event into the little shape the history views need. */
export function extractEventMessage(event) {
  if (!isRecord(event)) return null
  const data = isRecord(event.data) ? event.data : {}
  switch (event.type) {
    case 'user/message':
      return {
        role: 'user',
        kind: typeof (data.source?.kind ?? data.message?.source?.kind) === 'string' ? (data.source?.kind ?? data.message?.source?.kind) : '',
        content: data.content ?? data.message?.content,
      }
    case 'assistant/message':
      return {
        role: 'assistant',
        kind: typeof data.message?.source?.kind === 'string' && data.message.source.kind ? data.message.source.kind : 'model',
        content: data.message?.content,
      }
    case 'tool/result':
      return {
        role: 'tool',
        kind: typeof data.message?.source?.kind === 'string' && data.message.source.kind ? data.message.source.kind : 'tool',
        content: data.message?.content,
      }
    case 'system/message':
      return {
        role: 'system',
        kind: typeof data.message?.source?.kind === 'string' && data.message.source.kind ? data.message.source.kind : 'system-prompt',
        content: data.message?.content,
      }
    default:
      return null
  }
}

/** Full, on-demand view of one message currently on the surface table. */
export function buildMessageDetail(event) {
  if (!isRecord(event)) return null
  const message = extractEventMessage(event)
  if (!message) return null
  const full = extractText(message.content)
  const chars = full.length
  const truncated = chars > DETAIL_CHARS
  return {
    seq: event.seq,
    role: message.role,
    kind: message.kind,
    turn: typeof event.data?.turn === 'number' && Number.isFinite(event.data.turn) ? event.data.turn : null,
    chars,
    text: truncated ? full.slice(0, DETAIL_CHARS) : full,
    truncated,
  }
}

export function formatCompactionResult(result) {
  const blocks = Array.isArray(result?.summary) ? result.summary : []
  let summaryChars = 0
  for (const block of blocks) if (typeof block?.text === 'string') summaryChars += block.text.length
  return {
    compacted: true,
    replaced: Array.isArray(result?.shadowedSeqs) ? result.shadowedSeqs.length : 0,
    shadowedTokens: typeof result?.shadowedTokenCount === 'number' ? result.shadowedTokenCount : 0,
    summaryChars,
  }
}

export function errorChain(error) {
  const chain = []
  let current = error
  for (let depth = 0; depth < 8 && current; depth++) {
    chain.push(current)
    current = current?.cause
  }
  return chain
}

export function classifyCompactionError(error) {
  const chain = errorChain(error)
  const specific = chain.find((entry) => ['cancelled', 'changed', 'summary', 'commit', 'persistence'].includes(entry?.code))
  if (specific) {
    switch (specific.code) {
      case 'cancelled': return codeError('COMPACTION_CANCELLED')
      case 'changed': return codeError('HISTORY_CHANGED')
      case 'commit':
      case 'persistence': return codeError('COMPACTION_SAVE_FAILED')
      case 'summary': {
        const detail = chain.find((entry) => entry?.code === 'MAX_TOKENS')?.code
          ?? chain.find((entry) => typeof entry?.code === 'string' && entry.code !== 'summary' && entry.code !== 'busy')?.code
          ?? ''
        return codeError('COMPACTION_SUMMARY_FAILED', detail ? String(detail).slice(0, 80) : '')
      }
      default: break
    }
  }
  if (error?.code === 'busy') return codeError('SESSION_BUSY')
  const detail = error instanceof Error ? error.message : String(error)
  return codeError('COMPACTION_FAILED', detail.slice(0, 160))
}

export function responseJson(envelope, result) {
  return Response.json(
    { type: 'server-response', rpcId: envelope.rpcId, result },
    { headers: { 'cache-control': 'no-store' } },
  )
}

export function validateRouteEnvelope(method, envelope) {
  return Boolean(envelope && typeof envelope === 'object'
    && envelope.type === 'client-request' && typeof envelope.rpcId === 'string' && envelope.rpcId
    && envelope.method === method)
}

export function routeErrorCode(error, fallback = 'VIVACE_FAILED') {
  return typeof error?.code === 'string' && error.code ? error.code : fallback
}
