window.__ModuleLoader__.load({
  id: 'dsh-vivace-coda',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useCallback, useSyncExternalStore } = React

    const POLL_MS = 2500
    const MAX_DAYS = 30
    const MIN_DAYS = 1

    const STRINGS = {
      zh: {
        nav: '会话回收站',
        menuDelete: '删除会话…',
        pageTitle: '会话回收站',
        pageSubtitle: '把不要的会话从 DSH 里请走：先进回收站，可恢复；彻底删除后无法找回。',
        onlyCoreNote: '管理会话日志、侧栏登记、投影缓存和本会话树在 Vivace 会话数据包里的数据；彻底删除时才清理。附件、其他独立会话或插件的数据、工作区里的代码和文件都不会被删除。',
        autoTitle: '自动清理回收站',
        autoDesc: '默认关闭。开启后，回收站里的会话保留超过设定天数会被自动彻底删除；每天检查一次。',
        daysLabel: '保留天数',
        daysUnit: '天',
        daysHint: '可填 1–30 天：小于 1 按 1 天算，超过 30 按 30 天算。',
        daysInvalid: '请输入有效天数（1–30）。',
        nextCheck: '每天检查一次 · 下次检查约在 {time}',
        autoOnHint: '开启后每天检查一次。',
        autoOffHint: '当前不会自动删除；只能在回收站里手动彻底删除或清空。',
        saving: '保存中…',
        pendingTitle: '待删除',
        pendingCount: '{n} 个等待释放',
        pendingEmpty: '没有挂起的会话。',
        pendingAt: '挂起于 {time}',
        pendingOrigArchived: '原本已归档',
        pendingOrigActive: '原本未归档，已临时归档',
        pendingCancel: '取消挂起',
        pendingCancelling: '正在取消…',
        pendingNote: '这些会话（连同子代理/旁支）还在 DSH 内存里：等 DSH 释放它们、或下次启动时，才会搬进回收站。在侧栏对它点“取消归档”也会撤销挂起、放弃删除。',
        trashTitle: '回收站',
        trashSummary: '{n} 个会话 · 共 {size}',
        trashEmptyTitle: '回收站是空的',
        trashEmptyHint: '在侧栏会话行的「…」菜单里点「删除会话…」，移进来的会话会出现在这里。',
        trashDeletedAt: '删除于 {time}',
        trashWorkspace: '原工作区：{name}',
        trashUngrouped: '未分组',
        trashRestore: '恢复',
        trashRestoring: '正在恢复…',
        trashPurge: '彻底删除',
        trashCleanupPending: '侧栏登记还没清完，下次启动会重试',
        clearAll: '清空回收站',
        dialogDeleteTitle: '删除会话',
        dialogDeleteBody: '确定删除「{title}」吗？',
        dialogDeleteCore: '能直接删的会话会连同子代理/旁支子会话及其 Vivace 会话数据移入回收站，之后可以恢复；普通分叉、工作区文件、附件和其他独立会话的数据不会动。',
        dialogDeleteHot: '如果它（或任一子代理/旁支）仍在本次 DSH 运行里：空闲的会先归档并挂起，等 DSH 释放整棵会话树或下次启动时才搬进回收站；挂起期间可以在 设置 → 会话回收站 取消。正在运行的会话不会删。',
        dialogPurgeTitle: '彻底删除这个会话？',
        dialogPurgeBody: '「{title}」会连同子代理/旁支从回收站永久删除，无法恢复。会清掉这棵会话树的 DSH 日志、侧栏登记、投影缓存和 Vivace 会话数据包里的数据；不动附件、普通分叉、其他独立会话或工作区文件。',
        dialogEmptyTitle: '清空回收站？',
        dialogEmptyBody: '回收站里的 {n} 个会话会被永久删除，无法恢复。',
        dialogCancel: '取消',
        dialogConfirmDelete: '删除',
        dialogConfirmPurge: '彻底删除',
        dialogConfirmEmpty: '清空回收站',
        dialogWorking: '处理中…',
        untitled: '未命名会话',
        toastTrashed: '已移入回收站',
        toastPending: '会话仍在使用：已先归档并挂起删除，可在 设置 → 会话回收站 取消',
        toastCancelled: '已取消挂起，会话恢复原来的样子',
        toastRestored: '会话已恢复',
        toastRestoredUngrouped: '会话已恢复；原工作区已不存在，现在放在未分组里',
        toastRestoredWarning: '会话已恢复，但原位置、归档或置顶状态没能完全还原',
        toastPurged: '已彻底删除',
        toastEmptied: '回收站已清空（{n} 个）',
        toastEmptiedPartial: '已清理 {n} 个，另有 {failed} 个没删掉，请稍后再试',
        stateLoading: '正在读取回收站…',
        stateFailed: '读取回收站失败',
        retry: '重试',
        errGeneric: '操作失败，请重试。',
        errInvalidSession: '会话 ID 不合法，已拒绝操作。',
        errAlreadyPending: '这个会话已经在待删除列表里了。',
        errNotPersisted: '这个会话还没落盘（可能是空白新会话），没有可删除的核心日志。',
        errRunning: '会话正在运行，请先停止或等这一轮结束再删。',
        errActive: '会话还有进行中的任务、后台工作或提醒，不能挂起删除；请先停止它们。',
        errArchiveFailed: '会话暂时无法归档挂起，请稍后重试。',
        errUnsupportedBackend: '当前 DSH 的会话存储格式不受支持（这里只支持内置 JSONL），已拒绝操作，什么都没动。',
        errBadPath: '会话目录不在预期位置，为安全起见已拒绝操作。',
        errMoveFailed: '搬进回收站失败，会话原样保留；如果它正被占用，请稍后重试。',
        errEntryNotFound: '回收站里找不到这个条目，可能已经被处理，列表已刷新。',
        errRestoreExists: '原位置已经存在同名内容，为安全起见没有覆盖；文件仍在回收站里。',
        errRestoreFailed: '恢复失败，文件仍在回收站里。',
        errPurgeFailed: '彻底删除失败，可能文件正被占用，请稍后重试。',
        errNotPending: '这个会话已经不在待删除列表里了。',
        errCancelFailed: '取消挂起失败，请稍后重试。',
        errInvalidDays: '请输入有效天数（1–30）。',
        errBusy: '上一件事还在处理中，请稍等。',
      },
      en: {
        nav: 'Session bin',
        menuDelete: 'Delete session…',
        pageTitle: 'Session bin',
        pageSubtitle: 'Move unwanted sessions out of DSH: they go to a restorable bin first and only disappear for good after you confirm permanent deletion.',
        onlyCoreNote: 'Only the session core is managed: its log, sidebar registration, and that session’s projection cache. Attachments, other plugins’ data, and files in your workspace are never touched.',
        autoTitle: 'Auto-clean the bin',
        autoDesc: 'Off by default. When enabled, binned sessions older than the chosen number of days are permanently deleted; the check runs once a day.',
        daysLabel: 'Keep for',
        daysUnit: 'days',
        daysHint: 'Enter 1–30 days: values below 1 become 1, values above 30 become 30.',
        daysInvalid: 'Enter a valid number of days (1–30).',
        nextCheck: 'Checked once a day · next check around {time}',
        autoOnHint: 'Checked once a day while enabled.',
        autoOffHint: 'Nothing is deleted automatically; only manual permanent deletion or emptying clears the bin.',
        saving: 'Saving…',
        pendingTitle: 'Waiting for release',
        pendingCount: '{n} waiting',
        pendingEmpty: 'No suspended sessions.',
        pendingAt: 'Suspended {time}',
        pendingOrigArchived: 'was archived',
        pendingOrigActive: 'was active; archived temporarily',
        pendingCancel: 'Cancel suspension',
        pendingCancelling: 'Cancelling…',
        pendingNote: 'These sessions are still in DSH memory. They move to the bin once DSH releases them or at the next start. Unarchiving one in the sidebar also cancels its suspension.',
        trashTitle: 'Bin',
        trashSummary: '{n} sessions · {size} total',
        trashEmptyTitle: 'The bin is empty',
        trashEmptyHint: 'Use “Delete session…” in a sidebar row’s “…” menu; sessions moved here will appear in this list.',
        trashDeletedAt: 'Deleted {time}',
        trashWorkspace: 'Workspace: {name}',
        trashUngrouped: 'Ungrouped',
        trashRestore: 'Restore',
        trashRestoring: 'Restoring…',
        trashPurge: 'Delete forever',
        trashCleanupPending: 'Sidebar registration cleanup is pending and will retry at next start',
        clearAll: 'Empty bin',
        dialogDeleteTitle: 'Delete session',
        dialogDeleteBody: 'Delete “{title}”?',
        dialogDeleteCore: 'A session that can be deleted right away is moved as a whole into the bin and can be restored later. Workspace folders, attachments, and other plugins’ data are not deleted.',
        dialogDeleteHot: 'If the session is still loaded in this DSH run: an idle one is archived and suspended first, then moved to the bin when DSH releases it or at the next start. You can cancel while it is suspended in Settings → Session bin. A running session is never deleted.',
        dialogPurgeTitle: 'Delete this session forever?',
        dialogPurgeBody: '“{title}” will be permanently removed from the bin and cannot be recovered. Only the DSH session core is deleted; attachments, other plugins’ data, and workspace files stay.',
        dialogEmptyTitle: 'Empty the bin?',
        dialogEmptyBody: 'All {n} sessions in the bin will be permanently deleted and cannot be recovered.',
        dialogCancel: 'Cancel',
        dialogConfirmDelete: 'Delete',
        dialogConfirmPurge: 'Delete forever',
        dialogConfirmEmpty: 'Empty bin',
        dialogWorking: 'Working…',
        untitled: 'Untitled session',
        toastTrashed: 'Moved to the bin',
        toastPending: 'Session still in use: archived and suspended. Cancel in Settings → Session bin',
        toastCancelled: 'Suspension cancelled; the session is back as it was',
        toastRestored: 'Session restored',
        toastRestoredUngrouped: 'Session restored; its old workspace is gone, so it is now ungrouped',
        toastRestoredWarning: 'Session restored, but its position, archived, or pinned state was not fully restored',
        toastPurged: 'Permanently deleted',
        toastEmptied: 'Bin emptied ({n})',
        toastEmptiedPartial: 'Removed {n}; {failed} could not be deleted. Please try again later',
        stateLoading: 'Reading the bin…',
        stateFailed: 'Could not read the bin',
        retry: 'Retry',
        errGeneric: 'Something went wrong. Please try again.',
        errInvalidSession: 'That session id is not valid; nothing was touched.',
        errAlreadyPending: 'This session is already waiting for deletion.',
        errNotPersisted: 'This session has not been written to disk yet (it may be a blank draft), so there is no core log to delete.',
        errRunning: 'This session is running. Stop it or wait for the turn to finish first.',
        errActive: 'This session still has work, background jobs, or reminders in progress, so it cannot be archived for deletion. Stop them first.',
        errArchiveFailed: 'The session could not be archived for suspension. Please try again later.',
        errUnsupportedBackend: 'This DSH session store format is not supported (only built-in JSONL is). Nothing was touched.',
        errBadPath: 'The session directory is not where it is expected; refused for safety.',
        errMoveFailed: 'Could not move the session into the bin; it was left untouched. If it is in use, try again later.',
        errEntryNotFound: 'That bin entry no longer exists; the list has been refreshed.',
        errRestoreExists: 'Something already exists at the original location, so nothing was overwritten. The files remain in the bin.',
        errRestoreFailed: 'Restore failed; the files remain in the bin.',
        errPurgeFailed: 'Permanent deletion failed; the files may be in use. Please try again later.',
        errNotPending: 'This session is no longer waiting for deletion.',
        errCancelFailed: 'Could not cancel the suspension. Please try again.',
        errInvalidDays: 'Enter a valid number of days (1–30).',
        errBusy: 'The previous action is still running. Please wait.',
      },
    }

    function dictFor(ctx) {
      try {
        const active = String(ctx.locale.active() || 'zh')
        return active.toLowerCase().startsWith('zh') ? STRINGS.zh : STRINGS.en
      } catch { return STRINGS.zh }
    }

    function fmt(template, vars) {
      return String(template).replace(/\{(\w+)\}/g, (_, key) => (vars && Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : ''))
    }

    function formatTime(ms, ctx) {
      if (!Number.isFinite(ms)) return '—'
      try {
        const locale = String(ctx?.locale?.active?.() || 'zh').toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US'
        return new Date(ms).toLocaleString(locale, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      } catch { return new Date(ms).toLocaleString() }
    }

    function formatBytes(bytes) {
      const n = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
      if (n < 1024) return n + ' B'
      if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10 * 1024 ? 1 : 0) + ' KB'
      if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + ' MB'
      return (n / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
    }

    function statusText(raw, t) {
      const message = raw instanceof Error ? raw.message : String(raw ?? '')
      const at = message.indexOf(':')
      const code = at > 0 ? message.slice(0, at) : message
      switch (code) {
        case 'INVALID_SESSION': return t.errInvalidSession
        case 'ALREADY_PENDING': return t.errAlreadyPending
        case 'SESSION_NOT_PERSISTED': return t.errNotPersisted
        case 'SESSION_RUNNING': return t.errRunning
        case 'SESSION_ACTIVE': return t.errActive
        case 'ARCHIVE_FAILED': return t.errArchiveFailed
        case 'UNSUPPORTED_BACKEND': return t.errUnsupportedBackend
        case 'BAD_SESSION_PATH': case 'BAD_TRASH_PATH': case 'BAD_META': return t.errBadPath
        case 'MOVE_FAILED': case 'SESSION_DIR_MISSING': case 'TRASH_FULL': return t.errMoveFailed
        case 'ENTRY_NOT_FOUND': return t.errEntryNotFound
        case 'RESTORE_TARGET_EXISTS': return t.errRestoreExists
        case 'RESTORE_MOVE_FAILED': return t.errRestoreFailed
        case 'PURGE_FAILED': return t.errPurgeFailed
        case 'NOT_PENDING': return t.errNotPending
        case 'CANCEL_FAILED': return t.errCancelFailed
        case 'INVALID_DAYS': return t.errInvalidDays
        case 'LIST_FAILED': return t.stateFailed
        default: return t.errGeneric
      }
    }

    async function call(ctx, method, payload, signal) {
      return ctx.rpc.call(method, payload, signal)
    }

    function normalizeRemoteState(raw) {
      return {
        config: raw && raw.config && typeof raw.config === 'object'
          ? { autoCleanEnabled: raw.config.autoCleanEnabled === true, autoCleanDays: raw.config.autoCleanDays }
          : { autoCleanEnabled: false, autoCleanDays: 7 },
        pending: Array.isArray(raw?.pending) ? raw.pending : [],
        trash: Array.isArray(raw?.trash) ? raw.trash : [],
        nextCheckAt: raw && Number.isFinite(raw.nextCheckAt) ? raw.nextCheckAt : null,
      }
    }

    function idSignature(data) {
      return JSON.stringify([
        data.pending.map((item) => item.sessionId),
        data.trash.map((item) => item.id),
      ])
    }

    function createApp(ctx) {
      const listeners = new Set()
      let snapshot = {
        phase: 'loading', data: null, error: null,
        dialog: null, busy: false, dialogError: null,
        actionBusy: null, toast: null,
      }
      let loadPromise = null
      let pollTimer = null
      let toastTimer = null
      let toastSeq = 0
      let disposed = false

      const t = () => dictFor(ctx)
      const patch = (next) => {
        if (disposed) return
        snapshot = { ...snapshot, ...next }
        for (const listener of listeners) { try { listener() } catch { /* another slot's problem */ } }
      }
      const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener) }
      const get = () => snapshot

      async function refreshSessions() {
        try {
          await ctx.sessionsList.refresh()
        } catch (error) {
          console.warn('[vivace-coda] session list refresh failed:', error)
        }
      }

      function applyData(raw, options = {}) {
        const data = normalizeRemoteState(raw)
        const previous = snapshot.data
        const changedIds = !previous || idSignature(previous) !== idSignature(data)
        const same = previous && JSON.stringify(previous) === JSON.stringify(data)
        if (same) {
          if (snapshot.phase !== 'ready' || snapshot.error !== null) patch({ phase: 'ready', error: null })
        } else {
          patch({ phase: 'ready', data, error: null })
        }
        if (options.sessions || changedIds) void refreshSessions()
      }

      async function load(silent) {
        if (loadPromise) return loadPromise
        loadPromise = (async () => {
          try {
            const raw = await call(ctx, 'vivace-coda.state', {})
            applyData(raw)
          } catch (error) {
            if (!silent || !snapshot.data) patch({ phase: 'error', error: statusText(error, t()) })
          } finally { loadPromise = null }
        })()
        return loadPromise
      }

      function showToast(text, tone) {
        const id = ++toastSeq
        const kind = tone || 'success'
        if (toastTimer !== null) clearTimeout(toastTimer)
        patch({ toast: { id, text, tone: kind } })
        toastTimer = setTimeout(() => {
          toastTimer = null
          if (snapshot.toast && snapshot.toast.id === id) patch({ toast: null })
        }, kind === 'error' ? 6500 : 4600)
      }

      function openDeleteDialog(sessionId, title) {
        if (snapshot.busy || snapshot.dialog) return
        patch({ dialog: { kind: 'delete', sessionId, title: String(title || '').trim().slice(0, 200) }, dialogError: null })
      }

      function requestPurge(entry) {
        if (snapshot.busy || snapshot.dialog) return
        patch({ dialog: { kind: 'purge', entryId: entry.id, title: entry.title || '' }, dialogError: null })
      }

      function requestEmpty() {
        if (snapshot.busy || snapshot.dialog) return
        const count = snapshot.data ? snapshot.data.trash.length : 0
        if (count === 0) return
        patch({ dialog: { kind: 'empty', count }, dialogError: null })
      }

      function closeDialog() {
        if (snapshot.busy) return
        patch({ dialog: null, dialogError: null })
      }

      async function confirmDialog() {
        const dialog = snapshot.dialog
        if (!dialog || snapshot.busy) return
        patch({ busy: true, dialogError: null })
        try {
          let raw
          let message = ''
          let tone = 'success'
          if (dialog.kind === 'delete') {
            raw = await call(ctx, 'vivace-coda.delete', { sessionId: dialog.sessionId, title: dialog.title || '' })
            if (raw.outcome === 'pending') { message = t().toastPending; tone = 'info' } else { message = t().toastTrashed }
          } else if (dialog.kind === 'purge') {
            raw = await call(ctx, 'vivace-coda.purge', { entryId: dialog.entryId })
            message = t().toastPurged
          } else if (dialog.kind === 'empty') {
            raw = await call(ctx, 'vivace-coda.emptyTrash', {})
            const failed = Array.isArray(raw.failed) ? raw.failed.length : 0
            if (failed > 0) { message = fmt(t().toastEmptiedPartial, { n: raw.removed || 0, failed }); tone = 'error' } else { message = fmt(t().toastEmptied, { n: raw.removed || 0 }) }
          }
          patch({ busy: false, dialog: null, dialogError: null })
          if (raw) applyData(raw, { sessions: dialog.kind === 'delete' })
          if (message) showToast(message, tone)
        } catch (error) {
          patch({ busy: false, dialogError: statusText(error, t()) })
        }
      }

      async function runInline(busyKey, operation, success) {
        if (snapshot.actionBusy) return false
        patch({ actionBusy: busyKey })
        try {
          const raw = await operation()
          patch({ actionBusy: null })
          applyData(raw, { sessions: true })
          const message = typeof success === 'function' ? success(raw) : success
          if (message) showToast(message.text || message, message.tone || 'success')
          return true
        } catch (error) {
          patch({ actionBusy: null })
          showToast(statusText(error, t()), 'error')
          return false
        }
      }

      function cancelPending(sessionId) {
        return runInline('pending:' + sessionId, () => call(ctx, 'vivace-coda.cancelPending', { sessionId }), t().toastCancelled)
      }

      function restoreEntry(entryId) {
        const tt = t()
        return runInline('restore:' + entryId, () => call(ctx, 'vivace-coda.restore', { entryId }), (raw) => {
          if (raw.warning === 'ATTACH_FAILED') return { text: tt.toastRestoredUngrouped, tone: 'info' }
          if (raw.warning) return { text: tt.toastRestoredWarning, tone: 'info' }
          return tt.toastRestored
        })
      }

      async function saveConfig(input) {
        const raw = await call(ctx, 'vivace-coda.setConfig', input)
        applyData(raw, { sessions: false })
        return raw
      }

      function retryLoad() {
        patch({ phase: 'loading', error: null })
        return load(false)
      }

      function start() {
        void load(false)
        pollTimer = setInterval(() => {
          try { if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return } catch { /* ignore */ }
          void load(true)
        }, POLL_MS)
        if (pollTimer && typeof pollTimer.unref === 'function') pollTimer.unref()
      }

      function dispose() {
        disposed = true
        if (pollTimer !== null) { clearInterval(pollTimer); pollTimer = null }
        if (toastTimer !== null) { clearTimeout(toastTimer); toastTimer = null }
        listeners.clear()
      }

      return {
        subscribe, get, start, dispose,
        openDeleteDialog, requestPurge, requestEmpty, closeDialog, confirmDialog,
        cancelPending, restoreEntry, saveConfig, retryLoad,
      }
    }

    function useUi(app) {
      return useSyncExternalStore(app.subscribe, app.get, app.get)
    }

    // ------------------------------------------------------------------ icons

    function TrashGlyph({ size = 16 }) {
      return h('svg', {
        width: size, height: size, viewBox: '3 3 18 18', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      },
        h('path', { d: 'M4 7h16' }),
        h('path', { d: 'M9.5 7V4.8h5V7' }),
        h('path', { d: 'M6.5 7l.9 12.2h9.2L17.5 7' }),
        h('path', { d: 'M10 11v5M14 11v5' }),
      )
    }

    function NoteCheckGlyph({ size = 15 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      },
        h('path', { d: 'M5 12.5l4.2 4.2L19 7' }),
      )
    }

    function NoteDot() {
      return h('span', { className: 'vc-toast-dot', 'aria-hidden': 'true' })
    }

    // ------------------------------------------------------------- overlay

    function dialogCopy(dialog, ui, t) {
      if (dialog.kind === 'delete') {
        const title = dialog.title || t.untitled
        return {
          title: t.dialogDeleteTitle,
          body: fmt(t.dialogDeleteBody, { title }),
          paragraphs: [t.dialogDeleteCore, t.dialogDeleteHot],
          confirm: t.dialogConfirmDelete,
          danger: false,
        }
      }
      if (dialog.kind === 'purge') {
        return {
          title: t.dialogPurgeTitle,
          body: fmt(t.dialogPurgeBody, { title: dialog.title || t.untitled }),
          paragraphs: [],
          confirm: t.dialogConfirmPurge,
          danger: true,
        }
      }
      return {
        title: t.dialogEmptyTitle,
        body: fmt(t.dialogEmptyBody, { n: dialog.count ?? (ui.data ? ui.data.trash.length : 0) }),
        paragraphs: [],
        confirm: t.dialogConfirmEmpty,
        danger: true,
      }
    }

    function CodaOverlay({ ctx, app }) {
      const ui = useUi(app)
      const t = dictFor(ctx)
      const dialog = ui.dialog
      useEffect(() => {
        if (!dialog) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && !ui.busy) {
            event.preventDefault()
            event.stopPropagation()
            app.closeDialog()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [dialog, ui.busy, app])
      if (!dialog && !ui.toast) return null
      let dialogNode = null
      if (dialog) {
        const copy = dialogCopy(dialog, ui, t)
        dialogNode = h('div', {
          className: 'vc-backdrop',
          onMouseDown: (event) => { if (event.target === event.currentTarget) app.closeDialog() },
        },
          h('div', {
            className: 'vc-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vc-dialog-title',
          },
            h('div', { className: 'vc-dialog-icon' + (copy.danger ? ' vc-dialog-icon-danger' : '') }, h(TrashGlyph, { size: 20 })),
            h('h3', { className: 'vc-dialog-title', id: 'vc-dialog-title' }, copy.title),
            h('p', { className: 'vc-dialog-body' }, copy.body),
            ...copy.paragraphs.map((text, index) => h('p', { className: 'vc-dialog-text', key: index }, text)),
            ui.dialogError ? h('p', { className: 'vc-form-error', role: 'alert' }, ui.dialogError) : null,
            h('div', { className: 'vc-dialog-actions' },
              h('button', { type: 'button', className: 'vc-btn', disabled: ui.busy, autoFocus: true, onClick: () => app.closeDialog() }, t.dialogCancel),
              h('button', {
                type: 'button', className: 'vc-btn ' + (copy.danger ? 'vc-btn-danger-solid' : 'vc-btn-primary'),
                disabled: ui.busy, onClick: () => { void app.confirmDialog() },
              }, ui.busy ? t.dialogWorking : copy.confirm),
            ),
          ),
        )
      }
      const layer = h(React.Fragment, null,
        dialogNode,
        ui.toast ? h('div', {
          className: 'vc-toast vc-toast-' + ui.toast.tone, role: 'status', 'aria-live': 'polite',
        }, ui.toast.tone === 'success' ? h(NoteCheckGlyph) : h(NoteDot), h('span', null, ui.toast.text)) : null,
      )
      // Settings renders its modal into document.body at z-index 1000. A layer
      // mounted inside the app root would stay underneath it, hiding purge and
      // empty-bin confirmations behind the settings panel. Portal to body too.
      return typeof document === 'undefined' ? null : ReactDOM.createPortal(layer, document.body)
    }

    // ----------------------------------------------------------- settings page

    function SettingsIcon({ size = 18 }) {
      return h(TrashGlyph, { size })
    }

    function EmptyTrashArt() {
      return h('div', { className: 'vc-empty-art', 'aria-hidden': 'true' }, h(TrashGlyph, { size: 26 }))
    }

    function CodaSettingsPage({ ctx, app }) {
      const ui = useUi(app)
      const t = dictFor(ctx)
      const data = ui.data
      const savedDays = data?.config?.autoCleanDays ?? 7
      const enabled = data?.config?.autoCleanEnabled === true
      const [daysDraft, setDaysDraft] = useState(String(savedDays))
      const [configError, setConfigError] = useState(null)
      const [savingConfig, setSavingConfig] = useState(false)

      useEffect(() => { setDaysDraft(String(savedDays)) }, [savedDays])

      const toggleAuto = useCallback(async () => {
        if (savingConfig || !data) return
        setSavingConfig(true)
        setConfigError(null)
        try {
          await app.saveConfig({ autoCleanEnabled: !enabled, autoCleanDays: savedDays })
        } catch (error) {
          setConfigError(statusText(error, t))
        } finally { setSavingConfig(false) }
      }, [app, data, enabled, savedDays, savingConfig])

      const commitDays = useCallback(async () => {
        if (savingConfig || !data) return
        const raw = String(daysDraft).trim()
        const numeric = raw === '' ? NaN : Number(raw)
        if (!Number.isFinite(numeric)) {
          setConfigError(t.daysInvalid)
          setDaysDraft(String(savedDays))
          return
        }
        const rounded = Math.round(numeric)
        const clamped = Math.min(MAX_DAYS, Math.max(MIN_DAYS, rounded))
        setDaysDraft(String(clamped))
        if (clamped === savedDays) { setConfigError(null); return }
        setConfigError(null)
        setSavingConfig(true)
        try {
          await app.saveConfig({ autoCleanEnabled: enabled, autoCleanDays: clamped })
        } catch (error) {
          setConfigError(statusText(error, t))
          setDaysDraft(String(savedDays))
        } finally { setSavingConfig(false) }
      }, [app, data, daysDraft, enabled, savedDays, savingConfig])

      if (!data) {
        if (ui.phase === 'error') {
          return h('div', { className: 'vc-page' },
            h('div', { className: 'vc-empty' },
              h('div', { className: 'vc-empty-title' }, t.stateFailed),
              h('p', { className: 'vc-empty-hint' }, ui.error || t.errGeneric),
              h('button', { type: 'button', className: 'vc-btn', onClick: () => { void app.retryLoad() } }, t.retry),
            ),
          )
        }
        return h('div', { className: 'vc-page' }, h('div', { className: 'vc-empty' }, h('p', { className: 'vc-empty-hint' }, t.stateLoading)))
      }

      const pending = data.pending
      const trash = data.trash
      const totalBytes = trash.reduce((sum, entry) => sum + (Number.isFinite(entry.sizeBytes) ? entry.sizeBytes : 0), 0)
      const anyInlineBusy = Boolean(ui.actionBusy)

      const autoCard = h('section', { className: 'vc-card' },
        h('div', { className: 'vc-card-head' },
          h('div', { className: 'vc-card-head-text' },
            h('h3', { className: 'vc-card-title' }, t.autoTitle),
            h('p', { className: 'vc-card-desc' }, t.autoDesc),
          ),
          h('button', {
            type: 'button', role: 'switch', 'aria-checked': enabled, 'aria-label': t.autoTitle,
            className: 'vc-switch' + (enabled ? ' vc-switch-on' : ''), disabled: savingConfig, onClick: () => { void toggleAuto() },
          }, h('span', { className: 'vc-switch-knob' })),
        ),
        h('div', { className: 'vc-days-row' },
          h('label', { className: 'vc-days-label', htmlFor: 'vc-days' }, t.daysLabel),
          h('input', {
            id: 'vc-days', className: 'vc-input vc-days-input', type: 'number', min: MIN_DAYS, max: MAX_DAYS, step: 1,
            value: daysDraft, disabled: savingConfig, 'aria-label': t.daysLabel,
            onChange: (event) => setDaysDraft(event.target.value),
            onBlur: () => { void commitDays() },
            onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } },
          }),
          h('span', { className: 'vc-days-unit' }, t.daysUnit),
          savingConfig ? h('span', { className: 'vc-saving' }, t.saving) : null,
        ),
        h('p', { className: 'vc-hint' }, t.daysHint),
        h('p', { className: 'vc-hint vc-hint-strong' }, enabled
          ? (data.nextCheckAt ? fmt(t.nextCheck, { time: formatTime(data.nextCheckAt, ctx) }) : t.autoOnHint)
          : t.autoOffHint),
        configError ? h('p', { className: 'vc-form-error', role: 'alert' }, configError) : null,
      )

      const pendingSection = h('section', { className: 'vc-card' },
        h('div', { className: 'vc-section-head' },
          h('div', null,
            h('h3', { className: 'vc-section-title' }, t.pendingTitle),
            h('span', { className: 'vc-count' }, pending.length > 0 ? fmt(t.pendingCount, { n: pending.length }) : t.pendingEmpty),
          ),
        ),
        pending.length === 0 ? null : h('div', { className: 'vc-list' },
          pending.map((record) => {
            const busy = ui.actionBusy === 'pending:' + record.sessionId
            return h('div', { className: 'vc-row', key: record.sessionId },
              h('div', { className: 'vc-icon-box vc-icon-pending' }, h(TrashGlyph, { size: 16 })),
              h('div', { className: 'vc-row-main' },
                h('div', { className: 'vc-row-title' }, record.title || t.untitled),
                h('div', { className: 'vc-row-meta' },
                  h('span', null, fmt(t.pendingAt, { time: formatTime(record.requestedAt, ctx) })),
                  h('span', null, record.wasArchived ? t.pendingOrigArchived : t.pendingOrigActive),
                ),
              ),
              h('div', { className: 'vc-row-actions' },
                h('button', {
                  type: 'button', className: 'vc-btn', disabled: anyInlineBusy || ui.busy,
                  onClick: () => { void app.cancelPending(record.sessionId) },
                }, busy ? t.pendingCancelling : t.pendingCancel),
              ),
            )
          }),
        ),
        pending.length === 0 ? null : h('p', { className: 'vc-hint' }, t.pendingNote),
      )

      const trashSection = h('section', { className: 'vc-card vc-card-grow' },
        h('div', { className: 'vc-section-head vc-section-head-trash' },
          h('div', null,
            h('h3', { className: 'vc-section-title' }, t.trashTitle),
            h('span', { className: 'vc-count' }, fmt(t.trashSummary, { n: trash.length, size: formatBytes(totalBytes) })),
          ),
          h('button', {
            type: 'button', className: 'vc-btn vc-btn-danger', disabled: anyInlineBusy || ui.busy || trash.length === 0,
            onClick: () => app.requestEmpty(),
          }, t.clearAll),
        ),
        trash.length === 0
          ? h('div', { className: 'vc-empty vc-empty-trash' },
              h(EmptyTrashArt),
              h('div', { className: 'vc-empty-title' }, t.trashEmptyTitle),
              h('p', { className: 'vc-empty-hint' }, t.trashEmptyHint),
            )
          : h('div', { className: 'vc-list' },
              trash.map((entry) => {
                const restoring = ui.actionBusy === 'restore:' + entry.id
                const workspaceName = entry.workspaceTitle || t.trashUngrouped
                return h('div', { className: 'vc-row vc-row-trash', key: entry.id },
                  h('div', { className: 'vc-icon-box vc-icon-trash' }, h(TrashGlyph, { size: 16 })),
                  h('div', { className: 'vc-row-main' },
                    h('div', { className: 'vc-row-title', title: entry.title || t.untitled }, entry.title || t.untitled),
                    h('div', { className: 'vc-row-meta' },
                      h('span', null, fmt(t.trashDeletedAt, { time: formatTime(entry.deletedAt, ctx) })),
                      h('span', null, formatBytes(entry.sizeBytes)),
                      h('span', null, fmt(t.trashWorkspace, { name: workspaceName })),
                    ),
                    entry.cleanupPending ? h('div', { className: 'vc-row-warning' }, t.trashCleanupPending) : null,
                  ),
                  h('div', { className: 'vc-row-actions' },
                    h('button', {
                      type: 'button', className: 'vc-btn vc-btn-primary-outline', disabled: anyInlineBusy || ui.busy,
                      onClick: () => { void app.restoreEntry(entry.id) },
                    }, restoring ? t.trashRestoring : t.trashRestore),
                    h('button', {
                      type: 'button', className: 'vc-btn vc-btn-danger', disabled: anyInlineBusy || ui.busy,
                      onClick: () => app.requestPurge(entry),
                    }, t.trashPurge),
                  ),
                )
              }),
            ),
      )

      return h('div', { className: 'vc-page' },
        h('div', { className: 'vc-head' },
          h('div', null,
            h('h2', { className: 'vc-title' }, t.pageTitle),
            h('p', { className: 'vc-subtitle' }, t.pageSubtitle),
          ),
        ),
        h('div', { className: 'vc-note' }, h('span', { className: 'vc-note-mark', 'aria-hidden': 'true' }, '♪'), h('span', null, t.onlyCoreNote)),
        autoCard,
        pendingSection,
        trashSection,
      )
    }

    // -------------------------------------------------------------------- css

    const CSS = `
.vc-page { display:flex; flex-direction:column; gap:16px; width:100%; box-sizing:border-box; padding:2px 0 28px; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.55; }
.vc-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.vc-title { margin:0; font-size:20px; font-weight:680; letter-spacing:-.01em; }
.vc-subtitle { margin:5px 0 0; font-size:12.5px; color:var(--dsw-alias-label-secondary); line-height:1.6; }
.vc-note { display:flex; gap:8px; align-items:flex-start; padding:9px 12px; border-radius:10px; border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary, #6373ff) 24%, var(--dsw-alias-border-l1)); background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6373ff) 7%, transparent); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:1.55; }
.vc-note-mark { flex:none; color:var(--dsw-alias-brand-primary, #6373ff); font-weight:700; font-size:13px; line-height:1.5; }
.vc-card { display:flex; flex-direction:column; gap:11px; padding:15px 16px; border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 62%, transparent); }
.vc-card-grow { flex:1; min-height:150px; }
.vc-card-head { display:flex; align-items:flex-start; gap:14px; justify-content:space-between; }
.vc-card-head-text { min-width:0; }
.vc-card-title, .vc-section-title { margin:0; font-size:14px; font-weight:660; }
.vc-card-desc { margin:4px 0 0; font-size:12px; color:var(--dsw-alias-label-secondary); line-height:1.55; }
.vc-switch { flex:none; position:relative; width:40px; height:23px; margin-top:1px; padding:0; border-radius:999px; border:1px solid var(--dsw-alias-border-l2); background:color-mix(in srgb, var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)) 28%, transparent); cursor:pointer; transition:background .16s ease, border-color .16s ease; }
.vc-switch:disabled { opacity:.55; cursor:default; }
.vc-switch-knob { position:absolute; top:2px; left:2px; width:17px; height:17px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.28); transition:transform .16s ease; }
.vc-switch-on { background:var(--dsw-alias-brand-primary, #5b6bff); border-color:var(--dsw-alias-brand-primary, #5b6bff); }
.vc-switch-on .vc-switch-knob { transform:translateX(17px); }
.vc-days-row { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.vc-days-label { font-size:12px; font-weight:600; color:var(--dsw-alias-label-secondary); }
.vc-input { box-sizing:border-box; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 72%, transparent); color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; padding:5px 8px; outline:none; }
.vc-input:focus { border-color:var(--dsw-alias-brand-primary, #5b6bff); box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary, #5b6bff) 14%, transparent); }
.vc-days-input { width:72px; text-align:center; font-variant-numeric:tabular-nums; }
.vc-days-unit { font-size:12px; color:var(--dsw-alias-label-secondary); }
.vc-saving { font-size:11px; color:var(--dsw-alias-label-secondary); }
.vc-hint { margin:0; font-size:11.5px; color:var(--dsw-alias-label-secondary); line-height:1.55; }
.vc-hint-strong { color:var(--dsw-alias-label-primary); font-size:12px; }
.vc-section-head { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:26px; }
.vc-count { display:block; margin-top:2px; font-size:11px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.vc-list { display:flex; flex-direction:column; gap:8px; }
.vc-row { display:flex; align-items:center; gap:11px; padding:10px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:11px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 48%, transparent); min-width:0; }
.vc-row-trash { align-items:flex-start; }
.vc-icon-box { flex:none; width:32px; height:32px; display:flex; align-items:center; justify-content:center; border-radius:9px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 68%, transparent); color:var(--dsw-alias-label-secondary); }
.vc-icon-pending { color:var(--dsw-alias-state-warn-primary, #c58a2a); background:color-mix(in srgb, var(--dsw-alias-state-warn-primary, #c58a2a) 11%, transparent); }
.vc-icon-trash { color:var(--dsw-alias-brand-primary, #5b6bff); background:color-mix(in srgb, var(--dsw-alias-brand-primary, #5b6bff) 10%, transparent); }
.vc-row-main { flex:1; min-width:0; }
.vc-row-title { font-size:12.5px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.45; }
.vc-row-meta { display:flex; flex-wrap:wrap; gap:2px 10px; margin-top:2px; font-size:11px; color:var(--dsw-alias-label-secondary); line-height:1.5; }
.vc-row-warning { margin-top:4px; font-size:11px; color:var(--dsw-alias-state-warn-primary, #c58a2a); line-height:1.45; }
.vc-row-actions { flex:none; display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:6px; max-width:170px; }
.vc-btn { display:inline-flex; align-items:center; justify-content:center; gap:5px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); padding:5px 11px; font:inherit; font-size:12px; line-height:1.4; cursor:pointer; white-space:nowrap; transition:background .14s ease, border-color .14s ease, color .14s ease; }
.vc-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); border-color:var(--dsw-alias-border-l2); }
.vc-btn:disabled { opacity:.45; cursor:default; }
.vc-btn-primary { background:var(--dsw-alias-label-primary, #1f2328); border-color:transparent; color:var(--dsw-alias-bg-layer-1, #fff); font-weight:640; }
.vc-btn-primary:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-label-primary, #1f2328) 86%, var(--dsw-alias-bg-layer-1, #fff)); border-color:transparent; }
.vc-btn-primary-outline { color:var(--dsw-alias-brand-primary, #5b6bff); border-color:color-mix(in srgb, var(--dsw-alias-brand-primary, #5b6bff) 38%, var(--dsw-alias-border-l1)); }
.vc-btn-primary-outline:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-brand-primary, #5b6bff) 9%, transparent); border-color:var(--dsw-alias-brand-primary, #5b6bff); }
.vc-btn-danger { color:var(--dsw-alias-state-error-primary, #d14545); border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary, #d14545) 30%, var(--dsw-alias-border-l1)); }
.vc-btn-danger:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary, #d14545) 9%, transparent); border-color:var(--dsw-alias-state-error-primary, #d14545); }
.vc-btn-danger-solid { background:var(--dsw-alias-state-error-primary, #d14545); border-color:transparent; color:var(--dsw-alias-bg-layer-1, #fff); font-weight:660; }
.vc-btn-danger-solid:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary, #d14545) 86%, #000); border-color:transparent; }
.vc-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; padding:22px 12px; text-align:center; }
.vc-empty-trash { padding:26px 12px 20px; border:1px dashed color-mix(in srgb, var(--dsw-alias-border-l2) 70%, transparent); border-radius:11px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 26%, transparent); }
.vc-empty-art { display:flex; align-items:center; justify-content:center; width:50px; height:50px; border-radius:15px; margin-bottom:4px; color:var(--dsw-alias-brand-primary, #5b6bff); background:color-mix(in srgb, var(--dsw-alias-brand-primary, #5b6bff) 10%, transparent); }
.vc-empty-title { font-size:13px; font-weight:640; }
.vc-empty-hint { margin:0; max-width:340px; font-size:11.5px; color:var(--dsw-alias-label-secondary); line-height:1.6; }
.vc-form-error { margin:0; padding:7px 9px; border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-state-error-primary, #d14545) 9%, transparent); color:var(--dsw-alias-state-error-primary, #d14545); font-size:11.5px; line-height:1.5; }
.vc-backdrop { position:fixed; inset:0; z-index:1200; display:flex; align-items:center; justify-content:center; padding:20px; box-sizing:border-box; background:rgba(0,0,0,.46); backdrop-filter:blur(2px); -webkit-backdrop-filter:blur(2px); }
.vc-dialog { width:min(440px, calc(100vw - 40px)); box-sizing:border-box; display:flex; flex-direction:column; gap:10px; padding:20px 20px 16px; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius:16px; background:var(--dsw-alias-bg-layer-1, #16181d); background:color-mix(in srgb, var(--dsw-alias-bg-layer-1, #16181d) 97%, #000); backdrop-filter:blur(28px) saturate(150%); -webkit-backdrop-filter:blur(28px) saturate(150%); color:var(--dsw-alias-label-primary, #1f2328); box-shadow:0 28px 80px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.04) inset; font-size:13px; line-height:1.55; }
.vc-dialog-icon { width:38px; height:38px; border-radius:11px; display:flex; align-items:center; justify-content:center; color:var(--dsw-alias-brand-primary, #5b6bff); background:color-mix(in srgb, var(--dsw-alias-brand-primary, #5b6bff) 11%, transparent); }
.vc-dialog-icon-danger { color:var(--dsw-alias-state-error-primary, #d14545); background:color-mix(in srgb, var(--dsw-alias-state-error-primary, #d14545) 10%, transparent); }
.vc-dialog-title { margin:2px 0 0; font-size:16px; font-weight:680; }
.vc-dialog-body { margin:0; font-size:13px; line-height:1.6; overflow-wrap:anywhere; }
.vc-dialog-text { margin:0; font-size:11.5px; line-height:1.6; color:var(--dsw-alias-label-secondary); }
.vc-dialog-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:8px; }
.vc-toast { position:fixed; left:50%; bottom:28px; transform:translateX(-50%); z-index:1300; display:flex; align-items:center; gap:8px; max-width:min(680px, calc(100vw - 32px)); box-sizing:border-box; padding:9px 14px; border-radius:11px; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); background:var(--dsw-alias-bg-layer-1, #16181d); background:color-mix(in srgb, var(--dsw-alias-bg-layer-1, #16181d) 96%, #000); backdrop-filter:blur(20px) saturate(140%); -webkit-backdrop-filter:blur(20px) saturate(140%); color:var(--dsw-alias-label-primary, #1f2328); box-shadow:0 12px 36px rgba(0,0,0,.4); font-size:12.5px; line-height:1.5; pointer-events:none; }
.vc-toast-dot { flex:none; width:8px; height:8px; border-radius:50%; background:currentColor; }
.vc-toast-success { color:var(--dsw-alias-label-primary, #1f2328); }
.vc-toast-success svg { color:var(--dsw-alias-state-success-primary, #2e9b6b); flex:none; }
.vc-toast-info { color:var(--dsw-alias-label-primary, #1f2328); }
.vc-toast-info .vc-toast-dot { background:var(--dsw-alias-brand-primary, #5b6bff); }
.vc-toast-error { color:var(--dsw-alias-state-error-primary, #d14545); border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary, #d14545) 32%, var(--dsw-alias-border-l1)); }
.vc-toast-error .vc-toast-dot { background:var(--dsw-alias-state-error-primary, #d14545); }
.vc-dialog button:focus-visible, .vc-page button:focus-visible { outline:2px solid var(--dsw-alias-brand-primary, #5b6bff); outline-offset:2px; }
@media (max-width: 560px) {
  .vc-row-actions { max-width:118px; }
  .vc-row-meta span { display:block; }
}
`

    // ------------------------------------------------------------------ apply

    const inject = ['vivace']

    function apply(ctx) {
      const vivace = ctx.get('vivace')
      if (!vivace) return
      const app = createApp(vivace)
      ctx.effect(() => vivace.ui.registerStyle(CSS))
      ctx.effect(() => {
        app.start()
        return () => { app.dispose() }
      })

      // Native structured action pinned in the footer after built-in rows.
      // The legacy menu slot would always render above archive (order 600,
      // afterContent), so it cannot put destructive cleanup last.
      ctx.effect(() => vivace.contextMenu.registerSessionAction({
        id: 'vivace-coda.delete',
        actionId: 'delete',
        order: 1000,
        iconKey: 'vivace-coda.delete',
        danger: true,
        afterContent: true,
        separatorBefore: true,
        label: () => dictFor(vivace).menuDelete,
        run: ({ sessionId, title }) => { app.openDeleteDialog(sessionId, title || '') },
      }))

      ctx.effect(() => vivace.ui.registerSlot('contextMenu.icon', {
        key: 'vivace-coda.delete',
      }, () => h(TrashGlyph, { size: 14 })))

      ctx.effect(() => vivace.ui.registerSlot('overlay', {
        id: 'vivace-coda',
        order: 80,
      }, (props) => h(CodaOverlay, { ...props, ctx: vivace, app })))

      ctx.effect(() => vivace.ui.registerSlot('settings.page', {
        id: 'vivace-coda',
        order: 900,
        label: () => dictFor(vivace).nav,
      }, (props) => h(CodaSettingsPage, { ...props, ctx: vivace, app })))

      ctx.effect(() => vivace.ui.registerSlot('settings.icon', {
        id: 'vivace-coda',
        order: 900,
      }, (props) => h(SettingsIcon, { size: props?.size || 18 })))
    }

    return { inject, apply }
  },
})
