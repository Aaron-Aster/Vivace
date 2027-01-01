/**
 * Vivace Tutti — browser compatibility base.
 *
 * The only Vivace client bundle that reads DSH client services directly.
 * Feature plugins inject the `vivace` service provided here.
 */
window.__ModuleLoader__.load({
  id: 'dsh-vivace-tutti',
  factory() {
    const API_VERSION = 1
    const hostWindow = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : {})
    const SESSION_LIST_WATCHDOG = {
      retryMs: 5000,
      reloadMs: 12000,
      guardMs: 120000,
      storageKey: 'vivace.tutti.sessionListReloadAt',
    }
    const SLOT_MAP = {
      'input.toolbar.left': 'conversation.input.left',
      'input.toolbar.right': 'conversation.input.right',
      overlay: 'shell.overlay',
      'settings.page': 'settings.section',
      'settings.icon': 'settings.section.icon',
      'contextMenu.icon': 'contextMenu.icon',
      'model.label': 'conversation.input.model.label',
      'model.options': 'conversation.input.model.options',
      'model.pane': 'conversation.input.model.pane',
    }

    return {
      inject: ['slots', 'connection', 'locale'],
      apply(ctx) {
        const codeError = (code, detail) => {
          const error = new Error(detail ? `${code}: ${detail}` : code)
          error.code = code
          return error
        }
        const getService = (name) => {
          try { return typeof ctx.get === 'function' ? ctx.get(name) : undefined } catch { return undefined }
        }
        const slots = ctx.slots
        const FULLSCREEN_MENU_CSS = 'html[data-fullscreen] [data-windows-menu] { display: flex !important; }'

        // --------------------------------------------------------------- UI
        function registerSlot(logicalName, options, Component) {
          const officialName = SLOT_MAP[logicalName]
          if (!officialName) throw codeError('UNKNOWN_SLOT', logicalName)
          if (!slots || typeof slots.inject !== 'function' || typeof slots.register !== 'function') {
            return () => {}
          }
          const registration = { ...(options || {}), name: officialName }
          return slots.inject(officialName, () => slots.register(registration, Component))
        }

        function registerStyle(cssText) {
          if (typeof document === 'undefined' || !document.head) return () => {}
          const el = document.createElement('style')
          el.textContent = String(cssText ?? '')
          document.head.append(el)
          return () => { try { el.remove() } catch { /* already gone */ } }
        }

        function openSettings(sectionId) {
          const service = getService('settingsNavigation')
          if (!service || typeof service.open !== 'function' || typeof sectionId !== 'string' || !sectionId) return false
          try {
            service.open({ section: sectionId })
            return true
          } catch {
            return false
          }
        }

        // ------------------------------------------------------- session list
        async function refreshSessionList() {
          const service = getService('sessions')
          if (!service || typeof service.refresh !== 'function') return false
          await service.refresh()
          return true
        }

        // ------------------------------------------------------- model selection
        // Feature plugins only see this stable facade; the official client
        // services stay inside the base package.
        const modelDirectoryCache = new Map()
        function modelService() {
          return getService('modelDirectories')
        }
        function modelDirectory(sessionId) {
          if (typeof sessionId !== 'string' || !sessionId) return null
          const service = modelService()
          if (!service || typeof service.directoryFor !== 'function') return null
          if (modelDirectoryCache.has(sessionId)) return modelDirectoryCache.get(sessionId)
          let directory = null
          try { directory = service.directoryFor(sessionId) } catch { directory = null }
          if (!directory || !directory.store || typeof directory.store.getSnapshot !== 'function') return null
          const facade = {
            getSnapshot: () => directory.store.getSnapshot(),
            subscribe: (listener) => directory.store.subscribe(listener),
            load: () => directory.load(),
            select: (selection) => directory.select(selection),
          }
          modelDirectoryCache.set(sessionId, facade)
          return facade
        }
        async function readModelCatalog() {
          const service = modelService()
          if (!service || typeof service.readCatalog !== 'function') return null
          try { return await service.readCatalog() } catch { return null }
        }
        function modelCatalogState() {
          const service = modelService()
          return service && service.catalogState ? service.catalogState : null
        }

        // DSH 0.4.0-rc.2 only pulls the full Session list once when the
        // connection becomes ready. If that first pull fails or stalls, the
        // public list store stays in phase "pending" and the sidebar looks
        // empty until the user reloads the window. Retry the pull once, then
        // reload the renderer once (rate-limited) as the same recovery a
        // manual Ctrl+R performs. A ready list disarms the watchdog.
        function installSessionListWatchdog() {
          const service = getService('sessions')
          const list = service && service.list
          if (!list || typeof list.getSnapshot !== 'function' || typeof list.subscribe !== 'function') return undefined
          const phaseOf = () => {
            try { return list.getSnapshot()?.phase } catch { return 'error' }
          }
          if (phaseOf() === 'ready') return undefined
          let stopped = false
          let timer = null
          let unsubscribe = null
          let stage = 'retry'
          const stop = () => {
            if (stopped) return
            stopped = true
            if (timer !== null) { clearTimeout(timer); timer = null }
            try { unsubscribe?.() } catch { /* best effort */ }
            unsubscribe = null
          }
          function arm(ms) {
            if (timer !== null) clearTimeout(timer)
            timer = setTimeout(tick, ms)
            if (timer && typeof timer.unref === 'function') timer.unref()
          }
          function reloadOnce() {
            let storage
            try { storage = hostWindow.sessionStorage } catch { storage = null }
            if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return false
            try {
              const last = Number(storage.getItem(SESSION_LIST_WATCHDOG.storageKey) || 0)
              const now = Date.now()
              if (Number.isFinite(last) && last > 0 && now - last < SESSION_LIST_WATCHDOG.guardMs) return false
              storage.setItem(SESSION_LIST_WATCHDOG.storageKey, String(now))
            } catch { return false }
            try {
              const location = hostWindow.location
              if (!location || typeof location.reload !== 'function') return false
              location.reload()
              return true
            } catch { return false }
          }
          function tick() {
            timer = null
            if (stopped) return
            if (phaseOf() === 'ready') { stop(); return }
            if (stage === 'retry') {
              stage = 'reload'
              Promise.resolve().then(() => refreshSessionList()).catch(() => {})
              arm(Math.max(0, SESSION_LIST_WATCHDOG.reloadMs - SESSION_LIST_WATCHDOG.retryMs))
              return
            }
            if (!reloadOnce()) stop()
          }
          try {
            unsubscribe = list.subscribe(() => {
              if (phaseOf() === 'ready') stop()
            })
          } catch { unsubscribe = null }
          arm(SESSION_LIST_WATCHDOG.retryMs)
          return stop
        }

        // ----------------------------------------------------------- locale
        function activeLocale() {
          try { return String(ctx.locale.getSnapshot().active || 'zh') } catch { return 'zh' }
        }

        // -------------------------------------------------------------- RPC
        async function rpcCall(method, payload, signal) {
          if (!ctx.connection || typeof ctx.connection.rpc?.call !== 'function') {
            throw codeError('CAPABILITY_UNAVAILABLE', 'connection.rpc')
          }
          const response = await ctx.connection.rpc.call('/api', method, payload, signal)
          if (!response || response.ok !== true) throw new Error(response?.error?.message || 'request failed')
          return response.value
        }

        // ----------------------------------------------------------- workspace
        const selectionListeners = new Set()
        let selectedSessionId = null

        function emitSelection() {
          for (const listener of [...selectionListeners]) {
            try { listener(selectedSessionId) } catch { /* listener owns its error */ }
          }
        }

        function directSelection() {
          try {
            const ws = getService('uiWorkspace')
            const selection = ws && ws.selection
            return selection && typeof selection.getSnapshot === 'function' ? selection : null
          } catch { return null }
        }

        function readSelection(selection) {
          try { return selection?.getSnapshot()?.sessionId ?? null } catch { return null }
        }

        function currentSessionId() {
          const direct = directSelection()
          if (direct) {
            const live = readSelection(direct)
            if (live !== null || selectedSessionId === null) return live
          }
          return selectedSessionId
        }

        function subscribeSelectedSession(listener) {
          if (typeof listener !== 'function') throw codeError('INVALID_ARGUMENT', 'selection-listener')
          selectionListeners.add(listener)
          try { listener(currentSessionId()) } catch { /* listener owns its error */ }
          return () => { selectionListeners.delete(listener) }
        }

        // uiWorkspace may register slightly later than the foundation plugin;
        // inject waits for it and keeps the selected-session fan-out alive.
        if (typeof ctx.inject === 'function') {
          ctx.inject(['uiWorkspace'], (subCtx) => {
            subCtx.effect(() => {
              let selection = null
              try {
                const ws = subCtx.uiWorkspace ?? getService('uiWorkspace')
                selection = ws && ws.selection
              } catch { selection = null }
              if (!selection || typeof selection.getSnapshot !== 'function') return undefined
              const update = () => {
                selectedSessionId = readSelection(selection)
                emitSelection()
              }
              update()
              let unsubscribe = null
              try { unsubscribe = typeof selection.subscribe === 'function' ? selection.subscribe(update) : null } catch { unsubscribe = null }
              return () => {
                try { unsubscribe?.() } catch { /* best effort */ }
                selectedSessionId = null
                emitSelection()
              }
            }, 'vivace: selected session')
          })
        }

        // ------------------------------------------------------- context menu
        const menuActions = new Set()
        const activeMenuDisposers = new Map()
        let contextMenuService = null

        function registerContribution(contextMenus, definition) {
          if (!definition || typeof definition.id !== 'string' || !definition.id) throw codeError('INVALID_ARGUMENT', 'context-menu-action')
          const contribution = {
            id: definition.id,
            target: 'session',
            order: Number.isFinite(definition.order) ? definition.order : 1000,
            resolve: (target) => {
              if (!target || typeof target.sessionId !== 'string' || !target.sessionId) return []
              if (typeof definition.visible === 'function' && !definition.visible({ sessionId: target.sessionId, title: target.displayTitle || '' })) return []
              const action = {
                id: typeof definition.actionId === 'string' && definition.actionId ? definition.actionId : 'action',
                label: typeof definition.label === 'function' ? String(definition.label() ?? '') : String(definition.label ?? ''),
                danger: definition.danger === true,
                afterContent: definition.afterContent === true,
                separatorBefore: definition.separatorBefore === true,
                run: () => definition.run({ sessionId: target.sessionId, title: target.displayTitle || '' }),
              }
              if (definition.iconKey) action.icon = { key: definition.iconKey }
              return [action]
            },
          }
          return contextMenus.register(contribution)
        }

        function syncMenuActions() {
          if (!contextMenuService) return
          for (const [definition, dispose] of [...activeMenuDisposers]) {
            if (menuActions.has(definition)) continue
            activeMenuDisposers.delete(definition)
            try { dispose?.() } catch { /* best effort */ }
          }
          for (const definition of menuActions) {
            if (activeMenuDisposers.has(definition)) continue
            try {
              const dispose = registerContribution(contextMenuService, definition)
              activeMenuDisposers.set(definition, typeof dispose === 'function' ? dispose : () => {})
            } catch { /* an unavailable menu must not break the page */ }
          }
        }

        function clearMenuDisposers() {
          for (const dispose of activeMenuDisposers.values()) {
            try { dispose?.() } catch { /* best effort */ }
          }
          activeMenuDisposers.clear()
        }

        function bindContextMenuService(service) {
          const next = service && typeof service.register === 'function' ? service : null
          if (next !== contextMenuService) {
            clearMenuDisposers()
            contextMenuService = next
          }
          syncMenuActions()
        }

        function registerSessionAction(definition) {
          if (!definition || typeof definition.id !== 'string' || !definition.id) throw codeError('INVALID_ARGUMENT', 'context-menu-action')
          menuActions.add(definition)
          syncMenuActions()
          return () => {
            menuActions.delete(definition)
            const dispose = activeMenuDisposers.get(definition)
            activeMenuDisposers.delete(definition)
            try { dispose?.() } catch { /* best effort */ }
          }
        }

        // contextMenus is optional: bind late when it appears, and drop cleanly
        // when its provider unloads.
        if (typeof ctx.inject === 'function') {
          ctx.inject(['contextMenus'], (subCtx) => {
            subCtx.effect(() => {
              let service = null
              try { service = subCtx.contextMenus ?? getService('contextMenus') } catch { service = null }
              bindContextMenuService(service)
              return () => { bindContextMenuService(null) }
            }, 'vivace: context menu binding')
          })
        } else {
          bindContextMenuService(getService('contextMenus'))
        }

        // DSH desktop hides its preload caption menubar (应用/编辑) through
        // html[data-fullscreen]. Keep the menubar host visible while fullscreen;
        // the outer document rule overrides the shadow root's :host rule.
        if (typeof ctx.effect === 'function') {
          ctx.effect(() => registerStyle(FULLSCREEN_MENU_CSS), 'vivace: fullscreen caption menu')
          ctx.effect(() => installSessionListWatchdog(), 'vivace: session list watchdog')
        } else {
          registerStyle(FULLSCREEN_MENU_CSS)
          installSessionListWatchdog()
        }

        const vivace = {
          apiVersion: API_VERSION,
          capabilities() {
            const contextMenus = getService('contextMenus')
            return {
              apiVersion: API_VERSION,
              ui: Boolean(slots && typeof slots.inject === 'function' && typeof slots.register === 'function'),
              rpc: Boolean(ctx.connection && typeof ctx.connection.rpc?.call === 'function'),
              locale: Boolean(ctx.locale && typeof ctx.locale.getSnapshot === 'function'),
              selection: Boolean(directSelection() || selectedSessionId !== null),
              contextMenu: Boolean(contextMenus && typeof contextMenus.register === 'function'),
              sessionList: Boolean(getService('sessions')?.refresh),
              modelSelection: Boolean(modelService()),
              settingsNavigation: Boolean(getService('settingsNavigation')?.open),
            }
          },
          locale: { active: activeLocale },
          rpc: { call: rpcCall },
          ui: { registerSlot, registerStyle, openSettings },
          selection: {
            current: currentSessionId,
            subscribe: subscribeSelectedSession,
          },
          sessionsList: { refresh: refreshSessionList },
          contextMenu: { registerSessionAction },
          model: {
            available: () => Boolean(modelService()),
            directory: modelDirectory,
            readCatalog: readModelCatalog,
            catalogState: modelCatalogState,
          },
        }

        ctx.provide('vivace', vivace)
      },
    }
  },
})
