window.__ModuleLoader__.load({
  id: 'dsh-vivace-prelude',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const KINDS = ['rule', 'fact', 'task', 'turn', 'note']
    const CARD_WIDTH = 264
    const LIMITS = { title: 200, body: 200000, cards: 500, zoomMin: 0.4, zoomMax: 1.8, viewOffset: 6000 }
    const DEFAULT_VIEW = { x: 24, y: 24, zoom: 1 }
    const COMPACTION = { keepTurnsMin: 1, keepTurnsMax: 20, keepTurnsDefault: 2 }
    const GRID_STEP = 24
    const GRID_MARGIN = 48

    const STRINGS = {
      zh: {
        tab: '注入', open: '打开本会话注入', title: 'Vivace Prelude', subtitle: '本会话注入',
        loading: '正在读取…', loadFailed: '读取失败', retry: '重试', noSession: '没有可用的会话',
        saveSaving: '保存中…', saveSaved: '已保存', saveError: '保存失败',
        newCard: '新建记忆块', resetView: '复位视图', emptyTitle: '还没有记忆块', emptyHint: '新建一个记忆块，或右键画布空白处新建；已有记忆块可以拖到右侧注入。',
        kindNames: { rule: '规则', fact: '事实', task: '任务', turn: '轮次', note: '笔记' },
        injectPanel: '本会话注入', injectHint: '拖入即在本会话生效，每轮随系统提示发送；拖动或 ↑↓ 排序，顺序即注入顺序', injectHintHot: '松开鼠标，加入本会话注入',
        injectEmpty: '把记忆块拖到这里，本会话每轮都会带上它', injectEmptyHot: '松开鼠标即可注入', injectedBadge: '已注入', countUnit: '项',
        actInject: '注入', actEject: '取消注入', actEdit: '编辑', actRemove: '删除', ejectTitle: '移出注入', removeInject: '移出注入', dropRemove: '松开移出注入',
        moveUp: '上移', moveDown: '下移', viewPreview: '查看当前预览',
        historyTitle: '历史压缩', refresh: '刷新', refreshing: '读取中…', compress: '压缩历史', compressing: '正在压缩…',
        historyHint: '摘要由当前会话模型生成。点「压缩历史」会先安排，在你下次在这里发消息前执行：较早的历史压成摘要，最近几轮原样保留。', historyEmpty: '当前没有可压缩的较早历史。',
        historyBusy: '会话正在运行，请等本轮结束后再安排压缩。', historyUnavailable: '当前会话未在运行，无法读取历史。',
        historySummary: '将压缩较早的 {compact} 条消息，保留最近 {keepTurns} 轮（{keep} 条）。',
        tagKeep: '保留', tagCompact: '将压缩', previewMore: '仅显示最近 {shown} 条，共 {total} 条',
        keepLabel: '保留最近', keepUnit: '轮', keepAria: '保留最近几轮（1 到 20）', scheduledBtn: '已安排', cancelSchedule: '取消安排',
        statusScheduled: '已安排：下次在这里发送消息时，会先压缩较早的历史，保留最近 {n} 轮。',
        statusScheduledBusy: '正在按「保留最近 {n} 轮」压缩较早的历史…',
        historyOpenHint: '点击查看完整内容', historyDialogTitle: '历史内容', historyDialogLoading: '正在读取完整内容…',
        historyDialogReadOnly: '只读 · 原文仍保留在会话日志里', historyNonText: '（非文本内容）', historyTruncated: '内容较长，仅显示前 {n} 字。',
        historyTurn: '第 {n} 轮',
        roleUser: '你', roleAssistant: '助手', roleTool: '工具', roleSystem: '系统', roleContext: '上下文', roleSummary: '摘要', nonText: '（非文本内容）',
        statusCompacted: '已压缩：较早的 {replaced} 条消息已替换为摘要（摘要约 {chars} 字）。', statusNothing: '没有可压缩的较早历史。',
        editorNew: '新建记忆块', editorEdit: '编辑记忆块', fieldTitle: '标题', fieldBody: '正文', fieldKind: '类型',
        titlePlaceholder: '给这个记忆块起个名字', bodyPlaceholder: '写下需要记住的内容…', cancel: '取消', save: '保存', saving: '保存中…',
        deleteCard: '删除记忆块', close: '关闭', titleRequired: '请填写标题', bodyRequired: '请填写正文', chars: '共 {n} 字',
        confirmTitle: '删除记忆块', confirmDelete: '删除后不可恢复。确定要删除「{title}」吗？',
        confirmDeleteInjected: '删除后不可恢复。该记忆块已在本会话注入，删除后会同时移出注入。确定删除「{title}」吗？',
        confirmDeleteBtn: '删除', deleting: '删除中…', dismiss: '关闭提示',
        zoomIn: '放大', zoomOut: '缩小', worldLabel: '记忆块画布',
        errGeneric: '操作失败，请重试。',
        errStateReadOnly: '状态文件无法读取，已停止写入。请退出 DSH，检查或恢复状态文件后重试。',
        errStateWrite: '状态保存失败，请检查磁盘空间或文件权限后重试。',
        errSessionGone: '当前会话未在运行，请稍后重试。',
        errCompactionUnavailable: '当前 DSH 未提供历史压缩能力。',
        errBusy: '会话正在运行，请等本轮结束后再压缩。',
        errCancelled: '压缩已取消。',
        errChanged: '会话历史在压缩期间发生了变化，请刷新预览后重试。',
        errSaveCompact: '摘要已生成，但保存压缩结果失败，请稍后重试。',
        errSummary: '生成摘要失败，请检查当前会话的模型和网络后重试。',
        errTimeout: '压缩超时，请稍后重试。',
        errCompactGeneric: '压缩失败，请稍后重试。',
        errAlreadyScheduled: '已经安排了一次压缩，请先等它执行，或取消安排。',
        errMessageGone: '这条消息已不在当前历史里，可能刚被压缩，请刷新后重试。',
        errTitleRequired: '请填写标题。', errBodyRequired: '请填写正文。', errTooMany: '记忆块数量已达上限（500 个）。',
        errCardGone: '这个记忆块已不存在，请关闭面板后重新打开。', errOrderChanged: '注入顺序发生了变化，请重新打开面板后再试。',
        errInvalidInput: '输入不合法，请检查后重试。', errUnknownAction: '未知操作，请重新打开面板后再试。', errInvalidSession: '当前会话无效。',
      },
      en: {
        tab: 'Inject', open: 'Open session injection', title: 'Vivace Prelude', subtitle: 'Session injection',
        loading: 'Loading…', loadFailed: 'Could not load', retry: 'Retry', noSession: 'No active session',
        saveSaving: 'Saving…', saveSaved: 'Saved', saveError: 'Save failed',
        newCard: 'New memory block', resetView: 'Reset view', emptyTitle: 'No memory blocks yet', emptyHint: 'Create a memory block, or right-click an empty spot on the canvas; drag an existing block into the panel on the right to inject it.',
        kindNames: { rule: 'Rule', fact: 'Fact', task: 'Task', turn: 'Turn', note: 'Note' },
        injectPanel: 'Injected in this session', injectHint: 'Drag a block here to make it active in this session. It is sent with every turn; drag or use ↑↓ to set injection order.', injectHintHot: 'Release to add to this session',
        injectEmpty: 'Drag a memory block here to include it in every turn of this session', injectEmptyHot: 'Release to inject', injectedBadge: 'Injected', countUnit: 'items',
        actInject: 'Inject', actEject: 'Uninject', actEdit: 'Edit', actRemove: 'Delete', ejectTitle: 'Remove from injection', removeInject: 'Remove from injection', dropRemove: 'Release to remove from injection',
        moveUp: 'Move up', moveDown: 'Move down', viewPreview: 'View current preview',
        historyTitle: 'History compaction', refresh: 'Refresh', refreshing: 'Loading…', compress: 'Compact history', compressing: 'Compacting…',
        historyHint: 'The summary is generated by the current session model. Pressing “Compact history” schedules it for just before your next message here: earlier history becomes a summary and the latest few turns stay verbatim.', historyEmpty: 'There is no earlier history to compact right now.',
        historyBusy: 'The session is running. Try again after this turn finishes.', historyUnavailable: 'This session is not running, so its history cannot be read.',
        historySummary: 'Earlier {compact} messages will be summarized; the latest {keepTurns} turns ({keep} messages) stay verbatim.',
        tagKeep: 'Keep', tagCompact: 'Compact', previewMore: 'Showing the latest {shown} of {total} messages',
        keepLabel: 'Keep last', keepUnit: 'turns', keepAria: 'How many recent turns to keep (1 to 20)', scheduledBtn: 'Scheduled', cancelSchedule: 'Cancel',
        statusScheduled: 'Scheduled: just before your next message here, earlier history will be compacted down to the latest {n} turns.',
        statusScheduledBusy: 'Compacting earlier history down to the latest {n} turns…',
        historyOpenHint: 'Click to view the full content', historyDialogTitle: 'History message', historyDialogLoading: 'Loading full content…',
        historyDialogReadOnly: 'Read-only · the original stays in the session log', historyNonText: '(non-text message)', historyTruncated: 'This message is long; showing the first {n} characters.',
        historyTurn: 'Turn {n}',
        roleUser: 'You', roleAssistant: 'Assistant', roleTool: 'Tool', roleSystem: 'System', roleContext: 'Context', roleSummary: 'Summary', nonText: '(non-text message)',
        statusCompacted: 'Compacted: {replaced} earlier messages were replaced by a summary ({chars} characters).', statusNothing: 'There is no earlier history to compact.',
        editorNew: 'New memory block', editorEdit: 'Edit memory block', fieldTitle: 'Title', fieldBody: 'Body', fieldKind: 'Type',
        titlePlaceholder: 'Name this memory block', bodyPlaceholder: 'Write down what needs to be remembered…', cancel: 'Cancel', save: 'Save', saving: 'Saving…',
        deleteCard: 'Delete block', close: 'Close', titleRequired: 'Enter a title', bodyRequired: 'Enter a body', chars: '{n} characters',
        confirmTitle: 'Delete memory block', confirmDelete: 'This cannot be undone. Delete “{title}”?',
        confirmDeleteInjected: 'This cannot be undone. The block is currently injected in this session and will be removed from injection too. Delete “{title}”?',
        confirmDeleteBtn: 'Delete', deleting: 'Deleting…', dismiss: 'Dismiss',
        zoomIn: 'Zoom in', zoomOut: 'Zoom out', worldLabel: 'Memory block canvas',
        errGeneric: 'Something went wrong. Try again.',
        errStateReadOnly: 'The state file could not be read, so saving is disabled. Close DSH, check or restore the state file, then restart.',
        errStateWrite: 'Could not save the state. Check disk space and file permissions, then try again.',
        errSessionGone: 'This session is not running. Try again shortly.',
        errCompactionUnavailable: 'History compaction is not available in this DSH runtime.',
        errBusy: 'The session is running. Try again after this turn finishes.',
        errCancelled: 'Compaction was cancelled.',
        errChanged: 'The history changed during compaction. Refresh the preview and try again.',
        errSaveCompact: 'The summary was generated but could not be saved. Try again shortly.',
        errSummary: 'Could not generate a summary. Check the current session model and network, then try again.',
        errTimeout: 'Compaction timed out. Try again shortly.',
        errCompactGeneric: 'Compaction failed. Try again shortly.',
        errAlreadyScheduled: 'A compaction is already scheduled. Wait for it to run or cancel it first.',
        errMessageGone: 'This message is no longer in the current history (it may just have been compacted). Refresh and try again.',
        errTitleRequired: 'Enter a title.', errBodyRequired: 'Enter a body.', errTooMany: 'The limit of 500 memory blocks is reached.',
        errCardGone: 'This memory block no longer exists. Close and reopen the panel.', errOrderChanged: 'Injection order changed. Reopen the panel and try again.',
        errInvalidInput: 'Invalid input. Check it and try again.', errUnknownAction: 'Unknown action. Reopen the panel and try again.', errInvalidSession: 'This session is invalid.',
      },
    }

    function fmtText(template, vars) {
      return String(template).replace(/\{(\w+)\}/g, (_, key) => (vars && Object.hasOwn(vars, key) ? String(vars[key]) : ''))
    }

    function dictFor(ctx) {
      try {
        const active = String(ctx.locale.active() || 'zh')
        return active.toLowerCase().startsWith('zh') ? STRINGS.zh : STRINGS.en
      } catch {
        return STRINGS.zh
      }
    }

    function friendlyError(raw, t) {
      const message = raw instanceof Error ? raw.message : String(raw ?? '')
      const at = message.indexOf(':')
      const code = at > 0 ? message.slice(0, at) : message
      const detail = at > 0 ? message.slice(at + 1).trim() : ''
      switch (code) {
        case 'STATE_READ_ONLY': return t.errStateReadOnly
        case 'STATE_WRITE_FAILED': return t.errStateWrite
        case 'STATE_FILE_CHANGED': return t.errStateReadOnly
        case 'SESSION_NOT_LIVE': return t.errSessionGone
        case 'COMPACTION_UNAVAILABLE': return t.errCompactionUnavailable
        case 'SESSION_BUSY': return t.errBusy
        case 'COMPACTION_CANCELLED': return t.errCancelled
        case 'HISTORY_CHANGED': return t.errChanged
        case 'COMPACTION_SAVE_FAILED': return t.errSaveCompact
        case 'COMPACTION_SUMMARY_FAILED': return detail ? `${t.errSummary} (${detail})` : t.errSummary
        case 'COMPACTION_TIMEOUT': return t.errTimeout
        case 'COMPACTION_FAILED': return detail ? `${t.errCompactGeneric} (${detail})` : t.errCompactGeneric
        case 'COMPACTION_PENDING': return t.errAlreadyScheduled
        case 'MESSAGE_NOT_FOUND': return t.errMessageGone
        case 'TITLE_REQUIRED': return t.errTitleRequired
        case 'BODY_REQUIRED': return t.errBodyRequired
        case 'INVALID_KIND': return t.errInvalidInput
        case 'INVALID_POSITION': case 'INVALID_VIEW': case 'INVALID_ORDER': return t.errInvalidInput
        case 'TOO_MANY_CARDS': return t.errTooMany
        case 'CARD_NOT_FOUND': return t.errCardGone
        case 'INJECTION_CHANGED': return t.errOrderChanged
        case 'UNKNOWN_ACTION': return t.errUnknownAction
        case 'INVALID_SESSION': case 'INVALID_ARGUMENT': return t.errInvalidSession
        default: return message || t.errGeneric
      }
    }

    async function call(ctx, method, payload, signal) {
      return ctx.rpc.call(method, payload, signal)
    }

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value))
    }

    function clampCardPoint(x, y) {
      return { x: clamp(Number.isFinite(x) ? x : 56, 0, 4000 - CARD_WIDTH), y: clamp(Number.isFinite(y) ? y : 56, 0, 3000 - 96) }
    }

    function inRect(rect, x, y) {
      return Boolean(rect) && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    }

    function roleLabel(t, item) {
      if (!item) return ''
      if (item.role === 'assistant') return t.roleAssistant
      if (item.role === 'tool') return t.roleTool
      if (item.role === 'system') return t.roleSystem
      if (item.role === 'user') {
        const kind = String(item.kind || '')
        if (kind && kind !== 'user') return /compact/i.test(kind) ? t.roleSummary : t.roleContext
        return t.roleUser
      }
      return item.role || ''
    }

    // The dotted grid sits on its own GPU layer. Because the pattern repeats,
    // panning only shifts that layer by (offset modulo tile); no repaint.
    function gridTransform(view) {
      const tile = GRID_STEP * view.zoom
      const wrap = (value) => ((value + GRID_MARGIN) % tile + tile) % tile
      return { tile, x: wrap(view.x), y: wrap(view.y) }
    }

    // ------------------------------------------------------------ window store
    let uiState = { open: false, sessionId: null }
    let pendingWrites = Promise.resolve()
    const uiListeners = new Set()
    function emitUi() { for (const listener of uiListeners) listener() }
    const ui = {
      get: () => uiState,
      subscribe(listener) { uiListeners.add(listener); return () => uiListeners.delete(listener) },
      open(sessionId) { uiState = { open: true, sessionId }; emitUi() },
      follow(sessionId) { if (uiState.sessionId === sessionId) return; uiState = { ...uiState, sessionId }; emitUi() },
      close() { uiState = { ...uiState, open: false }; emitUi() },
    }
    function useUi() { return React.useSyncExternalStore(ui.subscribe, ui.get, ui.get) }

    function followWorkspace(ctx) {
      return ctx.selection.subscribe((sessionId) => ui.follow(sessionId))
    }

    // ---------------------------------------------------------------- visuals
    // Vivace series mark: two stacked memory cards reading as one eighth note.
    // Each instance gets its own gradient ids so multiple marks can share a page.
    let iconSeq = 0
    const NoteIcon = React.memo(function NoteIcon({ size = 16 }) {
      const uid = React.useRef(0)
      if (!uid.current) uid.current = ++iconSeq
      const id = `vp-ni-${uid.current}`
      return h('svg', { viewBox: '0 0 36 36', width: size, height: size, 'aria-hidden': true, className: 'vp-note-icon', fill: 'none' },
        h('defs', null,
          h('linearGradient', { id: `${id}-warm`, gradientUnits: 'userSpaceOnUse', x1: 6, y1: 18, x2: 21, y2: 29 },
            h('stop', { offset: 0, stopColor: '#FFB36B' }), h('stop', { offset: 1, stopColor: '#FF6D82' })),
          h('linearGradient', { id: `${id}-cool`, gradientUnits: 'userSpaceOnUse', x1: 12, y1: 18, x2: 28, y2: 30 },
            h('stop', { offset: 0, stopColor: '#8B9AFF' }), h('stop', { offset: 0.55, stopColor: '#6373FF' }), h('stop', { offset: 1, stopColor: '#5546DB' })),
          h('linearGradient', { id: `${id}-stem`, gradientUnits: 'userSpaceOnUse', x1: 25, y1: 6, x2: 33, y2: 17 },
            h('stop', { offset: 0, stopColor: '#A07BFF' }), h('stop', { offset: 0.55, stopColor: '#7A6BFF' }), h('stop', { offset: 1, stopColor: '#5B6BFF' }))),
        h('g', { transform: 'rotate(-13 13.6 23)' },
          h('rect', { x: 5.6, y: 17.8, width: 16.4, height: 10.6, rx: 3.4, fill: `url(#${id}-warm)` }),
          h('rect', { x: 7.5, y: 20.3, width: 2, height: 5.6, rx: 1, fill: '#FFE2A8', opacity: 0.85 }),
          h('path', { d: 'M11.6 20.5h7.2', stroke: '#FFFFFF', strokeOpacity: 0.45, strokeWidth: 1.2, strokeLinecap: 'round' })),
        h('path', { d: 'M25.2 22.5V7.6', stroke: `url(#${id}-stem)`, strokeWidth: 2.7, strokeLinecap: 'round' }),
        h('path', { d: 'M25.2 6.9C29.2 7.1 32.3 9.5 32.5 14.2C30.8 11.9 28.4 10.8 25.2 11V6.9Z', fill: `url(#${id}-stem)` }),
        h('g', { transform: 'rotate(7 19.2 23.5)' },
          h('rect', { x: 11.2, y: 18, width: 16.4, height: 11, rx: 3.5, fill: `url(#${id}-cool)` }),
          h('rect', { x: 13, y: 20.5, width: 2.1, height: 6, rx: 1.05, fill: '#5CE3C7' }),
          h('path', { d: 'M16.9 20.9h7.2', stroke: '#FFFFFF', strokeOpacity: 0.72, strokeWidth: 1.35, strokeLinecap: 'round' }),
          h('path', { d: 'M16.9 24.1h4.4', stroke: '#FFFFFF', strokeOpacity: 0.38, strokeWidth: 1.15, strokeLinecap: 'round' })))
    })

    function KindDot({ kind }) {
      return h('span', { className: `vp-kind-dot vp-kind-${kind}`, 'aria-hidden': true })
    }

    function Trigger({ ctx, sessionId }) {
      const t = dictFor(ctx)
      const current = ctx.selection.current() ?? sessionId ?? null
      return h('button', {
        type: 'button', className: 'vp-trigger', title: t.open, disabled: !current,
        onClick: () => ui.open(ctx.selection.current() ?? sessionId ?? null),
      }, h(NoteIcon, { size: 19 }), h('span', null, t.tab))
    }

    function BlockDialog({ t, block, injected, paused, onClose, onSave, onDelete }) {
      const editing = Boolean(block)
      const [title, setTitle] = React.useState(block?.title ?? '')
      const [body, setBody] = React.useState(block?.body ?? '')
      const [kind, setKind] = React.useState(block?.kind ?? 'rule')
      const [error, setError] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const titleRef = React.useRef(null)
      const busyRef = React.useRef(false)
      const pausedRef = React.useRef(Boolean(paused))
      busyRef.current = busy
      pausedRef.current = Boolean(paused)
      React.useEffect(() => {
        titleRef.current?.focus()
        const onKey = (event) => {
          if (event.key === 'Escape' && !busyRef.current && !pausedRef.current) {
            event.stopImmediatePropagation()
            onClose()
          }
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [onClose])
      const submit = async () => {
        if (busy) return
        const nextTitle = title.replace(/\s+/g, ' ').trim()
        if (!nextTitle) { setError(t.titleRequired); titleRef.current?.focus(); return }
        if (!body.trim()) { setError(t.bodyRequired); return }
        setBusy(true); setError(null)
        try {
          await onSave({ title: nextTitle, body, kind })
        } catch (err) {
          setError(friendlyError(err instanceof Error ? err.message : err, t))
          setBusy(false)
        }
      }
      const onKeyDown = (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void submit() }
      }
      return h('div', {
        className: 'vp-modal-layer', onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() },
      }, h('div', {
        className: 'vp-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'vp-editor-title', onKeyDown,
      },
      h('div', { className: 'vp-modal-head' },
        h('h3', { id: 'vp-editor-title', className: 'vp-modal-title' }, editing ? t.editorEdit : t.editorNew),
        h('button', { type: 'button', className: 'vp-icon-btn vp-modal-close', onClick: () => { if (!busy) onClose() }, 'aria-label': t.close, title: t.close }, '×')),
      h('div', { className: 'vp-modal-body' },
        h('label', { className: 'vp-field' },
          h('span', { className: 'vp-field-label' }, t.fieldTitle),
          h('input', {
            ref: titleRef, className: 'vp-input', type: 'text', value: title, maxLength: LIMITS.title, placeholder: t.titlePlaceholder,
            onChange: (event) => setTitle(event.target.value), disabled: busy, autoComplete: 'off', spellCheck: false,
          })),
        h('div', { className: 'vp-field' },
          h('span', { className: 'vp-field-label', id: 'vp-kind-label' }, t.fieldKind),
          h('div', { className: 'vp-kind-row', role: 'radiogroup', 'aria-labelledby': 'vp-kind-label' },
            KINDS.map((value) => h('button', {
              key: value, type: 'button', role: 'radio', 'aria-checked': kind === value, disabled: busy,
              className: `vp-kind-chip vp-kind-${value}${kind === value ? ' vp-kind-on' : ''}`,
              onClick: () => setKind(value),
            }, h(KindDot, { kind: value }), h('span', null, t.kindNames[value]))))),
        h('label', { className: 'vp-field vp-field-grow' },
          h('span', { className: 'vp-field-label' }, t.fieldBody),
          h('textarea', {
            className: 'vp-textarea', value: body, maxLength: LIMITS.body, placeholder: t.bodyPlaceholder, disabled: busy,
            onChange: (event) => setBody(event.target.value), spellCheck: false,
          }),
          h('span', { className: 'vp-char-count' }, fmtText(t.chars, { n: body.length.toLocaleString('en-US') }))),
        error ? h('p', { className: 'vp-form-error', role: 'alert' }, error) : null),
      h('div', { className: 'vp-modal-foot' },
        editing ? h('button', {
          type: 'button', className: 'vp-btn vp-btn-danger', disabled: busy, onClick: () => onDelete(block),
        }, t.deleteCard) : null,
        h('span', { className: 'vp-flex-space' }),
        h('button', { type: 'button', className: 'vp-btn vp-btn-ghost', disabled: busy, onClick: onClose }, t.cancel),
        h('button', { type: 'button', className: 'vp-btn vp-btn-primary', disabled: busy, onClick: () => void submit() }, busy ? t.saving : t.save))))
    }

    function ConfirmDialog({ t, title, message, busy, error, onCancel, onConfirm }) {
      const cancelRef = React.useRef(null)
      const busyRef = React.useRef(busy)
      busyRef.current = busy
      React.useEffect(() => {
        cancelRef.current?.focus()
        const onKey = (event) => {
          if (event.key === 'Escape' && !busyRef.current) {
            event.stopImmediatePropagation()
            onCancel()
          }
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [onCancel])
      return h('div', {
        className: 'vp-modal-layer', onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onCancel() },
      }, h('div', { className: 'vp-modal vp-confirm', role: 'alertdialog', 'aria-modal': true, 'aria-labelledby': 'vp-confirm-title' },
        h('div', { className: 'vp-modal-head' },
          h('h3', { id: 'vp-confirm-title', className: 'vp-modal-title' }, title),
          h('button', { type: 'button', className: 'vp-icon-btn vp-modal-close', disabled: busy, onClick: onCancel, 'aria-label': t.close }, '×')),
        h('div', { className: 'vp-modal-body' },
          h('p', { className: 'vp-confirm-text' }, message),
          error ? h('p', { className: 'vp-form-error', role: 'alert' }, error) : null),
        h('div', { className: 'vp-modal-foot' },
          h('span', { className: 'vp-flex-space' }),
          h('button', { ref: cancelRef, type: 'button', className: 'vp-btn vp-btn-ghost', disabled: busy, onClick: onCancel }, t.cancel),
          h('button', { type: 'button', className: 'vp-btn vp-btn-danger-solid', disabled: busy, onClick: onConfirm }, busy ? t.deleting : t.confirmDeleteBtn))))
    }

    function HistoryDialog({ t, state, onClose, onRetry }) {
      const closeRef = React.useRef(null)
      const onCloseRef = React.useRef(onClose)
      onCloseRef.current = onClose
      React.useEffect(() => {
        closeRef.current?.focus()
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopImmediatePropagation()
            onCloseRef.current()
          }
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [])
      const item = state.item
      const detail = state.detail
      return h('div', {
        className: 'vp-modal-layer', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() },
      }, h('div', { className: 'vp-modal vp-history-modal', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'vp-history-title' },
        h('div', { className: 'vp-modal-head' },
          h('h3', { id: 'vp-history-title', className: 'vp-modal-title' }, t.historyDialogTitle),
          h('button', { ref: closeRef, type: 'button', className: 'vp-icon-btn vp-modal-close', onClick: onClose, 'aria-label': t.close, title: t.close }, '×')),
        h('div', { className: 'vp-history-body' },
          h('div', { className: 'vp-history-meta' },
            h('span', { className: 'vp-history-role' }, roleLabel(t, detail ?? item)),
            (detail ?? item)?.turn !== null && (detail ?? item)?.turn !== undefined ? h('span', { className: 'vp-history-chip' }, fmtText(t.historyTurn, { n: (detail ?? item).turn })) : null,
            item?.status ? h('span', { className: `vp-hist-tag vp-tag-${item.status}` }, item.status === 'compact' ? t.tagCompact : t.tagKeep) : null,
            detail ? h('span', { className: 'vp-history-chars' }, fmtText(t.chars, { n: detail.chars.toLocaleString('en-US') })) : null),
          detail
            ? h('div', { className: 'vp-history-content', tabIndex: 0 },
              detail.text || t.historyNonText,
              detail.truncated ? h('span', { className: 'vp-history-truncated' }, fmtText(t.historyTruncated, { n: detail.text.length.toLocaleString('en-US') })) : null)
            : state.error
              ? h('div', { className: 'vp-history-fallback', role: 'alert' },
                h('p', { className: 'vp-form-error' }, state.error),
                h('button', { type: 'button', className: 'vp-btn vp-btn-ghost', onClick: onRetry }, t.retry))
              : h('div', { className: 'vp-history-fallback vp-state-soft' },
                h('span', { className: 'vp-spinner', 'aria-hidden': true }), h('span', null, t.historyDialogLoading))),
        h('div', { className: 'vp-modal-foot' },
          h('span', { className: 'vp-history-note' }, t.historyDialogReadOnly),
          h('span', { className: 'vp-flex-space' }),
          h('button', { type: 'button', className: 'vp-btn vp-btn-ghost', onClick: onClose }, t.close))))
    }

    // ------------------------------------------------------------- main window
    function Window({ ctx }) {
      const { open, sessionId } = useUi()
      const [pos, setPos] = React.useState(null)
      const [maximized, setMaximized] = React.useState(false)
      if (!open) return null
      return h(SessionWindow, {
        key: sessionId ?? '', ctx, sessionId, pos, setPos, maximized, setMaximized,
      })
    }

    function SessionWindow({ ctx, sessionId, pos, setPos, maximized, setMaximized }) {
      const t = dictFor(ctx)
      const [phase, setPhase] = React.useState('loading')
      const [loadError, setLoadError] = React.useState(null)
      const [data, setData] = React.useState(null)
      const [view, setViewState] = React.useState(DEFAULT_VIEW)
      const [savePhase, setSavePhase] = React.useState('idle')
      const [notice, setNotice] = React.useState(null)
      const [expanded, setExpanded] = React.useState(null)
      const [editor, setEditor] = React.useState(null)
      const [confirm, setConfirm] = React.useState(null)
      const [confirmError, setConfirmError] = React.useState(null)
      const [deleteBusy, setDeleteBusy] = React.useState(false)
      const [drag, setDrag] = React.useState(null)
      const [injDrag, setInjDrag] = React.useState(null)
      const [panning, setPanning] = React.useState(false)
      const [preview, setPreview] = React.useState({ loading: false, error: null, data: null })
      const [compactBusy, setCompactBusy] = React.useState(false)
      const [compactNotice, setCompactNotice] = React.useState(null)
      const [ackPendingAt, setAckPendingAt] = React.useState(0)
      const [keepTurnsText, setKeepTurnsText] = React.useState(String(COMPACTION.keepTurnsDefault))
      const [history, setHistory] = React.useState(null)

      const mounted = React.useRef(false)
      const winRef = React.useRef(null)
      const viewportRef = React.useRef(null)
      const worldRef = React.useRef(null)
      const gridRef = React.useRef(null)
      const injectRef = React.useRef(null)
      const injectListRef = React.useRef(null)
      const histRef = React.useRef(null)
      const viewRef = React.useRef(view)
      const viewTimerRef = React.useRef(null)
      const viewDirtyRef = React.useRef(false)
      const wheelRafRef = React.useRef(0)
      const wheelPendingRef = React.useRef(null)
      const dragRef = React.useRef(null)
      const injDragRef = React.useRef(null)
      const panRef = React.useRef(null)
      const headerDragRef = React.useRef(null)
      const compactBusyRef = React.useRef(false)
      const interactionRef = React.useRef(false)
      const keepTurnsRef = React.useRef(COMPACTION.keepTurnsDefault)
      const savedKeepTurnsRef = React.useRef(null)
      const keepPreviewTimerRef = React.useRef(null)
      const historyReqRef = React.useRef(0)
      const previewReqRef = React.useRef(0)

      React.useEffect(() => {
        mounted.current = true
        return () => {
          mounted.current = false
          if (injDragRef.current?.raf) cancelAnimationFrame(injDragRef.current.raf)
          if (wheelRafRef.current) { cancelAnimationFrame(wheelRafRef.current); wheelRafRef.current = 0 }
          wheelPendingRef.current = null
          if (keepPreviewTimerRef.current) { clearTimeout(keepPreviewTimerRef.current); keepPreviewTimerRef.current = null }
          if (viewTimerRef.current) { clearTimeout(viewTimerRef.current); viewTimerRef.current = null }
          interactionRef.current = false
          if (viewDirtyRef.current && sessionId) {
            const latest = { ...viewRef.current }
            pendingWrites = pendingWrites.then(() => call(ctx, 'vivace-prelude.mutate', {
              sessionId, action: 'setView', x: latest.x, y: latest.y, zoom: latest.zoom,
            })).then(() => {}, () => {})
          }
        }
      }, [ctx, sessionId])

      const applyMutation = React.useCallback((payload, options = {}) => {
        const apply = options.apply !== false
        setSavePhase('saving')
        const request = pendingWrites.then(() => call(ctx, 'vivace-prelude.mutate', { sessionId, ...payload }))
        pendingWrites = request.then(() => {}, () => {})
        return request.then((value) => {
          if (mounted.current) {
            if (apply) setData(value)
            setSavePhase('saved')
          }
          return value
        }, (error) => {
          if (mounted.current) {
            setSavePhase('error')
            setNotice({ kind: 'error', text: friendlyError(error.message, t) })
          }
          throw error
        })
      }, [ctx, sessionId, t])

      const applyView = React.useCallback((next, immediate = false) => {
        viewRef.current = next
        setViewState(next)
        viewDirtyRef.current = true
        if (viewTimerRef.current) { clearTimeout(viewTimerRef.current); viewTimerRef.current = null }
        const flush = () => {
          viewTimerRef.current = null
          if (!viewDirtyRef.current) return
          viewDirtyRef.current = false
          const latest = viewRef.current
          void applyMutation({ action: 'setView', x: latest.x, y: latest.y, zoom: latest.zoom }, { apply: false }).catch(() => {})
        }
        if (immediate) flush()
        else viewTimerRef.current = setTimeout(flush, 350)
      }, [applyMutation])

      const flushView = React.useCallback(() => {
        if (viewTimerRef.current) { clearTimeout(viewTimerRef.current); viewTimerRef.current = null }
        if (!viewDirtyRef.current) return
        viewDirtyRef.current = false
        const latest = viewRef.current
        void applyMutation({ action: 'setView', x: latest.x, y: latest.y, zoom: latest.zoom }, { apply: false }).catch(() => {})
      }, [applyMutation])

      const loadPreview = React.useCallback(async (options = {}) => {
        if (!sessionId) return
        const silent = options.silent === true
        const keepTurns = options.keepTurns ?? keepTurnsRef.current
        const requestId = ++previewReqRef.current
        if (!silent) setPreview((old) => ({ ...old, loading: true, error: null }))
        try {
          const value = await call(ctx, 'vivace-prelude.preview', { sessionId, keepTurns })
          if (!mounted.current || requestId !== previewReqRef.current) return
          setPreview((old) => {
            // Silent polling should not re-render the panel when nothing changed.
            if (silent && old.data && old.error === null && old.loading === false
              && old.data.revision === value.revision && old.data.keepTurns === value.keepTurns
              && old.data.canCompact === value.canCompact && old.data.total === value.total
              && old.data.compacting === value.compacting && old.data.kept === value.kept
              && old.data.busy === value.busy && old.data.available === value.available
              && JSON.stringify(old.data.pending) === JSON.stringify(value.pending)) return old
            return { loading: false, error: null, data: value }
          })
        } catch (error) {
          if (!mounted.current || requestId !== previewReqRef.current) return
          if (silent) return
          setPreview({ loading: false, error: friendlyError(error.message, t), data: null })
        }
      }, [ctx, sessionId, t])

      const loadState = React.useCallback(async () => {
        if (!sessionId) { setPhase('no-session'); return }
        setPhase('loading'); setLoadError(null)
        try {
          await pendingWrites
          if (!mounted.current) return
          const value = await call(ctx, 'vivace-prelude.state', { sessionId })
          if (!mounted.current) return
          setData(value)
          const storedKeepTurns = typeof value.keepTurns === 'number' && Number.isFinite(value.keepTurns)
            ? clamp(Math.round(value.keepTurns), COMPACTION.keepTurnsMin, COMPACTION.keepTurnsMax)
            : COMPACTION.keepTurnsDefault
          keepTurnsRef.current = storedKeepTurns
          savedKeepTurnsRef.current = storedKeepTurns
          setKeepTurnsText(String(storedKeepTurns))
          const initial = value.view ?? DEFAULT_VIEW
          viewRef.current = initial
          setViewState(initial)
          setSavePhase('saved')
          setPhase('ready')
        } catch (error) {
          if (!mounted.current) return
          setLoadError(friendlyError(error.message, t))
          setPhase('error')
        }
      }, [ctx, sessionId, t])

      React.useEffect(() => { void loadState() }, [loadState])
      // Wait until state has restored saved keepTurns before the first preview
      // request, otherwise the panel briefly shows the default-2 preview.
      React.useEffect(() => {
        if (phase === 'ready') void loadPreview()
      }, [phase, loadPreview])

      // A scheduled compaction owns the retention number until it runs or is cancelled.
      const pendingPhase = preview.data?.pending?.phase ?? null
      const pendingKeep = preview.data?.pending?.keepTurns ?? null
      const pendingRequestedAt = preview.data?.pending?.requestedAt ?? 0
      React.useEffect(() => {
        if ((pendingPhase === 'scheduled' || pendingPhase === 'running') && pendingKeep !== null) {
          keepTurnsRef.current = pendingKeep
          setKeepTurnsText(String(pendingKeep))
        }
      }, [pendingPhase, pendingKeep, pendingRequestedAt])

      // Keep the preview truthful while the panel stays open: the session may
      // finish a running turn or grow new history. Silent refreshes never flash
      // the loading state; the server still rejects compaction on a changed surface.
      React.useEffect(() => {
        if (phase !== 'ready' || !sessionId) return undefined
        let stopped = false
        const tick = () => {
          if (stopped || compactBusyRef.current || interactionRef.current) return
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          void loadPreview({ silent: true })
        }
        const timer = setInterval(tick, 3000)
        window.addEventListener('focus', tick)
        return () => {
          stopped = true
          clearInterval(timer)
          window.removeEventListener('focus', tick)
        }
      }, [phase, sessionId, loadPreview])

      // wheel: plain scroll pans, Ctrl/⌘ + wheel or pinch zooms around the pointer.
      React.useEffect(() => {
        const el = viewportRef.current
        if (!el) return undefined
        const onWheel = (event) => {
          if (!event.ctrlKey && !event.metaKey && event.target.closest('.vp-card-body')) return
          const current = wheelPendingRef.current ?? viewRef.current
          const rect = el.getBoundingClientRect()
          let next
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault()
            const factor = Math.exp(-event.deltaY * 0.0015)
            const zoom = clamp(current.zoom * factor, LIMITS.zoomMin, LIMITS.zoomMax)
            if (zoom === current.zoom) return
            const cx = event.clientX - rect.left
            const cy = event.clientY - rect.top
            next = {
              x: cx - (cx - current.x) * (zoom / current.zoom),
              y: cy - (cy - current.y) * (zoom / current.zoom),
              zoom,
            }
          } else {
            event.preventDefault()
            next = { ...current, x: current.x - event.deltaX, y: current.y - event.deltaY }
          }
          wheelPendingRef.current = next
          if (wheelRafRef.current) return
          wheelRafRef.current = requestAnimationFrame(() => {
            wheelRafRef.current = 0
            const painted = wheelPendingRef.current
            wheelPendingRef.current = null
            if (painted) applyView(painted)
          })
        }
        el.addEventListener('wheel', onWheel, { passive: false })
        return () => {
          el.removeEventListener('wheel', onWheel)
          if (wheelRafRef.current) { cancelAnimationFrame(wheelRafRef.current); wheelRafRef.current = 0 }
          wheelPendingRef.current = null
        }
      }, [applyView, phase])

      React.useEffect(() => {
        const el = histRef.current
        if (el) el.scrollTop = el.scrollHeight
      }, [preview.data])

      // header window drag: paint the position straight to the DOM, commit once on release
      const onHeaderPointerDown = (event) => {
        if (maximized) return
        if (event.button !== 0 || event.target.closest('button')) return
        const el = winRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        headerDragRef.current = {
          pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top,
          width: rect.width, height: rect.height, el, next: null,
        }
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      const onHeaderPointerMove = (event) => {
        const info = headerDragRef.current
        if (!info || info.pointerId !== event.pointerId) return
        const left = clamp(info.left + event.clientX - info.x, 8, Math.max(8, window.innerWidth - info.width - 8))
        const top = clamp(info.top + event.clientY - info.y, 8, Math.max(8, window.innerHeight - info.height - 8))
        info.next = { left, top }
        info.el.style.left = `${left}px`
        info.el.style.top = `${top}px`
        info.el.style.right = 'auto'
        info.el.style.transform = 'none'
      }
      const onHeaderPointerUp = (event) => {
        const info = headerDragRef.current
        if (!info) return
        headerDragRef.current = null
        try { event.currentTarget.releasePointerCapture(info.pointerId) } catch { /* ignore */ }
        if (info.next) setPos(info.next)
      }

      // Direct-to-DOM view painting for panning: the dotted grid and the card
      // world are separate GPU layers, so each move only writes two transforms.
      const paintViewDom = (next) => {
        const world = worldRef.current
        if (world) world.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.zoom})`
        const grid = gridRef.current
        if (grid) {
          const g = gridTransform(next)
          const tile = `${g.tile}px ${g.tile}px`
          if (grid.dataset.vpTiling !== tile) { grid.style.backgroundSize = tile; grid.dataset.vpTiling = tile }
          grid.style.transform = `translate(${g.x}px, ${g.y}px)`
        }
      }

      const settleCard = (el, from, to, duration) => {
        if (!el) return
        if (typeof el.animate !== 'function') { el.style.transform = ''; return }
        try {
          const animation = el.animate([{ transform: from }, { transform: to }], {
            duration, easing: 'cubic-bezier(.2,.8,.2,1)',
          })
          const clear = () => { el.style.transform = '' }
          animation.onfinish = clear
          animation.oncancel = clear
        } catch {
          el.style.transform = ''
        }
      }

      // canvas panning on blank space: direct transform writes, commit once on release
      const onViewportPointerDown = (event) => {
        if (event.button !== 0) return
        if (event.target.closest('[data-vp-card], button, input, textarea, .vp-floating')) return
        panRef.current = {
          pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
          view: viewRef.current, moved: false,
        }
        interactionRef.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      const onViewportPointerMove = (event) => {
        const pan = panRef.current
        if (!pan || pan.pointerId !== event.pointerId) return
        const dx = event.clientX - pan.startX
        const dy = event.clientY - pan.startY
        if (!pan.moved) {
          if (dx * dx + dy * dy < 4) return
          pan.moved = true
          setPanning(true)
        }
        const next = { x: pan.view.x + dx, y: pan.view.y + dy, zoom: pan.view.zoom }
        viewRef.current = next
        paintViewDom(next)
      }
      const onViewportPointerUp = (event) => {
        const pan = panRef.current
        if (!pan || pan.pointerId !== event.pointerId) return
        panRef.current = null
        interactionRef.current = false
        setPanning(false)
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* ignore */ }
        const dx = event.clientX - pan.startX
        const dy = event.clientY - pan.startY
        const moved = pan.moved || dx * dx + dy * dy >= 4
        if (moved) {
          const finalView = { x: pan.view.x + dx, y: pan.view.y + dy, zoom: pan.view.zoom }
          viewRef.current = finalView
          setViewState(finalView)
          viewDirtyRef.current = true
          flushView()
        } else {
          viewRef.current = pan.view
          paintViewDom(pan.view)
        }
      }
      const onViewportPointerCancel = () => {
        const pan = panRef.current
        if (!pan) return
        panRef.current = null
        interactionRef.current = false
        setPanning(false)
        viewRef.current = pan.view
        paintViewDom(pan.view)
      }
      const onViewportLostPointerCapture = (event) => {
        const pan = panRef.current
        if (pan && pan.pointerId === event.pointerId) onViewportPointerCancel()
      }

      const onCardPointerDown = (event, card) => {
        if (event.button !== 0 || event.target.closest('button')) return
        if (event.target.closest('.vp-card-body') && event.currentTarget.classList.contains('vp-card-expanded')) return
        const el = event.currentTarget
        if (typeof el.getAnimations === 'function') {
          for (const animation of el.getAnimations()) animation.cancel()
        }
        const injectEl = injectRef.current
        dragRef.current = {
          id: card.id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
          originX: card.x, originY: card.y, moved: false, over: false, tilt: 0, dx: 0, dy: 0,
          el, injectRect: injectEl ? injectEl.getBoundingClientRect() : null,
        }
        interactionRef.current = true
        el.setPointerCapture(event.pointerId)
      }
      const onCardPointerMove = (event) => {
        const info = dragRef.current
        if (!info || info.pointerId !== event.pointerId) return
        const dx = event.clientX - info.startX
        const dy = event.clientY - info.startY
        if (!info.moved) {
          if (dx * dx + dy * dy < 9) return
          info.moved = true
          setDrag({ id: info.id, overInjection: false })
        }
        info.dx = dx
        info.dy = dy
        // Tilt follows horizontal displacement only, so it never jitters with
        // per-event velocity noise. The pointer still maps 1:1 to the card.
        const tilt = clamp(dx * 0.0024, -1.8, 1.8)
        info.tilt = tilt
        info.el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.03) rotate(${tilt}deg)`
        const overInjection = inRect(info.injectRect, event.clientX, event.clientY)
        if (overInjection !== info.over) {
          info.over = overInjection
          setDrag((previous) => (previous && previous.id === info.id ? { ...previous, overInjection } : previous))
        }
      }
      const onCardPointerUp = (event, card) => {
        const info = dragRef.current
        if (!info || info.pointerId !== event.pointerId) return
        dragRef.current = null
        interactionRef.current = false
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* ignore */ }
        setDrag(null)
        const dx = event.clientX - info.startX
        const dy = event.clientY - info.startY
        const moved = info.moved || dx * dx + dy * dy >= 9
        if (!moved) {
          info.el.style.transform = ''
          setExpanded((current) => current === card.id ? null : card.id)
          return
        }
        const tilt = clamp(dx * 0.0024, -1.8, 1.8)
        const overInjection = inRect(info.injectRect, event.clientX, event.clientY)
        const identity = 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)'
        if (overInjection) {
          settleCard(info.el, `translate3d(${dx}px, ${dy}px, 0) scale(1.03) rotate(${tilt}deg)`, identity, 180)
          void applyMutation({ action: 'inject', id: card.id }).catch(() => {})
          return
        }
        const zoom = viewRef.current.zoom
        const point = clampCardPoint(info.originX + dx / zoom, info.originY + dy / zoom)
        const residualX = (info.originX + dx / zoom - point.x) * zoom
        const residualY = (info.originY + dy / zoom - point.y) * zoom
        const from = `translate3d(${residualX}px, ${residualY}px, 0) scale(1.03) rotate(${tilt}deg)`
        info.el.style.transform = from
        const previous = data
        setData((old) => (old ? { ...old, cards: old.cards.map((item) => item.id === card.id ? { ...item, x: point.x, y: point.y } : item) } : old))
        settleCard(info.el, from, identity, 190)
        if (point.x !== card.x || point.y !== card.y) {
          void applyMutation({ action: 'setCardPosition', id: card.id, x: point.x, y: point.y }).catch(() => {
            if (mounted.current) setData(previous)
          })
        }
      }
      const onCardPointerCancel = () => {
        const info = dragRef.current
        dragRef.current = null
        interactionRef.current = false
        setDrag(null)
        if (!info?.el) return
        if (info.moved) {
          settleCard(info.el, `translate3d(${info.dx}px, ${info.dy}px, 0) scale(1.03) rotate(${info.tilt}deg)`, 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', 160)
        } else {
          info.el.style.transform = ''
        }
      }
      const onCardLostPointerCapture = (event) => {
        const info = dragRef.current
        if (info && info.pointerId === event.pointerId) onCardPointerCancel()
      }

      // injection rows: reorder inside the list, or drag onto the canvas to eject.
      const rowDragPoint = (info, clientX, clientY) => {
        const overCanvas = inRect(info.viewRect, clientX, clientY)
        let nextIndex = 0
        for (const row of info.rows) {
          if (row.id === info.id) continue
          if (clientY > row.top + row.height / 2) nextIndex++
        }
        return { overCanvas, nextIndex }
      }
      const onRowPointerDown = (event, id, index) => {
        if (event.button !== 0 || event.target.closest('button')) return
        const list = injectListRef.current
        // Row geometry cannot change mid-drag, so measure once instead of per move.
        const rows = list ? [...list.querySelectorAll('[data-vp-inj-id]')].map((row) => {
          const rect = row.getBoundingClientRect()
          return { id: row.dataset.vpInjId, top: rect.top, height: rect.height }
        }) : []
        const viewRect = viewportRef.current ? viewportRef.current.getBoundingClientRect() : null
        injDragRef.current = {
          id, index, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
          targetX: event.clientX, targetY: event.clientY, moved: false, raf: 0, rows, viewRect,
        }
        interactionRef.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      const onRowPointerMove = (event) => {
        const info = injDragRef.current
        if (!info || info.pointerId !== event.pointerId) return
        const dx = event.clientX - info.startX
        const dy = event.clientY - info.startY
        if (!info.moved) {
          if (dx * dx + dy * dy < 16) return
          info.moved = true
        }
        info.targetX = event.clientX
        info.targetY = event.clientY
        if (info.raf) return
        info.raf = requestAnimationFrame(() => {
          info.raf = 0
          if (injDragRef.current !== info) return
          const point = rowDragPoint(info, info.targetX, info.targetY)
          const next = { id: info.id, index: point.nextIndex, originIndex: info.index, overCanvas: point.overCanvas, x: info.targetX, y: info.targetY }
          setInjDrag(next)
        })
      }
      const onRowPointerUp = (event) => {
        const info = injDragRef.current
        if (!info || info.pointerId !== event.pointerId) return
        injDragRef.current = null
        interactionRef.current = false
        if (info.raf) cancelAnimationFrame(info.raf)
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* ignore */ }
        setInjDrag(null)
        const dx = event.clientX - info.startX
        const dy = event.clientY - info.startY
        if ((!info.moved && dx * dx + dy * dy < 16) || !data) return
        // Decide from the release point, not from the last painted frame.
        const point = rowDragPoint(info, event.clientX, event.clientY)
        const finalPos = { index: point.nextIndex, overCanvas: point.overCanvas }
        if (finalPos.overCanvas) {
          void applyMutation({ action: 'eject', id: info.id }).catch(() => {})
          return
        }
        if (finalPos.index !== info.index) {
          const order = data.injected.filter((id) => id !== info.id)
          order.splice(clamp(finalPos.index, 0, order.length), 0, info.id)
          void applyMutation({ action: 'reorderInjection', ids: order }).catch(() => {})
        }
      }
      const onRowPointerCancel = () => {
        const info = injDragRef.current
        injDragRef.current = null
        interactionRef.current = false
        if (info?.raf) cancelAnimationFrame(info.raf)
        setInjDrag(null)
      }
      const onRowLostPointerCapture = (event) => {
        const info = injDragRef.current
        if (info && info.pointerId === event.pointerId) onRowPointerCancel()
      }

      const zoomAroundCenter = (factor) => {
        const el = viewportRef.current
        const current = viewRef.current
        const zoom = clamp(current.zoom * factor, LIMITS.zoomMin, LIMITS.zoomMax)
        if (zoom === current.zoom) return
        const rect = el ? el.getBoundingClientRect() : { width: 600, height: 400 }
        const cx = rect.width / 2
        const cy = rect.height / 2
        applyView({ x: cx - (cx - current.x) * (zoom / current.zoom), y: cy - (cy - current.y) * (zoom / current.zoom), zoom }, true)
      }

      const resetView = () => { applyView({ ...DEFAULT_VIEW }, true) }

      const openCreate = (at = null) => {
        setEditor({ mode: 'create', block: null, at: at && Number.isFinite(at.x) && Number.isFinite(at.y) ? at : null })
      }
      const openEdit = (card) => { setEditor({ mode: 'edit', block: card }) }
      const askDelete = (id) => { setConfirmError(null); setConfirm({ id }) }
      const openHistory = (item) => {
        const token = ++historyReqRef.current
        setHistory({ item, loading: true, error: null, detail: null })
        void call(ctx, 'vivace-prelude.message', { sessionId, seq: item.seq }).then((detail) => {
          if (!mounted.current || historyReqRef.current !== token) return
          setHistory((prev) => (prev && prev.item === item ? { ...prev, loading: false, error: null, detail } : prev))
        }, (error) => {
          if (!mounted.current || historyReqRef.current !== token) return
          setHistory((prev) => (prev && prev.item === item ? { ...prev, loading: false, error: friendlyError(error.message, t), detail: null } : prev))
        })
      }
      const closeHistory = React.useCallback(() => { historyReqRef.current++; setHistory(null) }, [])

      const onViewportContextMenu = (event) => {
        if (phase !== 'ready' || !data) return
        if (event.target.closest('[data-vp-card], button, input, textarea, .vp-floating')) return
        const el = viewportRef.current
        if (!el) return
        event.preventDefault()
        event.stopPropagation()
        const rect = el.getBoundingClientRect()
        const current = viewRef.current
        openCreate({
          x: (event.clientX - rect.left - current.x) / current.zoom,
          y: (event.clientY - rect.top - current.y) / current.zoom,
        })
      }

      const saveEditor = async (fields) => {
        if (editor?.mode === 'create') {
          const oldIds = new Set((data?.cards ?? []).map((card) => card.id))
          let value
          if (editor.at) {
            // Right-click creation: the new card's top-left corner lands where the canvas was clicked.
            value = await applyMutation({ action: 'createCard', ...fields, x: editor.at.x, y: editor.at.y })
          } else {
            const rect = viewportRef.current?.getBoundingClientRect()
            const current = viewRef.current
            const visible = rect ? {
              left: -current.x / current.zoom,
              top: -current.y / current.zoom,
              right: (rect.width - current.x) / current.zoom,
              bottom: (rect.height - current.y) / current.zoom,
            } : null
            value = await applyMutation({ action: 'createCard', ...fields, visible })
          }
          const created = value.cards.find((card) => !oldIds.has(card.id))
          setExpanded(created ? created.id : null)
        } else if (editor?.block) {
          await applyMutation({ action: 'updateCard', id: editor.block.id, ...fields })
        }
        setEditor(null)
      }

      const confirmDelete = async () => {
        if (!confirm || deleteBusy) return
        setDeleteBusy(true)
        setConfirmError(null)
        try {
          await applyMutation({ action: 'deleteCard', id: confirm.id })
          if (expanded === confirm.id) setExpanded(null)
          if (editor?.block?.id === confirm.id) setEditor(null)
          setConfirm(null)
        } catch (error) {
          if (mounted.current) setConfirmError(friendlyError(error.message, t))
        } finally {
          if (mounted.current) setDeleteBusy(false)
        }
      }

      const runCompact = async () => {
        if (compactBusy || !preview.data?.canCompact) return
        const revision = preview.data?.revision
        if (typeof revision !== 'string') {
          setCompactNotice({ kind: 'error', text: t.errChanged })
          return
        }
        const keep = keepTurnsRef.current
        setCompactBusy(true); compactBusyRef.current = true
        setCompactNotice(null)
        try {
          const value = await call(ctx, 'vivace-prelude.compact', { sessionId, revision, keepTurns: keep })
          if (!mounted.current) return
          if (!value?.scheduled) setCompactNotice({ kind: 'info', text: t.statusNothing })
          await loadPreview({ silent: true, keepTurns: keep })
        } catch (error) {
          if (!mounted.current) return
          setCompactNotice({ kind: 'error', text: friendlyError(error.message, t) })
          await loadPreview({ silent: true })
        } finally {
          compactBusyRef.current = false
          if (mounted.current) setCompactBusy(false)
        }
      }

      const cancelSchedule = async () => {
        if (compactBusy) return
        setCompactBusy(true); compactBusyRef.current = true
        setCompactNotice(null)
        try {
          await call(ctx, 'vivace-prelude.cancelCompact', { sessionId })
          if (!mounted.current) return
          await loadPreview({ silent: true })
        } catch (error) {
          if (mounted.current) setCompactNotice({ kind: 'error', text: friendlyError(error.message, t) })
        } finally {
          compactBusyRef.current = false
          if (mounted.current) setCompactBusy(false)
        }
      }

      const onKeepTurnsChange = (event) => {
        const raw = String(event.target.value || '').trim()
        setKeepTurnsText(raw)
        if (!/^\d{1,2}$/.test(raw)) return
        const parsed = Number(raw)
        if (!Number.isSafeInteger(parsed) || parsed < 1) return
        const next = clamp(parsed, COMPACTION.keepTurnsMin, COMPACTION.keepTurnsMax)
        if (next === keepTurnsRef.current) return
        keepTurnsRef.current = next
        if (savedKeepTurnsRef.current !== next) {
          savedKeepTurnsRef.current = next
          void applyMutation({ action: 'setKeepTurns', keepTurns: next }, { apply: false }).catch(() => {
            if (savedKeepTurnsRef.current === next) savedKeepTurnsRef.current = null
          })
        }
        if (keepPreviewTimerRef.current) clearTimeout(keepPreviewTimerRef.current)
        keepPreviewTimerRef.current = setTimeout(() => {
          keepPreviewTimerRef.current = null
          void loadPreview({ silent: true, keepTurns: next })
        }, 180)
      }
      const onKeepTurnsBlur = () => { setKeepTurnsText(String(keepTurnsRef.current)) }

      const viewCurrentPreview = () => {
        const finishedAt = preview.data?.pending?.finishedAt
        if (finishedAt) setAckPendingAt(finishedAt)
        setCompactNotice(null)
        void loadPreview()
      }

      const moveInjection = (id, delta) => {
        if (!data) return
        const order = [...data.injected]
        const from = order.indexOf(id)
        const to = from + delta
        if (from < 0 || to < 0 || to >= order.length) return
        ;[order[from], order[to]] = [order[to], order[from]]
        setData((previous) => (previous ? { ...previous, injected: order } : previous))
        void applyMutation({ action: 'reorderInjection', ids: order }).catch(() => {
          void call(ctx, 'vivace-prelude.state', { sessionId }).then((value) => {
            if (mounted.current) setData(value)
          }).catch(() => {})
        })
      }

      const closeWindow = () => { ui.close() }

      const injected = data?.injected ?? []
      const injectedSet = new Set(injected)
      const byId = new Map((data?.cards ?? []).map((card) => [card.id, card]))
      const saveLabel = savePhase === 'saving' ? t.saveSaving : savePhase === 'saved' ? t.saveSaved : savePhase === 'error' ? t.saveError : ''
      const draggingRow = injDrag && data ? byId.get(injDrag.id) : null
      const pendingInfo = preview.data?.pending ?? null
      const pendingActive = Boolean(pendingInfo && (pendingInfo.phase === 'scheduled' || pendingInfo.phase === 'running'))
      const pendingFresh = Boolean(pendingInfo && (pendingInfo.phase === 'done' || pendingInfo.phase === 'error')
        && pendingInfo.finishedAt && pendingInfo.finishedAt !== ackPendingAt)
      const grid = gridTransform(view)
      const worldStyle = { transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }

      let body
      if (phase === 'loading') {
        body = h('div', { className: 'vp-state' }, h('span', { className: 'vp-spinner', 'aria-hidden': true }), h('span', null, t.loading))
      } else if (phase === 'no-session') {
        body = h('div', { className: 'vp-state vp-state-soft' }, h(NoteIcon, { size: 30 }), h('span', null, t.noSession))
      } else if (phase === 'error') {
        body = h('div', { className: 'vp-state vp-state-error', role: 'alert' },
          h('strong', null, t.loadFailed), h('span', { className: 'vp-state-detail' }, loadError),
          h('button', { type: 'button', className: 'vp-btn vp-btn-ghost', onClick: () => { void loadState(); void loadPreview() } }, t.retry))
      } else {
        const cards = data?.cards ?? []
        const previewData = preview.data
        const hidePreviewList = Boolean(pendingFresh && pendingInfo.phase === 'done' && pendingInfo.result?.compacted)
        let histStatus = ''
        if (preview.loading && !previewData) histStatus = t.refreshing
        else if (previewData && !previewData.available) histStatus = t.historyUnavailable
        else if (previewData?.busy) histStatus = pendingInfo?.phase === 'running' ? fmtText(t.statusScheduledBusy, { n: pendingInfo.keepTurns }) : t.historyBusy
        else if (previewData && previewData.compacting === 0) histStatus = t.historyEmpty
        let histNotice = compactNotice
        if (!histNotice && pendingFresh && pendingInfo.phase === 'error') {
          histNotice = { kind: 'error', text: friendlyError(pendingInfo.error, t) }
        } else if (!histNotice && pendingFresh && pendingInfo.phase === 'done') {
          histNotice = pendingInfo.result?.compacted
            ? { kind: 'ok', text: fmtText(t.statusCompacted, { replaced: pendingInfo.result.replaced, chars: pendingInfo.result.summaryChars }) }
            : { kind: 'info', text: t.statusNothing }
        } else if (!histNotice && pendingInfo?.phase === 'scheduled') {
          histNotice = { kind: 'info', text: fmtText(t.statusScheduled, { n: pendingInfo.keepTurns }) }
        }
        const showList = !hidePreviewList && previewData?.available && previewData.items.length > 0
        let histMeta = ''
        if (showList && previewData.compacting > 0) {
          histMeta = fmtText(t.historySummary, { compact: previewData.compacting, keep: previewData.kept, keepTurns: previewData.keepTurns ?? keepTurnsRef.current })
          if (previewData.total > previewData.items.length) histMeta += ' · ' + fmtText(t.previewMore, { shown: previewData.items.length, total: previewData.total })
        }
        const compactDisabled = compactBusy || preview.loading || !previewData?.canCompact || pendingActive
        const scheduleRunning = compactBusy || pendingInfo?.phase === 'running'
        const compressLabel = pendingInfo?.phase === 'scheduled' ? t.scheduledBtn : scheduleRunning ? t.compressing : t.compress

        body = h(React.Fragment, null,
          notice ? h('div', { className: 'vp-notice vp-notice-error', role: 'alert' },
            h('span', null, notice.text),
            h('button', { type: 'button', className: 'vp-notice-close', 'aria-label': t.dismiss, title: t.dismiss, onClick: () => setNotice(null) }, '×')) : null,
          h('div', { className: 'vp-body' },
            h('div', { className: 'vp-canvas-wrap' },
              // canvas
              h('div', {
                ref: viewportRef, className: 'vp-viewport' + (panning ? ' vp-panning' : ''),
                onPointerDown: onViewportPointerDown, onPointerMove: onViewportPointerMove,
                onPointerUp: onViewportPointerUp, onPointerCancel: onViewportPointerCancel, onLostPointerCapture: onViewportLostPointerCapture,
                onContextMenu: onViewportContextMenu,
              },
              h('div', {
                ref: gridRef, className: 'vp-grid', 'aria-hidden': true,
                style: { backgroundSize: `${grid.tile}px ${grid.tile}px`, transform: `translate(${grid.x}px, ${grid.y}px)` },
              }),
              h('div', { ref: worldRef, className: 'vp-world', style: worldStyle, role: 'region', 'aria-label': t.worldLabel },
                cards.map((card) => {
                  const isInjected = injectedSet.has(card.id)
                  const isExpanded = expanded === card.id
                  return h('div', {
                    key: card.id, 'data-vp-card': '1', 'data-vp-card-id': card.id,
                    className: `vp-card vp-kind-${card.kind}${isExpanded ? ' vp-card-expanded' : ''}${drag && drag.id === card.id ? ' vp-card-dragging' : ''}`,
                    style: { left: `${card.x}px`, top: `${card.y}px` },
                    onPointerDown: (event) => onCardPointerDown(event, card),
                    onPointerMove: onCardPointerMove, onPointerUp: (event) => onCardPointerUp(event, card), onPointerCancel: onCardPointerCancel,
                    onLostPointerCapture: onCardLostPointerCapture,
                  },
                  h('div', { className: 'vp-card-stripe', 'aria-hidden': true }),
                  h('div', { className: 'vp-card-main' },
                    h('div', { className: 'vp-card-head' },
                      h('span', { className: 'vp-card-kind' }, h(KindDot, { kind: card.kind }), t.kindNames[card.kind]),
                      isInjected ? h('span', { className: 'vp-card-badge' }, t.injectedBadge) : null,
                      h('span', { className: 'vp-card-actions' },
                        h('button', {
                          type: 'button', className: 'vp-mini' + (isInjected ? ' vp-mini-eject' : ''), title: isInjected ? t.actEject : t.actInject,
                          'aria-pressed': isInjected,
                          onClick: () => { void applyMutation({ action: isInjected ? 'eject' : 'inject', id: card.id }).catch(() => {}) },
                        }, isInjected ? t.actEject : t.actInject),
                        h('button', {
                          type: 'button', className: 'vp-mini', title: t.actEdit,
                          onClick: () => openEdit(card),
                        }, t.actEdit),
                        h('button', {
                          type: 'button', className: 'vp-mini vp-mini-danger', title: t.actRemove, 'aria-label': t.actRemove,
                          onClick: () => askDelete(card.id),
                        }, '×'))),
                    h('div', { className: 'vp-card-title' }, card.title),
                    h('div', { className: 'vp-card-body' }, card.body)))
                }),
              ),
              cards.length === 0 ? h('div', { className: 'vp-empty' },
                h('div', { className: 'vp-empty-icon' }, h(NoteIcon, { size: 36 })),
                h('strong', { className: 'vp-empty-title' }, t.emptyTitle),
                h('span', { className: 'vp-empty-hint' }, t.emptyHint),
                h('button', { type: 'button', className: 'vp-btn vp-btn-primary', onClick: () => openCreate() }, t.newCard)) : null),
              // floating canvas controls
              h('div', { className: 'vp-canvas-tools vp-floating' },
                h('button', { type: 'button', className: 'vp-btn vp-btn-primary vp-new', onClick: () => openCreate() }, h('span', { className: 'vp-plus', 'aria-hidden': true }, '+'), t.newCard),
                h('button', { type: 'button', className: 'vp-btn vp-btn-ghost vp-glass', onClick: resetView, disabled: cards.length === 0 && view.x === DEFAULT_VIEW.x && view.y === DEFAULT_VIEW.y && view.zoom === 1 }, t.resetView)),
              h('div', { className: 'vp-legend vp-floating', 'aria-hidden': true },
                KINDS.map((kind) => h('span', { key: kind, className: 'vp-legend-item' }, h(KindDot, { kind }), t.kindNames[kind]))),
              h('div', { className: 'vp-zoom vp-floating' },
                h('button', { type: 'button', className: 'vp-zoom-btn', title: t.zoomOut, 'aria-label': t.zoomOut, onClick: () => zoomAroundCenter(1 / 1.15) }, '−'),
                h('span', { className: 'vp-zoom-value' }, `${Math.round(view.zoom * 100)}%`),
                h('button', { type: 'button', className: 'vp-zoom-btn', title: t.zoomIn, 'aria-label': t.zoomIn, onClick: () => zoomAroundCenter(1.15) }, '+'))),
            // sidebar
            h('aside', { className: 'vp-side' },
              h('section', {
                ref: injectRef, className: 'vp-panel vp-inject' + (drag?.overInjection ? ' vp-inject-hot' : ''),
                'aria-label': t.injectPanel,
              },
              h('div', { className: 'vp-panel-head' },
                h('h3', { className: 'vp-panel-title' }, t.injectPanel),
                h('span', { className: 'vp-count' }, `${injected.length} ${t.countUnit}`)),
              h('p', { className: 'vp-panel-hint' + (drag?.overInjection ? ' vp-hint-hot' : '') }, drag?.overInjection ? t.injectHintHot : t.injectHint),
              injected.length === 0
                ? h('div', { className: 'vp-inject-empty' + (drag?.overInjection ? ' vp-hot' : '') }, h(NoteIcon, { size: 26 }), h('span', null, drag?.overInjection ? t.injectEmptyHot : t.injectEmpty))
                : h('ol', { className: 'vp-inject-list', ref: injectListRef },
                  injected.map((id, index) => {
                    const card = byId.get(id)
                    if (!card) return null
                    const isDragged = injDrag && injDrag.id === id
                    return h('li', {
                      key: id, className: 'vp-inject-row' + (isDragged ? ' vp-row-dragging' : '') + (injDrag && !injDrag.overCanvas && injDrag.id !== id && index === injDrag.index ? ' vp-row-target' : ''),
                      'data-vp-inj-id': id, onPointerDown: (event) => onRowPointerDown(event, id, index),
                      onPointerMove: onRowPointerMove, onPointerUp: onRowPointerUp, onPointerCancel: onRowPointerCancel,
                      onLostPointerCapture: onRowLostPointerCapture,
                    },
                    h('span', { className: 'vp-inject-index' }, index + 1),
                    h(KindDot, { kind: card.kind }),
                    h('span', { className: 'vp-inject-title', title: card.title }, card.title),
                    h('button', {
                      type: 'button', className: 'vp-inject-move', title: t.moveUp, 'aria-label': `${t.moveUp}：${card.title}`,
                      disabled: index === 0, onClick: () => moveInjection(id, -1),
                    }, '↑'),
                    h('button', {
                      type: 'button', className: 'vp-inject-move', title: t.moveDown, 'aria-label': `${t.moveDown}：${card.title}`,
                      disabled: index === injected.length - 1, onClick: () => moveInjection(id, 1),
                    }, '↓'),
                    h('button', {
                      type: 'button', className: 'vp-inject-remove', title: t.ejectTitle, 'aria-label': `${t.ejectTitle}：${card.title}`,
                      onClick: () => { void applyMutation({ action: 'eject', id }).catch(() => {}) },
                    }, '×'))
                  }))),
              h('section', { className: 'vp-panel vp-history', 'aria-label': t.historyTitle },
                h('div', { className: 'vp-panel-head' },
                  h('h3', { className: 'vp-panel-title' }, t.historyTitle),
                  h('button', { type: 'button', className: 'vp-link', disabled: preview.loading || compactBusy, onClick: viewCurrentPreview }, preview.loading ? t.refreshing : t.refresh)),
                h('p', { className: 'vp-panel-hint' }, t.historyHint),
                preview.error ? h('div', { className: 'vp-inline-error', role: 'alert' }, preview.error) : null,
                showList && histMeta ? h('p', { className: 'vp-hist-meta' }, histMeta) : null,
                showList && histStatus ? h('p', { className: 'vp-hist-status', role: 'status' }, histStatus) : null,
                showList
                  ? h('div', { className: 'vp-hist-list', ref: histRef },
                    previewData.items.map((item) => h('button', {
                      key: item.seq, type: 'button', className: `vp-hist-item vp-hist-${item.status}`, title: t.historyOpenHint,
                      onClick: () => openHistory(item),
                    },
                    h('span', { className: 'vp-hist-role' }, roleLabel(t, item)),
                    h('span', { className: 'vp-hist-text' }, item.text),
                    h('span', { className: 'vp-hist-chevron', 'aria-hidden': true }, '›'),
                    h('span', { className: `vp-hist-tag vp-tag-${item.status}` }, item.status === 'compact' ? t.tagCompact : t.tagKeep))))
                  : (histStatus && !hidePreviewList
                    ? h('div', { className: 'vp-hist-empty', role: 'status' },
                      preview.loading && !previewData ? h('span', { className: 'vp-spinner', 'aria-hidden': true }) : null,
                      h('span', null, histStatus))
                    : h('span', { className: 'vp-flex-space' })),
                h('div', { className: 'vp-hist-foot' },
                  histNotice ? h('p', { className: `vp-compact-notice vp-compact-${histNotice.kind}`, role: histNotice.kind === 'error' ? 'alert' : 'status' }, histNotice.text) : null,
                  hidePreviewList
                    ? h('button', { type: 'button', className: 'vp-btn vp-btn-ghost vp-compact-btn vp-compact-wide', onClick: viewCurrentPreview }, t.viewPreview)
                    : h('div', { className: 'vp-compact-row' },
                      h('label', { className: 'vp-keep' },
                        h('span', { className: 'vp-keep-label' }, t.keepLabel),
                        h('input', {
                          className: 'vp-keep-input', type: 'text', inputMode: 'numeric', pattern: '[0-9]*', maxLength: 2, value: keepTurnsText,
                          disabled: compactBusy || pendingActive, 'aria-label': t.keepAria,
                          onChange: onKeepTurnsChange, onBlur: onKeepTurnsBlur,
                          onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } },
                        }),
                        h('span', { className: 'vp-keep-unit' }, t.keepUnit)),
                      pendingInfo?.phase === 'scheduled'
                        ? h('button', { type: 'button', className: 'vp-btn vp-btn-ghost vp-compact-btn vp-compact-cancel', disabled: compactBusy, onClick: () => { void cancelSchedule() } }, t.cancelSchedule)
                        : null,
                      h('button', { type: 'button', className: 'vp-btn vp-btn-primary vp-compact-btn', disabled: compactDisabled, onClick: () => { void runCompact() } },
                        scheduleRunning ? h('span', { className: 'vp-spinner vp-spinner-light', 'aria-hidden': true }) : null,
                        compressLabel)))))))
      }

      return h('div', {
        ref: winRef,
        className: 'vp-window' + (maximized ? ' vp-window-max' : ''), role: 'dialog', 'aria-modal': false, 'aria-label': t.title,
        style: maximized ? { left: '', top: '', right: '', transform: '' } : pos ? { left: `${pos.left}px`, top: `${pos.top}px`, right: 'auto', transform: 'none' } : undefined,
      },
      h('div', {
        className: 'vp-head', onPointerDown: onHeaderPointerDown, onPointerMove: onHeaderPointerMove,
        onPointerUp: onHeaderPointerUp, onPointerCancel: onHeaderPointerUp,
      },
      h('div', { className: 'vp-brand' }, h('span', { className: 'vp-brand-icon' }, h(NoteIcon, { size: 26 })), h('strong', { className: 'vp-title' }, t.title), h('span', { className: 'vp-subtitle' }, t.subtitle)),
      h('div', { className: 'vp-head-right' },
        saveLabel ? h('span', { className: `vp-save vp-save-${savePhase}`, role: 'status' }, savePhase === 'saving' ? h('span', { className: 'vp-spinner vp-spinner-small', 'aria-hidden': true }) : null, saveLabel) : null,
        h('button', { type: 'button', className: 'vp-head-btn', onClick: () => setMaximized(!maximized) }, maximized ? (t === STRINGS.en ? 'Restore' : '还原') : (t === STRINGS.en ? 'Maximize' : '最大化')),
        h('button', { type: 'button', className: 'vp-icon-btn vp-close', onClick: closeWindow, 'aria-label': t.close, title: t.close }, '×'))),
      body,
      draggingRow && injDrag ? h('div', { className: 'vp-ghost' + (injDrag.overCanvas ? ' vp-ghost-remove' : ''), style: { left: `${injDrag.x + 14}px`, top: `${injDrag.y + 14}px` } },
        h(KindDot, { kind: draggingRow.kind }), h('span', { className: 'vp-ghost-title' }, draggingRow.title),
        injDrag.overCanvas ? h('span', { className: 'vp-ghost-hint' }, t.dropRemove) : null) : null,
      editor && phase === 'ready' ? h(BlockDialog, {
        key: editor.mode === 'edit' ? editor.block.id : 'new', t, block: editor.block,
        injected: editor.block ? injectedSet.has(editor.block.id) : false,
        paused: Boolean(confirm),
        onClose: () => setEditor(null), onSave: saveEditor,
        onDelete: (block) => askDelete(block.id),
      }) : null,
      confirm && data ? h(ConfirmDialog, {
        t, title: t.confirmTitle, busy: deleteBusy, error: confirmError,
        message: fmtText(injectedSet.has(confirm.id) ? t.confirmDeleteInjected : t.confirmDelete, { title: byId.get(confirm.id)?.title ?? '' }),
        onCancel: () => { if (!deleteBusy) { setConfirm(null); setConfirmError(null) } },
        onConfirm: () => { void confirmDelete() },
      }) : null,
      history ? h(HistoryDialog, { t, state: history, onClose: closeHistory, onRetry: () => openHistory(history.item) }) : null)
    }

    // ------------------------------------------------------------------ CSS
    const CSS = `
.vp-window, .vp-trigger { --vp-accent:light-dark(#4A5BD8, #94A3FF); --vp-fill:#5568E8; --vp-fill-hover:#4759D8; --vp-on-fill:#fff; }
.vp-trigger { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); padding:4px 10px; cursor:pointer; font:inherit; font-size:12px; line-height:1.4; white-space:nowrap; transition:background .15s ease, border-color .15s ease; }
.vp-trigger:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); border-color:var(--dsw-alias-border-l2); }
.vp-trigger:disabled { opacity:.45; cursor:default; }
.vp-trigger .vp-note-icon { flex:none; color:var(--vp-accent); }
.vp-window { position:fixed; left:50%; top:50%; right:auto; transform:translate(-50%,-50%); width:min(1080px, calc(100vw - 48px)); height:min(730px, calc(100vh - 64px)); box-sizing:border-box; z-index:81; display:flex; flex-direction:column; border:1px solid var(--dsw-alias-border-l1); border-radius:16px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 93%, transparent); backdrop-filter:blur(24px) saturate(150%); -webkit-backdrop-filter:blur(24px) saturate(150%); color:var(--dsw-alias-label-primary); box-shadow:0 28px 90px rgba(0,0,0,.48), 0 0 0 1px rgba(255,255,255,.03) inset; overflow:hidden; font-size:13px; line-height:1.5; pointer-events:auto; }
.vp-window.vp-window-max { width:calc(100vw - 24px); height:calc(100vh - 24px); max-width:none; max-height:none; }
.vp-head { flex:none; display:flex; align-items:center; gap:10px; padding:12px 16px; border-bottom:1px solid var(--dsw-alias-border-l1); cursor:move; user-select:none; background:linear-gradient(180deg, color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent), transparent); }
.vp-window-max .vp-head { cursor:default; }
.vp-brand { display:flex; align-items:center; gap:8px; min-width:0; }
.vp-brand-icon { display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; border-radius:9px; color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 12%, transparent); }
.vp-title { font-size:15px; font-weight:680; letter-spacing:.01em; white-space:nowrap; }
.vp-subtitle { font-size:11px; font-weight:500; color:var(--dsw-alias-label-secondary); padding:2px 8px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 70%, transparent); white-space:nowrap; }
.vp-head-right { margin-inline-start:auto; display:flex; align-items:center; gap:8px; flex:none; }
.vp-save { display:inline-flex; align-items:center; gap:5px; font-size:11px; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
.vp-save-saved { color:var(--dsw-alias-state-success-primary); }
.vp-save-error { color:var(--dsw-alias-state-error-primary); }
.vp-head-btn { border:1px solid transparent; border-radius:7px; background:transparent; color:var(--dsw-alias-label-secondary); padding:3px 8px; font:inherit; font-size:11.5px; cursor:pointer; }
.vp-head-btn:hover { color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-layer-2); }
.vp-icon-btn { display:inline-flex; align-items:center; justify-content:center; width:26px; height:26px; padding:0; border:0; border-radius:7px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:19px; line-height:1; cursor:pointer; }
.vp-icon-btn:hover:not(:disabled) { color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-layer-2); }
.vp-close { margin-inline-start:2px; }
.vp-body { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0,1fr) 312px; }
.vp-canvas-wrap { position:relative; min-width:0; min-height:0; overflow:hidden; }
.vp-viewport { position:absolute; inset:0; overflow:hidden; cursor:grab; touch-action:none; user-select:none; background-color:color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent); }
.vp-grid { position:absolute; left:-48px; top:-48px; right:-48px; bottom:-48px; pointer-events:none; background-image:radial-gradient(color-mix(in srgb, var(--dsw-alias-label-secondary) 26%, transparent) 1px, transparent 1.2px); background-repeat:repeat; transform-origin:0 0; will-change:transform; }
.vp-viewport.vp-panning { cursor:grabbing; }
.vp-world { position:absolute; left:0; top:0; width:4000px; height:3000px; transform-origin:0 0; }
.vp-empty { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); display:flex; flex-direction:column; align-items:center; gap:8px; width:280px; padding:22px 18px; text-align:center; color:var(--dsw-alias-label-secondary); pointer-events:auto; }
.vp-empty-icon { display:inline-flex; align-items:center; justify-content:center; width:54px; height:54px; border-radius:16px; color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 10%, transparent); border:1px solid color-mix(in srgb, var(--vp-accent) 24%, transparent); }
.vp-empty-title { color:var(--dsw-alias-label-primary); font-size:14px; font-weight:650; }
.vp-empty-hint { font-size:12px; line-height:1.6; margin-bottom:4px; }
.vp-floating { position:absolute; z-index:5; }
.vp-canvas-tools { top:12px; left:12px; display:flex; gap:6px; align-items:center; }
.vp-btn { display:inline-flex; align-items:center; justify-content:center; gap:5px; height:30px; box-sizing:border-box; padding:0 11px; border-radius:8px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; font-weight:500; line-height:1; cursor:pointer; white-space:nowrap; transition:background .15s ease, border-color .15s ease, opacity .15s ease, transform .1s ease; }
.vp-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); border-color:var(--dsw-alias-border-l2); }
.vp-btn:active:not(:disabled) { transform:translateY(1px); }
.vp-btn:disabled { opacity:.42; cursor:default; }
.vp-btn-primary { background:var(--vp-fill); border-color:transparent; color:var(--vp-on-fill); font-weight:600; box-shadow:0 4px 14px color-mix(in srgb, var(--vp-fill) 28%, transparent); }
.vp-btn-primary:hover:not(:disabled) { background:var(--vp-fill-hover); border-color:transparent; }
.vp-btn-ghost { background:transparent; }
.vp-btn-ghost.vp-glass { background:color-mix(in srgb, var(--dsw-alias-bg-base) 70%, transparent); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); }
.vp-btn-ghost.vp-glass:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-1); }
.vp-btn-danger { color:var(--dsw-alias-state-error-primary); border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent); background:transparent; }
.vp-btn-danger:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); border-color:var(--dsw-alias-state-error-primary); }
.vp-btn-danger-solid { background:var(--dsw-alias-state-error-primary); border-color:transparent; color:#fff; font-weight:600; }
.vp-btn-danger-solid:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 86%, #000); border-color:transparent; }
.vp-plus { font-size:15px; line-height:1; margin-top:-1px; }
.vp-legend { bottom:12px; left:12px; display:flex; align-items:center; gap:10px; padding:5px 10px; border-radius:9px; border:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-bg-base) 72%, transparent); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); font-size:11px; color:var(--dsw-alias-label-secondary); pointer-events:none; }
.vp-legend-item { display:inline-flex; align-items:center; gap:5px; white-space:nowrap; }
.vp-zoom { bottom:12px; right:12px; display:flex; align-items:center; gap:2px; padding:3px; border-radius:9px; border:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-bg-base) 72%, transparent); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); }
.vp-zoom-btn { width:24px; height:24px; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:15px; line-height:1; cursor:pointer; }
.vp-zoom-btn:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.vp-zoom-value { min-width:44px; text-align:center; font-size:11px; font-variant-numeric:tabular-nums; color:var(--dsw-alias-label-secondary); }
.vp-kind-dot { display:inline-block; width:8px; height:8px; border-radius:50%; flex:none; background:var(--vp-kind, var(--dsw-alias-label-secondary)); }
.vp-kind-rule { --vp-kind:light-dark(#C92C3C, #D75A66); }
.vp-kind-fact { --vp-kind:light-dark(#2367BD, #5089CC); }
.vp-kind-task { --vp-kind:light-dark(#087C72, #35988E); }
.vp-kind-turn { --vp-kind:light-dark(#B23A8A, #D67FB6); }
.vp-kind-note { --vp-kind:light-dark(#7843AE, #986AC6); }
.vp-card { position:absolute; box-sizing:border-box; display:flex; align-items:stretch; gap:8px; width:264px; padding:11px 11px 11px 10px; border:1.5px solid color-mix(in srgb, var(--vp-kind) 52%, var(--dsw-alias-border-l1)); border-radius:12px; background:linear-gradient(155deg, color-mix(in srgb, var(--vp-kind) 11%, var(--dsw-alias-bg-base)), color-mix(in srgb, var(--vp-kind) 4%, var(--dsw-alias-bg-base)) 72%); color:var(--dsw-alias-label-primary); box-shadow:0 3px 12px rgba(0,0,0,.10), 0 1px 0 rgba(255,255,255,.04) inset; cursor:grab; touch-action:none; user-select:none; transition:box-shadow .16s ease, border-color .16s ease; }
.vp-card:hover { z-index:2; box-shadow:0 8px 24px rgba(0,0,0,.18); border-color:var(--vp-kind); will-change:transform; }
.vp-card.vp-card-dragging { z-index:50; cursor:grabbing; box-shadow:0 22px 46px rgba(0,0,0,.42), 0 8px 18px rgba(0,0,0,.2); border-color:var(--vp-kind); opacity:1; transition:none; will-change:transform; transform-origin:50% 50%; backface-visibility:hidden; }
.vp-card-stripe { width:3px; flex:none; border-radius:3px; background:var(--vp-kind); opacity:.9; }
.vp-card-main { display:flex; flex-direction:column; gap:4px; min-width:0; flex:1; }
.vp-card-head { display:flex; align-items:center; gap:6px; min-width:0; height:20px; }
.vp-card-kind { display:inline-flex; align-items:center; gap:5px; font-size:11px; font-weight:600; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
.vp-card-badge { display:inline-flex; align-items:center; height:17px; padding:0 6px; border-radius:999px; font-size:10px; font-weight:600; color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 13%, transparent); border:1px solid color-mix(in srgb, var(--vp-accent) 25%, transparent); white-space:nowrap; }
.vp-card-actions { margin-inline-start:auto; display:inline-flex; align-items:center; gap:2px; }
.vp-mini { height:21px; padding:0 5px; border:1px solid transparent; border-radius:5px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:10.5px; font-weight:500; line-height:1; cursor:pointer; white-space:nowrap; }
.vp-mini:hover { color:var(--dsw-alias-label-primary); background:color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); }
.vp-mini-eject { color:var(--vp-accent); font-weight:600; }
.vp-mini-eject:hover { color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 12%, transparent); }
.vp-mini-danger { font-size:14px; padding:0 4px; }
.vp-mini-danger:hover { color:var(--dsw-alias-state-error-primary); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.vp-card-title { font-size:13px; font-weight:650; line-height:1.45; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.vp-card-body { font-size:12px; line-height:1.58; color:var(--dsw-alias-label-secondary); white-space:pre-wrap; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
.vp-card-expanded .vp-card-title { -webkit-line-clamp:unset; display:block; }
.vp-card-expanded .vp-card-body { display:block; max-height:280px; overflow:auto; -webkit-line-clamp:unset; color:var(--dsw-alias-label-primary); padding-inline-end:3px; user-select:text; cursor:text; touch-action:auto; }
.vp-side { min-width:0; min-height:0; display:flex; flex-direction:column; gap:10px; padding:12px; border-left:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 42%, transparent); overflow:hidden; }
.vp-panel { display:flex; flex-direction:column; min-height:0; padding:11px 12px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); transition:border-color .15s ease, box-shadow .15s ease, background .15s ease; }
.vp-inject { flex:0 1 auto; max-height:44%; }
.vp-inject.vp-inject-hot { border-color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 7%, var(--dsw-alias-bg-layer-1)); box-shadow:0 0 0 3px color-mix(in srgb, var(--vp-accent) 16%, transparent); }
.vp-panel-head { display:flex; align-items:center; gap:8px; margin-bottom:2px; }
.vp-panel-title { margin:0; font-size:12.5px; font-weight:680; letter-spacing:.01em; color:var(--dsw-alias-label-primary); }
.vp-count { margin-inline-start:auto; font-size:10.5px; font-variant-numeric:tabular-nums; color:var(--dsw-alias-label-secondary); padding:1px 7px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); }
.vp-panel-hint { margin:0 0 8px; font-size:11.5px; line-height:1.58; color:var(--dsw-alias-label-secondary); }
.vp-hint-hot { color:var(--vp-accent); font-weight:600; }
.vp-inject-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:7px; padding:18px 12px; border:1px dashed var(--dsw-alias-border-l2); border-radius:10px; color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:1.55; text-align:center; transition:border-color .15s ease, color .15s ease, background .15s ease; }
.vp-inject-empty.vp-hot { border-color:var(--vp-accent); color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 6%, transparent); }
.vp-inject-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:5px; overflow-y:auto; min-height:0; scrollbar-width:thin; }
.vp-inject-row { display:flex; align-items:center; gap:5px; min-height:34px; box-sizing:border-box; padding:5px 4px 5px 8px; border:1px solid var(--dsw-alias-border-l1); border-radius:9px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 74%, transparent); cursor:grab; touch-action:none; user-select:none; transition:border-color .12s ease, background .12s ease, opacity .12s ease; }
.vp-inject-row:hover { border-color:var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-base); }
.vp-inject-row.vp-row-dragging { opacity:.34; }
.vp-inject-row.vp-row-target { border-color:var(--vp-accent); box-shadow:0 0 0 1px color-mix(in srgb, var(--vp-accent) 38%, transparent); }
.vp-inject-index { width:15px; flex:none; text-align:center; font-size:10px; font-variant-numeric:tabular-nums; color:var(--dsw-alias-label-secondary); }
.vp-inject-title { flex:1; min-width:0; font-size:12px; font-weight:500; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.vp-inject-move { flex:none; width:18px; height:22px; padding:0; border:0; border-radius:5px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; line-height:1; cursor:pointer; }
.vp-inject-move:hover:not(:disabled) { color:var(--dsw-alias-label-primary); background:color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent); }
.vp-inject-move:disabled { opacity:.24; cursor:default; }
.vp-inject-remove { flex:none; width:22px; height:22px; padding:0; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:15px; line-height:1; cursor:pointer; }
.vp-inject-remove:hover { color:var(--dsw-alias-state-error-primary); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.vp-history { flex:1 1 0; }
.vp-link { margin-inline-start:auto; padding:2px 6px; border:0; border-radius:6px; background:transparent; color:var(--vp-accent); font:inherit; font-size:11.5px; font-weight:500; cursor:pointer; }
.vp-link:hover:not(:disabled) { background:color-mix(in srgb, var(--vp-accent) 10%, transparent); }
.vp-link:disabled { opacity:.5; cursor:default; }
.vp-hist-meta { flex:none; margin:0 0 6px; font-size:10.5px; line-height:1.5; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.vp-hist-status { flex:none; margin:0 0 6px; font-size:10.5px; line-height:1.5; color:var(--dsw-alias-state-warn-primary); }
.vp-hist-list { flex:1 1 0; min-height:70px; overflow-y:auto; display:flex; flex-direction:column; gap:4px; padding:2px 3px 2px 0; margin-bottom:8px; scrollbar-width:thin; overscroll-behavior:contain; }
.vp-hist-item { display:flex; align-items:center; gap:6px; width:100%; min-height:27px; box-sizing:border-box; padding:3px 6px; border-radius:7px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 66%, transparent); border:1px solid transparent; font:inherit; color:inherit; text-align:left; cursor:pointer; appearance:none; -webkit-appearance:none; transition:background .12s ease, border-color .12s ease; }
.vp-hist-item:hover { background:var(--dsw-alias-bg-layer-2); border-color:var(--dsw-alias-border-l2); }
.vp-hist-item.vp-hist-compact { border-color:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 18%, transparent); }
.vp-hist-item.vp-hist-keep { border-color:color-mix(in srgb, var(--vp-accent) 16%, transparent); }
.vp-hist-role { flex:none; width:34px; font-size:10px; color:var(--dsw-alias-label-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.vp-hist-text { flex:1; min-width:0; font-size:11.5px; color:var(--dsw-alias-label-secondary); overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.vp-hist-item:hover .vp-hist-text { color:var(--dsw-alias-label-primary); }
.vp-hist-chevron { flex:none; font-size:13px; line-height:1; color:var(--dsw-alias-label-secondary); opacity:.45; }
.vp-hist-item:hover .vp-hist-chevron { opacity:.9; }
.vp-hist-tag { flex:none; font-size:10px; font-weight:600; padding:1px 6px; border-radius:999px; white-space:nowrap; }
.vp-tag-compact { color:var(--dsw-alias-state-warn-primary); background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 11%, transparent); }
.vp-tag-keep { color:var(--vp-accent); background:color-mix(in srgb, var(--vp-accent) 10%, transparent); }
.vp-hist-empty { flex:1 1 0; min-height:70px; display:flex; align-items:center; justify-content:center; gap:7px; padding:8px 10px; text-align:center; font-size:11px; line-height:1.55; color:var(--dsw-alias-label-secondary); }
.vp-hist-foot { flex:none; display:flex; flex-direction:column; gap:8px; }
.vp-compact-notice { margin:0; font-size:11px; line-height:1.55; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.vp-compact-info { color:var(--dsw-alias-label-secondary); }
.vp-compact-ok { color:var(--dsw-alias-state-success-primary); }
.vp-compact-error { color:var(--dsw-alias-state-error-primary); }
.vp-compact-row { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.vp-keep { display:inline-flex; align-items:center; gap:4px; flex:none; font-size:11.5px; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
.vp-keep-label { font-weight:500; }
.vp-keep-input { width:34px; height:26px; box-sizing:border-box; padding:0 4px; text-align:center; border:1px solid var(--dsw-alias-border-l1); border-radius:7px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 70%, transparent); color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; font-variant-numeric:tabular-nums; outline:none; transition:border-color .15s ease, box-shadow .15s ease; }
.vp-keep-input:focus { border-color:var(--vp-accent); box-shadow:0 0 0 3px color-mix(in srgb, var(--vp-accent) 14%, transparent); }
.vp-keep-input:disabled { opacity:.55; cursor:default; }
.vp-keep-unit { font-size:11px; }
.vp-compact-btn { flex:1 1 auto; min-width:0; height:32px; padding:0 8px; }
.vp-compact-wide { width:100%; flex:1 1 100%; }
.vp-compact-cancel { flex:0 0 auto; font-size:11px; }
.vp-inline-error { margin-bottom:8px; padding:7px 9px; border-radius:8px; border:1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); color:var(--dsw-alias-state-error-primary); font-size:11.5px; line-height:1.5; }
.vp-notice { flex:none; display:flex; align-items:flex-start; gap:8px; padding:8px 16px; font-size:12px; line-height:1.5; border-bottom:1px solid var(--dsw-alias-border-l1); }
.vp-notice-error { color:var(--dsw-alias-state-error-primary); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); }
.vp-notice span { flex:1; min-width:0; overflow-wrap:anywhere; }
.vp-notice-close { flex:none; border:0; background:transparent; color:inherit; font-size:15px; line-height:1; cursor:pointer; padding:0 2px; opacity:.7; }
.vp-notice-close:hover { opacity:1; }
.vp-state { flex:1; display:flex; align-items:center; justify-content:center; gap:9px; padding:28px; color:var(--dsw-alias-label-secondary); font-size:12.5px; text-align:center; }
.vp-state-soft { flex-direction:column; }
.vp-state-error { flex-direction:column; color:var(--dsw-alias-state-error-primary); }
.vp-state-error strong { font-size:13px; }
.vp-state-detail { color:var(--dsw-alias-label-secondary); max-width:520px; line-height:1.6; overflow-wrap:anywhere; }
.vp-spinner { display:inline-block; width:13px; height:13px; border-radius:50%; border:1.8px solid color-mix(in srgb, var(--dsw-alias-label-secondary) 30%, transparent); border-top-color:var(--dsw-alias-label-secondary); animation:vp-spin .8s linear infinite; flex:none; }
.vp-spinner-small { width:10px; height:10px; border-width:1.5px; }
.vp-spinner-light { border-color:rgba(255,255,255,.35); border-top-color:#fff; }
@keyframes vp-spin { to { transform:rotate(360deg); } }
.vp-ghost { position:fixed; z-index:120; display:flex; align-items:center; gap:7px; max-width:260px; padding:7px 10px; border-radius:9px; border:1px solid var(--vp-accent); background:color-mix(in srgb, var(--dsw-alias-bg-overlay) 88%, transparent); backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px); box-shadow:0 12px 32px rgba(0,0,0,.34); pointer-events:none; font-size:12px; color:var(--dsw-alias-label-primary); }
.vp-ghost.vp-ghost-remove { border-color:var(--dsw-alias-state-warn-primary); }
.vp-ghost-title { min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.vp-ghost-hint { flex:none; font-size:10.5px; font-weight:600; color:var(--dsw-alias-state-warn-primary); white-space:nowrap; }
.vp-modal-layer { position:absolute; inset:0; z-index:60; display:flex; align-items:center; justify-content:center; padding:20px; background:rgba(0,0,0,.46); backdrop-filter:blur(5px); -webkit-backdrop-filter:blur(5px); }
.vp-modal { width:min(560px, 100%); max-height:100%; display:flex; flex-direction:column; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius:14px; background-color:light-dark(#fbfbfd, #171821); background-image:linear-gradient(180deg, color-mix(in srgb, var(--dsw-alias-bg-base) 94%, transparent), color-mix(in srgb, var(--dsw-alias-bg-base) 94%, transparent)); box-shadow:0 26px 80px rgba(0,0,0,.5); overflow:hidden; }
.vp-modal.vp-confirm { width:min(430px, 100%); }
.vp-modal.vp-history-modal { width:min(680px, 100%); height:min(560px, 100%); }
.vp-history-body { flex:1; min-height:0; display:flex; flex-direction:column; gap:10px; padding:14px 16px 16px; }
.vp-history-meta { flex:none; display:flex; align-items:center; flex-wrap:wrap; gap:6px; font-size:11px; color:var(--dsw-alias-label-secondary); }
.vp-history-role { font-weight:650; color:var(--dsw-alias-label-primary); font-size:12px; }
.vp-history-chip { padding:1px 7px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 70%, transparent); }
.vp-history-chars { margin-inline-start:auto; font-variant-numeric:tabular-nums; }
.vp-history-content { flex:1; min-height:0; overflow:auto; padding:11px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent); color:var(--dsw-alias-label-primary); font-size:12.5px; line-height:1.7; white-space:pre-wrap; overflow-wrap:anywhere; user-select:text; outline:none; scrollbar-width:thin; }
.vp-history-content:focus-visible { border-color:var(--vp-accent); }
.vp-history-truncated { display:block; margin-top:10px; font-size:11px; color:var(--dsw-alias-label-secondary); }
.vp-history-fallback { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; }
.vp-history-fallback .vp-form-error { width:100%; box-sizing:border-box; }
.vp-history-note { font-size:10.5px; color:var(--dsw-alias-label-secondary); line-height:1.4; }
.vp-modal-head { display:flex; align-items:center; gap:8px; padding:13px 16px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.vp-modal-title { margin:0; font-size:14px; font-weight:680; }
.vp-modal-close { margin-inline-start:auto; }
.vp-modal-body { display:flex; flex-direction:column; gap:12px; padding:14px 16px 16px; overflow-y:auto; min-height:0; }
.vp-modal-foot { flex:none; display:flex; align-items:center; gap:8px; padding:11px 16px; border-top:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 45%, transparent); }
.vp-flex-space { flex:1; }
.vp-field { display:flex; flex-direction:column; gap:5px; min-width:0; }
.vp-field-grow { flex:1; min-height:0; }
.vp-field-label { font-size:11.5px; font-weight:600; color:var(--dsw-alias-label-secondary); }
.vp-input, .vp-textarea { box-sizing:border-box; width:100%; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; line-height:1.55; padding:7px 9px; outline:none; transition:border-color .15s ease, box-shadow .15s ease; }
.vp-input:focus, .vp-textarea:focus { border-color:var(--vp-accent); box-shadow:0 0 0 3px color-mix(in srgb, var(--vp-accent) 14%, transparent); }
.vp-input::placeholder, .vp-textarea::placeholder { color:var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); opacity:.7; }
.vp-textarea { min-height:200px; max-height:38vh; resize:vertical; }
.vp-char-count { align-self:flex-end; font-size:10.5px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.vp-kind-row { display:flex; flex-wrap:wrap; gap:6px; }
.vp-kind-chip { display:inline-flex; align-items:center; gap:6px; height:28px; padding:0 10px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; font-weight:500; cursor:pointer; transition:border-color .12s ease, background .12s ease, color .12s ease; }
.vp-kind-chip:hover { border-color:color-mix(in srgb, var(--vp-kind) 55%, var(--dsw-alias-border-l1)); color:var(--dsw-alias-label-primary); }
.vp-kind-chip.vp-kind-on { border-color:var(--vp-kind); color:var(--dsw-alias-label-primary); background:color-mix(in srgb, var(--vp-kind) 12%, transparent); font-weight:600; }
.vp-form-error { margin:0; padding:7px 9px; border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent); color:var(--dsw-alias-state-error-primary); font-size:11.5px; line-height:1.5; }
.vp-confirm-text { margin:0; font-size:12.5px; line-height:1.65; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.vp-window button:focus-visible, .vp-trigger:focus-visible { outline:2px solid var(--vp-accent); outline-offset:2px; }
.vp-input:focus-visible, .vp-textarea:focus-visible { outline:none; }
@media (max-width: 820px) {
  .vp-body { grid-template-columns:minmax(0,1fr) 270px; }
  .vp-subtitle { display:none; }
  .vp-legend { display:none; }
}
@media (max-width: 640px) {
  .vp-body { grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(180px,1fr) minmax(200px,44%); }
  .vp-side { border-left:0; border-top:1px solid var(--dsw-alias-border-l1); }
  .vp-inject { max-height:46%; }
}
`

    const inject = ['vivace']

    function apply(ctx) {
      const vivace = ctx.get('vivace')
      if (!vivace) return
      ctx.effect(() => followWorkspace(vivace))
      ctx.effect(() => vivace.ui.registerStyle(CSS))

      ctx.effect(() => vivace.ui.registerSlot('input.toolbar.left', {
        id: 'vivace-prelude',
        order: 40,
      }, (props) => h(Trigger, { ...props, ctx: vivace })))

      ctx.effect(() => vivace.ui.registerSlot('overlay', {
        id: 'vivace-prelude',
        order: 60,
      }, (props) => h(Window, { ...props, ctx: vivace })))
    }

    return { inject, apply }
  },
})
