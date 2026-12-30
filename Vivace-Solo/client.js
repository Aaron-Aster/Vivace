/**
 * Vivace Solo — browser half.
 *
 * 全屏切换：
 *   1. F11 / Ctrl+Shift+F 切换整个 DSH 窗口的系统全屏；
 *   2. 全屏时右上角显示一个小退出按钮；非全屏时不占位置；
 *   3. Esc 由浏览器原生退出全屏，fullscreenchange 事件负责同步状态。
 *
 * 插槽、样式和语言都走 Vivace Tutti 底座；全屏本身用浏览器标准 Fullscreen API。
 */
window.__ModuleLoader__.load({
  id: 'dsh-vivace-solo',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const inject = ['vivace']

    const STRINGS = {
      zh: {
        exitTitle: '退出全屏（F11 / Esc）',
        exitAria: '退出全屏',
      },
      en: {
        exitTitle: 'Exit fullscreen (F11 / Esc)',
        exitAria: 'Exit fullscreen',
      },
    }

    const CSS = `
.vs-exit {
  position: fixed;
  top: calc(var(--dsh-windows-titlebar-height, 40px) + 11px);
  right: 119px;
  z-index: 2147483647;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, rgba(200,205,215,.8));
  cursor: pointer;
  opacity: .85;
  pointer-events: auto;
  transition: opacity .15s ease, background .15s ease, color .15s ease;
  font: 18px/1 system-ui, sans-serif;
}
.vs-exit:hover { opacity: 1; background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16)); color: var(--dsw-alias-label-primary, #fff); }
.vs-exit:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #5b6bff); outline-offset: 2px; opacity: 1; }
.vs-exit-icon { display: block; pointer-events: none; }
`

    const listeners = new Set()
    let fullscreen = false

    function dictFor(vivace) {
      try {
        const active = String(vivace.locale.active() || 'zh')
        return active.toLowerCase().startsWith('zh') ? STRINGS.zh : STRINGS.en
      } catch { return STRINGS.zh }
    }

    function isFullscreen() {
      try { return typeof document !== 'undefined' && Boolean(document.fullscreenElement) } catch { return false }
    }

    function emit() {
      fullscreen = isFullscreen()
      for (const listener of [...listeners]) {
        try { listener() } catch { /* listener owns its error */ }
      }
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    }

    async function toggle() {
      try {
        if (isFullscreen()) {
          await document.exitFullscreen()
          return
        }
        try {
          await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        } catch {
          await document.documentElement.requestFullscreen()
        }
      } catch (error) {
        // 浏览器拒绝或用户手势丢失时静默降级，只留控制台日志。
        console.warn('[vivace-solo] toggle failed:', error)
      }
    }

    function onKeyDown(event) {
      const isF11 = event.key === 'F11'
      const isChord = event.ctrlKey && event.shiftKey && (event.key === 'F' || event.key === 'f')
      if (!isF11 && !isChord) return
      event.preventDefault()
      event.stopPropagation()
      void toggle()
    }

    function ExitButton({ vivace }) {
      const active = React.useSyncExternalStore(subscribe, isFullscreen, isFullscreen)
      if (!active) return null
      const t = dictFor(vivace)
      return h('button', {
        type: 'button',
        className: 'vs-exit',
        title: t.exitTitle,
        'aria-label': t.exitAria,
        onClick: (event) => {
          event.preventDefault()
          event.stopPropagation()
          void toggle()
        },
      }, h('span', { className: 'vs-exit-icon', 'aria-hidden': 'true' }, '⛶'))
    }

    function apply(ctx) {
      const vivace = ctx.get('vivace')
      if (!vivace) return

      ctx.effect(() => {
        window.addEventListener('keydown', onKeyDown, true)
        document.addEventListener('fullscreenchange', emit)
        emit()
        return () => {
          window.removeEventListener('keydown', onKeyDown, true)
          document.removeEventListener('fullscreenchange', emit)
          emit()
        }
      })

      ctx.effect(() => vivace.ui.registerStyle(CSS))
      ctx.effect(() => vivace.ui.registerSlot('overlay', {
        id: 'vivace-solo',
        order: 95,
      }, (props) => h(ExitButton, { ...props, vivace })))
    }

    return { inject, apply }
  },
})
