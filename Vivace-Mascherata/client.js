/**
 * Vivace Mascherata — browser half.
 *
 * All real model/effort reads and writes go through the `vivace` base service.
 * This bundle only owns display formatting, gear presentation and the
 * optional immersive skin.
 */
window.__ModuleLoader__.load({
  id: 'dsh-vivace-mascherata',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore } = React

    const PLUGIN = 'vivace-mascherata'
    const MIN_STEPS = 2
    const MAX_STEPS = 12
    const MAX_TEMPLATES = 10
    const MAX_TEMPLATE_NAME = 24
    const MAX_NAME_CHARS = 80
    const BRIGHTNESS_MIN = 50
    const BRIGHTNESS_MAX = 150
    const GLOW_START = 120
    const PALETTE = ['#7c8cff', '#8b7cff', '#b06cff', '#d16dff', '#ff7ad9', '#ff9e7a']
    const EFFECT_OPTIONS = [
      { value: 'none', label: '无特效' },
      { value: 'dots', label: '光点' },
      { value: 'band', label: '光带' },
      { value: 'bars', label: '频谱' },
      { value: 'ripple', label: '水波' },
      { value: 'arc', label: '电光' },
      { value: 'leaves', label: '落叶' },
      { value: 'fireworks', label: '烟花' },
      { value: 'glitch', label: '故障块' },
      { value: 'meteor', label: '流星' },
      { value: 'bubble', label: '气泡' },
      { value: 'strings', label: '琴弦' },
    ]
    const EFFECT_LABELS = Object.fromEntries(EFFECT_OPTIONS.map((option) => [option.value, option.label]))
    const VALID_EFFECTS = new Set(EFFECT_OPTIONS.map((option) => option.value))
    const MAX_GRADIENT_MIDDLE_STOPS = 12
    const DEFAULT_GRADIENT_MIDDLE_STOPS = 7
    const GRADIENT_FLOW_OPTIONS = [
      { value: 'classic', label: '经典双色' },
      { value: 'slide', label: '镜像流动' },
      { value: 'sheen', label: '光波流动' },
    ]
    const EFFECT_DESCRIPTIONS = {
      none: '只显示主色渐变，不叠加动态特效。',
      dots: '微光点漂浮闪烁，带拖尾和扫光。',
      band: '半透明光带交错飘动，偏柔和。',
      bars: '一排圆头短柱随节奏起伏，像均衡器。',
      ripple: '水滴落下后向四周扩散的同心波纹。',
      arc: '有寿命的折线电弧，闪亮后衰减并留空档。',
      leaves: '旋转叶片随风飘过，使用普通混合保留形状。',
      fireworks: '成簇火星爆开后减速下坠，两朵之间留空档。',
      glitch: '水平色块随机错位闪烁，带轻微撕裂感。',
      meteor: '偶尔划过长拖尾流星，速度感最强。',
      bubble: '圆泡从下向上升起、轻摆，到顶端破裂。',
      strings: '细弦被拨动后出现行走的波峰并衰减。',
    }
    const EFFECT_PARAM_DEFS = {
      none: [],
      dots: [
        { key: 'glow', label: '光晕大小', min: 0.5, max: 2, step: 0.1, default: 1 },
        { key: 'trail', label: '拖尾长度', min: 0, max: 2, step: 0.1, default: 1 },
      ],
      band: [
        { key: 'layers', label: '光带层数', min: 1, max: 4, step: 1, default: 2 },
        { key: 'wave', label: '波动幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
      ],
      bars: [
        { key: 'gap', label: '柱子间距', min: 5, max: 12, step: 1, default: 7 },
        { key: 'wave', label: '起伏幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
      ],
      ripple: [
        { key: 'drops', label: '波滴数量', min: 1, max: 4, step: 1, default: 3 },
        { key: 'spread', label: '扩散范围', min: 0.6, max: 1.8, step: 0.1, default: 1 },
      ],
      arc: [
        { key: 'branches', label: '分叉数量', min: 0, max: 3, step: 1, default: 1 },
        { key: 'rest', label: '电弧间隔', min: 0.5, max: 2, step: 0.1, default: 1 },
      ],
      leaves: [
        { key: 'wind', label: '风向（左负右正）', min: -1, max: 1, step: 0.1, default: 1 },
        { key: 'size', label: '叶片大小', min: 0.6, max: 1.8, step: 0.1, default: 1 },
        { key: 'fall', label: '飘落幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
      ],
      fireworks: [
        { key: 'count', label: '生成数量', min: 1, max: 5, step: 1, default: 3 },
        { key: 'sparks', label: '火星数量', min: 6, max: 24, step: 1, default: 14 },
        { key: 'interval', label: '爆发间隔', min: 0.6, max: 2.5, step: 0.1, default: 1.5 },
        { key: 'spread', label: '扩散幅度', min: 0.6, max: 1.6, step: 0.1, default: 1 },
      ],
      glitch: [
        { key: 'block', label: '块大小', min: 4, max: 16, step: 1, default: 8 },
        { key: 'shift', label: '错位强度', min: 1, max: 14, step: 1, default: 5 },
        { key: 'rate', label: '闪烁频率', min: 0.5, max: 3, step: 0.1, default: 1.2 },
      ],
      meteor: [
        { key: 'count', label: '生成数量', min: 1, max: 6, step: 1, default: 3 },
        { key: 'tail', label: '拖尾长度', min: 8, max: 48, step: 1, default: 26 },
        { key: 'interval', label: '出现间隔', min: 0.6, max: 2.5, step: 0.1, default: 1.4 },
        { key: 'slant', label: '倾斜', min: -0.6, max: 0.6, step: 0.05, default: 0.2 },
      ],
      bubble: [
        { key: 'size', label: '气泡大小', min: 0.6, max: 1.8, step: 0.1, default: 1 },
        { key: 'wobble', label: '摆动幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
      ],
      strings: [
        { key: 'lines', label: '弦线数量', min: 1, max: 4, step: 1, default: 3 },
        { key: 'wave', label: '拨动幅度', min: 0.5, max: 2, step: 0.1, default: 1 },
        { key: 'pluck', label: '拨动间隔', min: 0.6, max: 2.2, step: 0.1, default: 1.2 },
      ],
    }
    const COLOR_PALETTES = [
      { name: '紫粉', color: '#b468ff', effect: '#ff7ad9' },
      { name: '靛粉', color: '#6677ff', effect: '#ff7ad9' },
      { name: '橙金', color: '#e08a3c', effect: '#ffd166' },
      { name: '蓝金', color: '#5c7cfa', effect: '#ffd166' },
      { name: '青蓝', color: '#3bb8c4', effect: '#8ed1fc' },
      { name: '银白', color: '#d7dce8', effect: '#f4f7ff' },
      { name: '紫青', color: '#b468ff', effect: '#67e8f9' },
      { name: '赤橙', color: '#d14545', effect: '#ffb347' },
    ]
    const TEMPLATE_SCROLL_ROWS = 10
    const EMPTY_DIR = { current: null, routable: null, groups: [], failures: [], status: 'idle', pending: null, error: null }
    const EMPTY_STATE = { version: 1, revision: 0, immersive: false, defaults: {} }
    const EMPTY_SESSION = { version: 1, overrides: {} }
    const GLYPHS = '!<>-_\\/[]{}=+*^?#01ΣΔΩ'

    // ----------------------------------------------------------- rich text
    function clampNumber(value, min, max) {
      const n = Number(value)
      if (!Number.isFinite(n)) return min
      return Math.max(min, Math.min(max, n))
    }

    /**
     * Evenly spaced entry points for one meteor batch inside the track (fractions 0..1).
     * x: one column per meteor, landing on slot centres; odd/even waves shift by half a slot
     * so consecutive batches cover the gaps too. y: alternating lanes; downward meteors start
     * in the upper/middle half (never too low), upward ones in the middle/lower half.
     */
    function meteorEntryLayout(count, wave = 0, upward = false) {
      const n = Math.max(1, Math.min(6, Math.round(Number(count) || 1)))
      const phase = ((Math.max(0, Math.round(Number(wave) || 0)) % 2) * 0.5)
      const laneA = upward ? 0.58 : 0.14
      const laneB = upward ? 0.86 : 0.44
      return Array.from({ length: n }, (_, index) => ({
        x: ((index + 0.5 + phase) / n) % 1,
        y: index % 2 === 0 ? laneA : laneB,
      }))
    }

    /** Visibility of a meteor over its lifetime; also fades it out shortly outside the 24px track. */
    function meteorOpacity(age, life, y, height) {
      if (age >= life || y <= -12 || y >= height + 12) return 0
      // Start non-zero so the spawn frame stays alive; it still visibly fades in over ~80ms.
      const fadeIn = Math.min(1, 0.12 + age / 0.08)
      const fadeOut = age <= life * 0.55 ? 1 : Math.max(0, 1 - (age - life * 0.55) / (life * 0.45))
      const topOut = y < -4 ? Math.max(0, 1 - (-4 - y) / 8) : 1
      const bottomOut = y > height + 1 ? Math.max(0, 1 - (y - (height + 1)) / 11) : 1
      return Math.max(0, Math.min(1, fadeIn * fadeOut * topOut * bottomOut))
    }

    function clampBrightness(value) {
      return Math.round(clampNumber(value, BRIGHTNESS_MIN, BRIGHTNESS_MAX))
    }

    function normalizeHex6(value) {
      const match = /^#([0-9a-fA-F]{3,8})$/.exec(String(value ?? '').trim())
      if (!match) return null
      let body = match[1].toLowerCase()
      if (body.length === 3 || body.length === 4) {
        body = body.slice(0, 3).split('').map((ch) => ch + ch).join('')
      } else if (body.length >= 6) {
        body = body.slice(0, 6)
      } else {
        return null
      }
      return `#${body}`
    }

    function parseHexRgb(value) {
      const hex = normalizeHex6(value)
      if (!hex) return null
      return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
    }

    function rgbToHex(rgb) {
      return '#' + rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0')).join('')
    }

    function colorToHex(value) {
      const hex = normalizeHex6(value)
      if (hex) return hex
      const match = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(String(value ?? '').trim())
      return match ? rgbToHex([Number(match[1]), Number(match[2]), Number(match[3])]) : null
    }

    function isDarkTheme() {
      try {
        if (typeof document !== 'undefined') {
          if (document.body?.hasAttribute?.('data-ds-light-theme')) return false
          if (typeof document.body?.hasAttribute === 'function') {
            if (document.body.hasAttribute('data-ds-dark-theme')) return true
            if (document.documentElement?.hasAttribute?.('data-ds-dark-theme')) return true
            // DSH keeps `data-ds-dark-theme` on <body> in sync with the active
            // theme (including "follow system"), so its absence means light.
            if (document.body.getAttribute?.('data-ds-theme-source')) return false
            if (typeof document.querySelector === 'function' && document.querySelector('[data-slot]')) return false
            return false
          }
        }
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
          return window.matchMedia('(prefers-color-scheme: dark)').matches
        }
      } catch { /* fall through */ }
      return true
    }

    function relativeLuminance(rgb) {
      const linear = rgb.map((channel) => {
        const v = channel / 255
        return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
      })
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
    }

    function adaptForLightTheme(hex) {
      const rgb = parseHexRgb(hex)
      if (!rgb) return hex
      const luminance = relativeLuminance(rgb)
      if (luminance <= 0.38) return hex
      const max = Math.max(...rgb)
      const min = Math.min(...rgb)
      if (max - min < 12 && luminance > 0.68) return '#565b66'
      const scale = Math.min(0.92, Math.sqrt(0.38 / Math.max(luminance, 0.0001)))
      return rgbToHex(rgb.map((channel) => channel * scale))
    }

    /** 50–99% darkens, 100–120% lifts slightly, >120% also starts glowing. */
    function adjustColor(color, brightnessPercent, dark = isDarkTheme()) {
      const rgb = parseHexRgb(color)
      if (!rgb) return color
      const percent = clampBrightness(brightnessPercent)
      const factor = percent / 100
      let next
      if (factor < 1) {
        next = rgb.map((channel) => channel * factor)
      } else if (factor > 1) {
        const lift = (factor - 1) * 0.45
        next = rgb.map((channel) => channel + (255 - channel) * lift)
      } else {
        next = rgb
      }
      const hex = rgbToHex(next)
      return dark ? hex : adaptForLightTheme(hex)
    }

    function shadowColor(color, alpha) {
      const hex = normalizeHex6(color)
      if (hex) {
        const rgb = parseHexRgb(hex)
        return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha)).toFixed(2)})`
      }
      return `color-mix(in srgb, currentColor ${Math.round(clampNumber(alpha, 0, 1) * 100)}%, transparent)`
    }

    /** Four-layer neon glow that starts just above 120% and grows through 150%. */
    function glowShadow(brightnessPercent, color, dark = isDarkTheme()) {
      const percent = clampBrightness(brightnessPercent)
      if (percent <= GLOW_START) return ''
      const k = (percent - GLOW_START) / (BRIGHTNESS_MAX - GLOW_START)
      const strength = k * (dark ? 1 : 0.55)
      if (strength <= 0.01) return ''
      const base = color || 'currentColor'
      return [
        `0 0 ${(0.6 + 1.6 * strength).toFixed(1)}px ${shadowColor(base, Math.min(0.95, 0.55 + 0.4 * strength))}`,
        `0 0 ${(2.4 + 4.0 * strength).toFixed(1)}px ${shadowColor(base, 0.45 + 0.2 * strength)}`,
        `0 0 ${(6.5 + 11 * strength).toFixed(1)}px ${shadowColor(base, 0.26 + 0.2 * strength)}`,
        `0 0 ${(13 + 19 * strength).toFixed(1)}px ${shadowColor(base, 0.13 + 0.14 * strength)}`,
      ].join(', ')
    }

    function runStyle(run) {
      const dark = isDarkTheme()
      const brightness = clampBrightness(run.brightness ?? 100)
      const style = {}
      if (run.bold) style.fontWeight = 720
      const decorations = []
      if (run.strike) decorations.push('line-through')
      if (run.underline) decorations.push('underline')
      if (decorations.length > 0) {
        style.textDecoration = decorations.join(' ')
        style.textDecorationThickness = '1.5px'
        if (run.underline) style.textUnderlineOffset = '3px'
      }
      let glowBase = null
      if (run.color) {
        const effective = adjustColor(run.color, brightness, dark)
        style.color = effective
        glowBase = effective
      } else if (brightness !== 100) {
        if (brightness < 100) {
          style.color = `color-mix(in srgb, currentColor ${brightness}%, black)`
        } else {
          const lift = (brightness - 100) / 100 * 0.45 * (dark ? 1 : 0.6)
          style.color = `color-mix(in srgb, currentColor ${Math.round((1 - lift) * 100)}%, white)`
        }
        glowBase = 'currentColor'
      }
      const glow = glowShadow(brightness, glowBase || 'currentColor', dark)
      if (glow) style.textShadow = glow
      return style
    }

    function sameRunStyle(a, b) {
      return a.bold === b.bold && a.underline === b.underline && a.strike === b.strike && a.color === b.color
        && a.brightness === b.brightness && a.glitch === b.glitch
    }

    function mergeRuns(runs) {
      const out = []
      for (const raw of runs || []) {
        const text = String(raw?.text ?? '')
        if (!text) continue
        const run = {
          bold: raw?.bold === true,
          underline: raw?.underline === true,
          strike: raw?.strike === true,
          color: normalizeHex6(raw?.color),
          brightness: clampBrightness(raw?.brightness ?? 100),
          glitch: raw?.glitch === true,
          text,
        }
        const prev = out[out.length - 1]
        if (prev && sameRunStyle(prev, run)) prev.text += text
        else out.push(run)
      }
      return out
    }

    function parseRich(input, base = {}) {
      const source = String(input ?? '')
      const fmt = {
        bold: base.bold === true,
        underline: base.underline === true,
        strike: base.strike === true,
        color: normalizeHex6(base.color),
        brightness: clampBrightness(base.brightness ?? 100),
        glitch: base.glitch === true,
      }
      const runs = []
      let buffer = ''
      const flush = () => { if (buffer) { runs.push({ ...fmt, text: buffer }); buffer = '' } }
      let i = 0
      while (i < source.length) {
        if (source.startsWith('**', i)) {
          const end = source.indexOf('**', i + 2)
          if (end > i + 2) {
            flush()
            runs.push(...parseRich(source.slice(i + 2, end), { ...fmt, bold: true }))
            i = end + 2
            continue
          }
        }
        if (source.startsWith('__', i)) {
          const end = source.indexOf('__', i + 2)
          if (end > i + 2) {
            flush()
            runs.push(...parseRich(source.slice(i + 2, end), { ...fmt, underline: true }))
            i = end + 2
            continue
          }
        }
        if (source.startsWith('~~', i)) {
          const end = source.indexOf('~~', i + 2)
          if (end > i + 2) {
            flush()
            runs.push(...parseRich(source.slice(i + 2, end), { ...fmt, strike: true }))
            i = end + 2
            continue
          }
        }
        const color = /^\[c=(#[0-9a-fA-F]{3,8})\]/.exec(source.slice(i))
        if (color) {
          const end = source.indexOf('[/c]', i + color[0].length)
          if (end >= 0) {
            flush()
            runs.push(...parseRich(source.slice(i + color[0].length, end), {
              ...fmt, color: normalizeHex6(color[1]) || fmt.color,
            }))
            i = end + 4
            continue
          }
        }
        const level = /^\[l=(\d{1,3})\]/.exec(source.slice(i))
        if (level) {
          const end = source.indexOf('[/l]', i + level[0].length)
          if (end >= 0) {
            flush()
            runs.push(...parseRich(source.slice(i + level[0].length, end), {
              ...fmt, brightness: clampBrightness(level[1]),
            }))
            i = end + 4
            continue
          }
        }
        if (source.startsWith('[g]', i)) {
          const end = source.indexOf('[/g]', i + 3)
          if (end >= 0) {
            flush()
            runs.push(...parseRich(source.slice(i + 3, end), { ...fmt, glitch: true }))
            i = end + 4
            continue
          }
        }
        buffer += source[i]
        i += 1
      }
      flush()
      return mergeRuns(runs)
    }

    function plainOf(value) {
      return parseRich(value).map((run) => run.text).join('')
        .replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
    }

    function plainLength(runs) {
      return (runs || []).reduce((sum, run) => sum + run.text.length, 0)
    }

    function serializeRich(runs) {
      return mergeRuns(runs).map((run) => {
        let text = run.text
        if (run.glitch) text = `[g]${text}[/g]`
        if (run.brightness !== 100) text = `[l=${run.brightness}]${text}[/l]`
        if (run.color) text = `[c=${run.color}]${text}[/c]`
        if (run.strike) text = `~~${text}~~`
        if (run.underline) text = `__${text}__`
        if (run.bold) text = `**${text}**`
        return text
      }).join('')
    }

    function selectionInfo(runs, saved) {
      const total = plainLength(runs)
      let start = Math.max(0, Math.min(total, Number.isFinite(saved?.start) ? saved.start : total))
      let end = Math.max(0, Math.min(total, Number.isFinite(saved?.end) ? saved.end : total))
      if (start > end) { const swap = start; start = end; end = swap }
      if (start === end) { start = 0; end = total }
      const segments = []
      let position = 0
      for (const run of runs) {
        const runStart = position
        const runEnd = position + run.text.length
        position = runEnd
        if (runEnd <= start || runStart >= end) continue
        const from = Math.max(start, runStart) - runStart
        const to = Math.min(end, runEnd) - runStart
        segments.push({ ...run, text: run.text.slice(from, to) })
      }
      return { start, end, total, segments }
    }

    function transformRich(runs, start, end, transform) {
      const out = []
      let position = 0
      for (const run of runs) {
        const runStart = position
        const runEnd = position + run.text.length
        position = runEnd
        if (runEnd <= start || runStart >= end) { out.push(run); continue }
        if (runStart < start) out.push({ ...run, text: run.text.slice(0, start - runStart) })
        const from = Math.max(start, runStart) - runStart
        const to = Math.min(end, runEnd) - runStart
        const middle = run.text.slice(from, to)
        if (middle) out.push({ ...transform({ ...run, text: middle }), text: middle })
        if (runEnd > end) out.push({ ...run, text: run.text.slice(end - runStart) })
      }
      return mergeRuns(out)
    }

    function trimRunsToLength(runs, max) {
      let left = Math.max(0, max)
      const out = []
      for (const run of runs) {
        if (left <= 0) break
        const text = run.text.slice(0, left)
        if (text) out.push({ ...run, text })
        left -= text.length
      }
      return mergeRuns(out)
    }

    function GlitchText({ text, style }) {
      const [shown, setShown] = useState(text)
      useEffect(() => {
        setShown(text)
        let timer = null
        let stopped = false
        let reduced = false
        const motion = (typeof window !== 'undefined' && typeof window.matchMedia === 'function')
          ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
        reduced = Boolean(motion && motion.matches === true)
        const active = () => !stopped && !reduced && !(typeof document !== 'undefined' && document.hidden)
        const tick = () => {
          if (!active()) return
          try {
            const chars = Array.from(String(text))
            setShown(chars.map((ch) => (
              /\s/.test(ch) ? ch : (Math.random() < 0.32 ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : ch)
            )).join(''))
          } catch { /* keep last frame */ }
        }
        const sync = () => {
          if (stopped) return
          if (!active()) {
            if (timer !== null) { clearInterval(timer); timer = null }
            setShown(text)
          } else if (timer === null) {
            try {
              timer = setInterval(tick, 140)
              if (timer && typeof timer.unref === 'function') timer.unref()
            } catch { timer = null }
          }
        }
        const onMotion = (event) => { reduced = event.matches === true; sync() }
        sync()
        try { if (motion && typeof motion.addEventListener === 'function') motion.addEventListener('change', onMotion) } catch { /* ignore */ }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', sync)
        return () => {
          stopped = true
          if (timer !== null) clearInterval(timer)
          try { if (motion && typeof motion.removeEventListener === 'function') motion.removeEventListener('change', onMotion) } catch { /* ignore */ }
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', sync)
        }
      }, [text])
      return h('span', { className: 'vm-glitch', style, 'data-text': text, 'aria-label': text }, shown)
    }

    function glitchCombinedShadow(glow) {
      const chromatic = '1px 0 rgba(255,70,180,.45), -1px 0 rgba(70,220,255,.45)'
      return glow ? `${glow}, ${chromatic}` : chromatic
    }

    function RichText({ text, className = '' }) {
      const nodes = useMemo(() => parseRich(text), [text])
      return h('span', { className: `vm-rich ${className}`.trim() }, nodes.map((node, index) => {
        const style = runStyle(node)
        if (node.glitch) {
          const { textShadow, ...rest } = style
          return h(GlitchText, { key: index, text: node.text, style: { ...rest, textShadow: glitchCombinedShadow(textShadow) } })
        }
        return h('span', { key: index, className: 'vm-rich-run', style }, node.text)
      }))
    }

    function textOffsetInRoot(root, container, offset) {
      try {
        const range = document.createRange()
        range.selectNodeContents(root)
        range.setEnd(container, offset)
        return range.toString().length
      } catch {
        return 0
      }
    }

    function selectionForRoot(root) {
      try {
        const rootNode = typeof root.getRootNode === 'function' ? root.getRootNode() : null
        if (rootNode && typeof rootNode.getSelection === 'function') return rootNode.getSelection()
      } catch { /* fall back to the window selection */ }
      try { return window.getSelection?.() || document.getSelection?.() || null } catch { return null }
    }

    function restoreDomSelection(root, start, end) {
      try {
        const selection = selectionForRoot(root)
        if (!selection) return
        const range = document.createRange()
        const walker = document.createTreeWalker(root, 4)
        let position = 0
        let started = false
        let ended = false
        let node = walker.nextNode()
        while (node) {
          const length = node.nodeValue.length
          if (!started && start <= position + length) {
            range.setStart(node, Math.max(0, Math.min(length, start - position)))
            started = true
          }
          if (started && !ended && end <= position + length) {
            range.setEnd(node, Math.max(0, Math.min(length, end - position)))
            ended = true
            break
          }
          position += length
          node = walker.nextNode()
        }
        if (!started || !ended) {
          range.selectNodeContents(root)
          range.collapse(false)
        }
        selection.removeAllRanges()
        selection.addRange(range)
      } catch { /* caret stays wherever the browser put it */ }
    }

    function currentCaretOffset(root) {
      try {
        const selection = selectionForRoot(root)
        if (!selection || selection.rangeCount === 0) return null
        const range = selection.getRangeAt(0)
        if (!root.contains(range.startContainer)) return null
        return textOffsetInRoot(root, range.startContainer, range.startOffset)
      } catch {
        return null
      }
    }

    function formatFromElement(element, root) {
      let current = element
      let holder = null
      while (current && current !== root) {
        if (current.dataset && current.dataset.vmRun === '1') { holder = current; break }
        current = current.parentElement
      }
      if (holder) {
        const brightness = holder.dataset.vmBrightness === undefined ? 100 : clampBrightness(holder.dataset.vmBrightness)
        const deco = String(holder.style.textDecoration || '')
        return {
          bold: holder.dataset.vmBold === '1' || holder.style.fontWeight === '700' || holder.style.fontWeight === 'bold',
          underline: holder.dataset.vmUnderline === '1' || deco.includes('underline'),
          strike: holder.dataset.vmStrike === '1' || deco.includes('line-through'),
          color: normalizeHex6(holder.dataset.vmColor),
          brightness,
          glitch: holder.dataset.vmGlitch === '1',
        }
      }
      const format = { bold: false, underline: false, strike: false, color: null, brightness: 100, glitch: false }
      current = element
      while (current && current !== root) {
        const tag = String(current.tagName || '').toUpperCase()
        if (tag === 'B' || tag === 'STRONG') format.bold = true
        if (tag === 'U') format.underline = true
        if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') format.strike = true
        if (current.style) {
          const weight = String(current.style.fontWeight || '')
          if (weight === 'bold' || Number(weight) >= 600) format.bold = true
          if (String(current.style.textDecoration || '').includes('underline')) format.underline = true
          if (String(current.style.textDecoration || '').includes('line-through')) format.strike = true
          if (!format.color) format.color = colorToHex(current.style.color)
        }
        current = current.parentElement
      }
      return format
    }

    function domToRuns(root) {
      const runs = []
      const walker = document.createTreeWalker(root, 4)
      let node = walker.nextNode()
      while (node) {
        const text = String(node.nodeValue || '').replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '')
        if (text) {
          const element = node.parentElement
          runs.push({ ...formatFromElement(element, root), text })
        }
        node = walker.nextNode()
      }
      return mergeRuns(runs)
    }

    function renderEditorDom(root, runs) {
      if (!root || typeof document === 'undefined') return
      root.textContent = ''
      for (const run of runs || []) {
        if (!run.text) continue
        const span = document.createElement('span')
        span.dataset.vmRun = '1'
        span.dataset.vmBold = run.bold ? '1' : '0'
        span.dataset.vmUnderline = run.underline ? '1' : '0'
        span.dataset.vmStrike = run.strike ? '1' : '0'
        if (run.color) span.dataset.vmColor = run.color
        span.dataset.vmBrightness = String(run.brightness)
        span.dataset.vmGlitch = run.glitch ? '1' : '0'
        if (run.glitch) span.className = 'vm-glitch-edit'
        const style = runStyle(run)
        if (style.fontWeight) span.style.fontWeight = String(style.fontWeight)
        if (style.textDecoration) span.style.textDecoration = style.textDecoration
        if (style.textDecorationThickness) span.style.textDecorationThickness = style.textDecorationThickness
        if (style.textUnderlineOffset) span.style.textUnderlineOffset = style.textUnderlineOffset
        if (style.color) span.style.color = style.color
        if (run.glitch) span.style.textShadow = glitchCombinedShadow(style.textShadow)
        else if (style.textShadow) span.style.textShadow = style.textShadow
        span.textContent = run.text
        root.appendChild(span)
      }
    }

    function RichEditor({ value, onChange, placeholder, ariaLabel }) {
      const rootRef = useRef(null)
      const lastRef = useRef(null)
      const currentRef = useRef(String(value ?? ''))
      const savedRef = useRef({ start: 0, end: 0 })
      const composingRef = useRef(false)
      const focusedRef = useRef(false)
      const [focused, setFocused] = useState(false)
      const [sel, setSel] = useState({ start: 0, end: 0 })
      const [pickedColor, setPickedColor] = useState('#ff7ad9')

      const runs = useMemo(() => parseRich(value || ''), [value])
      const hasGlitch = useMemo(() => runs.some((run) => run.glitch), [runs])
      const stats = useMemo(() => {
        const info = selectionInfo(runs, sel)
        const segments = info.segments
        return {
          bold: segments.length > 0 && segments.every((run) => run.bold),
          underline: segments.length > 0 && segments.every((run) => run.underline),
          strike: segments.length > 0 && segments.every((run) => run.strike),
          glitch: segments.length > 0 && segments.every((run) => run.glitch),
          brightness: segments[0]?.brightness ?? 100,
          color: segments[0]?.color ?? null,
        }
      }, [runs, sel])
      const colorValue = stats.color && /^#[0-9a-fA-F]{6}$/.test(stats.color) ? stats.color : pickedColor

      useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const incoming = String(value ?? '')
        if (lastRef.current === incoming) return
        lastRef.current = incoming
        currentRef.current = incoming
        renderEditorDom(root, parseRich(incoming))
      }, [value])

      useEffect(() => {
        const doc = typeof document !== 'undefined' ? document : null
        if (!doc || typeof doc.addEventListener !== 'function') return undefined
        const onSelectionChange = () => {
          const root = rootRef.current
          if (!root || !focusedRef.current) return
          const selection = selectionForRoot(root)
          if (!selection || selection.rangeCount === 0) return
          const range = selection.getRangeAt(0)
          if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return
          const a = textOffsetInRoot(root, range.startContainer, range.startOffset)
          const b = textOffsetInRoot(root, range.endContainer, range.endOffset)
          const next = { start: Math.min(a, b), end: Math.max(a, b) }
          if (savedRef.current.start === next.start && savedRef.current.end === next.end) return
          savedRef.current = next
          setSel(next)
        }
        doc.addEventListener('selectionchange', onSelectionChange)
        return () => doc.removeEventListener('selectionchange', onSelectionChange)
      }, [])

      const commitRuns = (nextRuns, restore) => {
        const root = rootRef.current
        if (!root) return
        const merged = mergeRuns(nextRuns)
        const next = serializeRich(merged)
        currentRef.current = next
        lastRef.current = next
        renderEditorDom(root, merged)
        if (restore) {
          const total = plainLength(merged)
          const saved = savedRef.current
          restoreDomSelection(root, Math.min(saved.start, total), Math.min(saved.end, total))
        }
        onChange(next)
      }

      const applyRichChange = (makeTransform) => {
        const root = rootRef.current
        if (!root) return
        const source = currentRef.current
        const sourceRuns = parseRich(source)
        const info = selectionInfo(sourceRuns, savedRef.current)
        if (info.total === 0) return
        const transform = makeTransform(sourceRuns, info)
        const nextRuns = transformRich(sourceRuns, info.start, info.end, transform)
        commitRuns(nextRuns, focusedRef.current)
      }

      const toggleStyle = (property) => {
        applyRichChange((_sourceRuns, info) => {
          const all = info.segments.length > 0 && info.segments.every((run) => run[property] === true)
          return (run) => ({ ...run, [property]: !all })
        })
      }

      const applyColor = (nextColor) => {
        const color = normalizeHex6(nextColor)
        if (!color) return
        applyRichChange(() => (run) => ({ ...run, color }))
      }

      const applyBrightness = (nextBrightness) => {
        const brightness = clampBrightness(nextBrightness)
        applyRichChange(() => (run) => ({ ...run, brightness }))
      }

      const handleInput = () => {
        if (composingRef.current) return
        const root = rootRef.current
        if (!root) return
        let nextRuns = domToRuns(root)
        let next = serializeRich(nextRuns)
        if (plainLength(nextRuns) > MAX_NAME_CHARS) {
          const caret = currentCaretOffset(root)
          nextRuns = trimRunsToLength(nextRuns, MAX_NAME_CHARS)
          next = serializeRich(nextRuns)
          renderEditorDom(root, nextRuns)
          const total = plainLength(nextRuns)
          const position = Math.max(0, Math.min(total, caret === null ? total : caret))
          restoreDomSelection(root, position, position)
        } else if (next === '' && root.childNodes.length > 0) {
          renderEditorDom(root, [])
        }
        if (next === lastRef.current) {
          currentRef.current = next
          return
        }
        currentRef.current = next
        lastRef.current = next
        onChange(next)
      }

      const insertPlainText = (text) => {
        const root = rootRef.current
        if (!root) return
        const clean = String(text ?? '').replace(/\r?\n/g, ' ')
        if (!clean) return
        let inserted = false
        try {
          if (typeof document.execCommand === 'function') inserted = document.execCommand('insertText', false, clean)
        } catch { inserted = false }
        if (!inserted) {
          try {
            const selection = selectionForRoot(root)
            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0)
              if (root.contains(range.startContainer)) {
                range.deleteContents()
                const node = document.createTextNode(clean)
                range.insertNode(node)
                range.setStartAfter(node)
                range.collapse(true)
                selection.removeAllRanges()
                selection.addRange(range)
                inserted = true
              }
            }
          } catch { inserted = false }
        }
        if (inserted) handleInput()
      }

      const handleKeyDown = (event) => {
        if (event.isComposing || event.keyCode === 229) return
        if (event.key === 'Enter') { event.preventDefault(); return }
        if ((event.ctrlKey || event.metaKey) && !event.altKey) {
          const key = String(event.key || '').toLowerCase()
          if (key === 'b') { event.preventDefault(); toggleStyle('bold') }
          else if (key === 'u') { event.preventDefault(); toggleStyle('underline') }
        }
      }

      return h('div', { className: 'vm-editor' },
        h('div', {
          className: `vm-editor-field${focused ? ' vm-focused' : ''}${hasGlitch ? ' vm-has-glitch' : ''}`,
          onClick: () => { try { rootRef.current?.focus() } catch { /* ignore */ } },
        },
          h('div', {
            ref: rootRef,
            className: 'vm-editor-input',
            contentEditable: true,
            suppressContentEditableWarning: true,
            role: 'textbox',
            'aria-multiline': 'false',
            'aria-label': ariaLabel || '富文本显示名',
            'data-placeholder': placeholder || '输入显示名，例如 GPT-114 Astra…',
            spellCheck: false,
            onInput: handleInput,
            onFocus: () => { focusedRef.current = true; setFocused(true) },
            onBlur: () => { focusedRef.current = false; setFocused(false) },
            onKeyDown: handleKeyDown,
            onCompositionStart: () => { composingRef.current = true },
            onCompositionEnd: () => { composingRef.current = false; handleInput() },
            onPaste: (event) => {
              event.preventDefault()
              insertPlainText(event.clipboardData?.getData?.('text/plain') || '')
            },
            onDrop: (event) => { event.preventDefault() },
          }),
          hasGlitch && !focused ? h('span', { className: 'vm-editor-overlay', 'aria-hidden': 'true' }, h(RichText, { text: value || '' })) : null,
        ),
        h('div', { className: 'vm-toolbar', role: 'toolbar', 'aria-label': '文字样式' },
          h('button', {
            type: 'button', className: `vm-tool vm-tool-glyph${stats.bold ? ' vm-tool-active' : ''}`,
            title: '加粗（Ctrl+B）', 'aria-label': '加粗', 'aria-pressed': stats.bold,
            onMouseDown: (event) => event.preventDefault(), onClick: () => toggleStyle('bold'),
          }, 'B'),
          h('button', {
            type: 'button', className: `vm-tool vm-under${stats.underline ? ' vm-tool-active' : ''}`,
            title: '下划线（Ctrl+U）', 'aria-label': '下划线', 'aria-pressed': stats.underline,
            onMouseDown: (event) => event.preventDefault(), onClick: () => toggleStyle('underline'),
          }, 'U'),
          h('button', {
            type: 'button', className: `vm-tool vm-strike${stats.strike ? ' vm-tool-active' : ''}`,
            title: '删除线', 'aria-label': '删除线', 'aria-pressed': stats.strike,
            onMouseDown: (event) => event.preventDefault(), onClick: () => toggleStyle('strike'),
          }, h('span', { className: 'vm-strike-glyph' }, 'S')),
          h('label', { className: 'vm-tool vm-color-tool', title: '文字颜色' },
            h('input', {
              type: 'color', className: 'vm-color-native', value: colorValue, 'aria-label': '文字颜色',
              onChange: (event) => { const color = normalizeHex6(event.target.value) || '#ff7ad9'; setPickedColor(color); applyColor(color) },
            }),
            h('span', null, '颜色'),
          ),
          h('span', { className: 'vm-tool-sep', 'aria-hidden': 'true' }),
          h('label', { className: 'vm-brightness', title: '亮度 50%–150%；超过 120% 开始加荧光' },
            h('span', { className: 'vm-brightness-label' }, '亮度'),
            h('input', {
              type: 'range', className: 'vm-brightness-range', min: BRIGHTNESS_MIN, max: BRIGHTNESS_MAX, step: 1,
              value: stats.brightness, 'aria-label': '文字亮度（50% 到 150%，超过 120% 有荧光）',
              onChange: (event) => applyBrightness(Number(event.target.value)),
            }),
            h('span', { className: `vm-brightness-value${stats.brightness > GLOW_START ? ' vm-brightness-hot' : ''}` }, `${stats.brightness}%`),
          ),
          h('button', {
            type: 'button', className: `vm-tool vm-tool-wide${stats.glitch ? ' vm-tool-active' : ''}`,
            title: '故障乱码动画', 'aria-label': '乱码动画', 'aria-pressed': stats.glitch,
            onMouseDown: (event) => event.preventDefault(), onClick: () => toggleStyle('glitch'),
          }, '乱码'),
        ),
      )
    }

    // ----------------------------------------------------------- helpers
    function modelKeyOf(provider, model) {
      if (!provider || !model) return ''
      return `${provider}/${model}`
    }

    function clampCount(value) {
      const n = Math.round(Number(value))
      return Number.isFinite(n) ? Math.max(MIN_STEPS, Math.min(MAX_STEPS, n)) : 5
    }

    function evenMapping(count, ids) {
      const n = clampCount(count)
      const list = Array.isArray(ids) ? ids.filter(Boolean) : []
      if (list.length === 0) return Array.from({ length: n }, () => null)
      return Array.from({ length: n }, (_, index) => list[Math.round(index * (list.length - 1) / (n - 1))])
    }

    function effectOf(step) {
      if (!step) return 'none'
      if (VALID_EFFECTS.has(step.effect)) return step.effect
      return step.flow === true ? 'dots' : 'none'
    }

    function fillOf(step) {
      return step?.fill === 'solid' ? 'solid' : 'gradient'
    }

    /**
     * Optional auto-gradient settings stored on a step. Only the middle-stop count, angle
     * and flow mode are persisted; the actual stops come from color + flowColor at runtime.
     * Legacy explicit-stop objects are migrated using their stop count.
     */
    function normalizeStepGradient(raw) {
      if (!raw || typeof raw !== 'object') return null
      let middleStops = null
      if (typeof raw.middleStops === 'number' && Number.isFinite(raw.middleStops)) middleStops = Math.round(raw.middleStops)
      else if (Array.isArray(raw.stops) && raw.stops.length >= 2) middleStops = raw.stops.length - 2
      if (middleStops === null) return null
      return {
        middleStops: Math.max(0, Math.min(MAX_GRADIENT_MIDDLE_STOPS, middleStops)),
        angle: typeof raw.angle === 'number' && Number.isFinite(raw.angle) ? clampNumber(raw.angle, 0, 360) : 100,
        flow: raw.flow === 'sheen' ? 'sheen' : 'slide',
      }
    }

    function cloneStepGradient(raw) {
      const gradient = normalizeStepGradient(raw)
      return gradient ? { ...gradient } : null
    }

    function srgbToLinearChannel(channel) {
      const c = channel / 255
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    }

    function linearToSrgbChannel(value) {
      const v = clampNumber(value, 0, 1)
      const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055
      return Math.round(clampNumber(c, 0, 1) * 255)
    }

    function rgbToOklab(rgb) {
      const r = srgbToLinearChannel(rgb[0])
      const g = srgbToLinearChannel(rgb[1])
      const b = srgbToLinearChannel(rgb[2])
      const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
      const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
      const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
      const l_ = Math.cbrt(l)
      const m_ = Math.cbrt(m)
      const s_ = Math.cbrt(s)
      return [
        0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
      ]
    }

    function oklabToRgb(lab) {
      const [L, a, b] = lab
      const l_ = L + 0.3963377774 * a + 0.2158037573 * b
      const m_ = L - 0.1055613458 * a - 0.0638541728 * b
      const s_ = L - 0.0894841775 * a - 1.2914855480 * b
      const l = l_ * l_ * l_
      const m = m_ * m_ * m_
      const s = s_ * s_ * s_
      return [
        linearToSrgbChannel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
        linearToSrgbChannel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        linearToSrgbChannel(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
      ]
    }

    /** Perceptual interpolation (OKLab) used to auto-generate intermediate stops between theme and effect colors. */
    function mixGradientColor(fromHex, toHex, t) {
      const from = normalizeHex6(fromHex) || '#8b7cff'
      const to = normalizeHex6(toHex) || from
      const k = clampNumber(t, 0, 1)
      if (k <= 0) return from
      if (k >= 1) return to
      const a = rgbToOklab(parseHexRgb(from))
      const b = rgbToOklab(parseHexRgb(to))
      return rgbToHex(oklabToRgb(a.map((value, index) => value + (b[index] - value) * k)))
    }

    /** Forward ramp + its mirror. Used as a 200%-wide background so scrolling one full period loops seamlessly. */
    function mirrorGradientStops(stops) {
      const out = []
      const push = (at, color) => {
        const last = out[out.length - 1]
        if (last && Math.abs(last.at - at) < 0.0001) { last.color = color; return }
        out.push({ at, color })
      }
      for (const stop of stops) push(Number((stop.at * 0.5).toFixed(4)), stop.color)
      for (const stop of [...stops].reverse()) push(Number((1 - stop.at * 0.5).toFixed(4)), stop.color)
      return out
    }

    function gradientStopListCss(stops) {
      return stops.map((stop) => `${stop.color} ${(stop.at * 100).toFixed(2).replace(/\.?0+$/, '')}%`).join(', ')
    }

    /** Generates middleStops + 2 evenly spaced stops from the step's main color to its effect color. */
    function buildFlowGradientStops(raw, color, flowColor) {
      const gradient = normalizeStepGradient(raw)
      if (!gradient) return []
      const from = normalizeHex6(color) || '#8b7cff'
      const to = normalizeHex6(flowColor) || from
      const count = gradient.middleStops + 2
      const stops = []
      for (let i = 0; i < count; i += 1) {
        const t = count > 1 ? i / (count - 1) : 0
        stops.push({ at: Number(t.toFixed(4)), color: mixGradientColor(from, to, t) })
      }
      return stops
    }

    /** Builds the CSS background-image for an auto gradient (slide = mirrored loop, sheen = fixed ramp). */
    function buildFlowGradientImage(raw, color, flowColor) {
      const gradient = normalizeStepGradient(raw)
      if (!gradient) return ''
      const stops = buildFlowGradientStops(gradient, color, flowColor)
      const rendered = gradient.flow === 'sheen' ? stops : mirrorGradientStops(stops)
      return `linear-gradient(${gradient.angle.toFixed(1).replace(/\.0$/, '')}deg, ${gradientStopListCss(rendered)})`
    }

    function snapEffectParam(def, value) {
      const clamped = Math.max(def.min, Math.min(def.max, Number(value)))
      const stepped = def.step > 0 ? Math.round(clamped / def.step) * def.step : clamped
      return Number(Math.max(def.min, Math.min(def.max, stepped)).toFixed(3))
    }

    function defaultEffectParams(effect) {
      const defs = EFFECT_PARAM_DEFS[effect] || []
      const result = {}
      for (const def of defs) result[def.key] = def.default
      return result
    }

    function normalizeEffectParams(effect, raw) {
      const defs = EFFECT_PARAM_DEFS[effect] || []
      const input = raw && typeof raw === 'object' ? raw : {}
      const result = {}
      for (const def of defs) {
        result[def.key] = Number.isFinite(input[def.key]) ? snapEffectParam(def, input[def.key]) : def.default
      }
      return result
    }

    function mixHex(from, to, t) {
      const a = parseHexRgb(from)
      const b = parseHexRgb(to)
      if (!a || !b) return from || to || '#8b7cff'
      const k = clampNumber(t, 0, 1)
      return rgbToHex(a.map((channel, index) => channel + (b[index] - channel) * k))
    }

    function applyEffectOverrides(gears, effects) {
      if (!gears || !Array.isArray(gears.steps)) return gears
      const source = effects && typeof effects === 'object' ? effects : {}
      return {
        ...gears,
        steps: gears.steps.map((step, index) => {
          const baseEffect = effectOf(step)
          const base = {
            ...step,
            effect: baseEffect,
            fill: fillOf(step),
            flow: baseEffect !== 'none',
            params: normalizeEffectParams(baseEffect, step.params),
            particleSpeed: Number.isFinite(step.particleSpeed) ? clampNumber(step.particleSpeed, 0, 5) : 1,
            intensity: Number.isFinite(step.intensity) ? clampNumber(step.intensity, 0.2, 2) : 1,
            gradient: normalizeStepGradient(step.gradient),
          }
          const override = source[String(index)]
          if (!override || typeof override !== 'object') return base
          const next = { ...base }
          if (typeof override.color === 'string' && normalizeHex6(override.color)) next.color = override.color
          if (VALID_EFFECTS.has(override.effect)) next.effect = override.effect
          if (override.fill === 'gradient' || override.fill === 'solid') next.fill = override.fill
          if (typeof override.flowColor === 'string' && normalizeHex6(override.flowColor)) next.flowColor = override.flowColor
          if (Number.isFinite(override.particleSpeed)) next.particleSpeed = clampNumber(override.particleSpeed, 0, 5)
          if (Number.isFinite(override.intensity)) next.intensity = clampNumber(override.intensity, 0.2, 2)
          const styleChanged = Object.prototype.hasOwnProperty.call(override, 'effect') && override.effect !== baseEffect
          const mergedParams = styleChanged ? {} : { ...base.params }
          if (override.params && typeof override.params === 'object') Object.assign(mergedParams, override.params)
          next.flow = next.effect !== 'none'
          next.params = normalizeEffectParams(next.effect, mergedParams)
          return next
        }),
      }
    }

    function makeStep(efforts, index, count, existing) {
      const ids = (efforts || []).map((effort) => effort.id)
      const target = evenMapping(count, ids)[index]
      const effort = (efforts || []).find((item) => item.id === target)
      const color = existing?.color || PALETTE[index % PALETTE.length]
      const label = existing?.label || effort?.name || `档位 ${index + 1}`
      const effect = effectOf(existing)
      return {
        label,
        mapsTo: existing?.mapsTo ?? target ?? null,
        color,
        fill: fillOf(existing),
        flow: effect !== 'none',
        effect,
        params: normalizeEffectParams(effect, existing?.params),
        flowColor: existing?.flowColor || color,
        particleSpeed: Number.isFinite(existing?.particleSpeed) ? existing.particleSpeed : 1,
        intensity: Number.isFinite(existing?.intensity) ? existing.intensity : 1,
        ...(normalizeStepGradient(existing?.gradient) ? { gradient: cloneStepGradient(existing.gradient) } : {}),
      }
    }

    function defaultGearProfile(efforts) {
      const list = Array.isArray(efforts) ? efforts : []
      if (list.length === 0) return null
      const count = Math.max(MIN_STEPS, Math.min(MAX_STEPS, list.length))
      const maps = evenMapping(count, list.map((item) => item.id))
      return {
        steps: Array.from({ length: count }, (_, index) => {
          const effort = list.find((item) => item.id === maps[index])
          const color = PALETTE[index % PALETTE.length]
          return {
            label: effort?.name || `档位 ${index + 1}`,
            mapsTo: maps[index],
            color,
            fill: 'gradient',
            flow: false,
            effect: 'none',
            params: {},
            flowColor: color,
            particleSpeed: 1,
            intensity: 1,
          }
        }),
      }
    }

    // ----------------------------------------------------------- built-in templates
    // Colors measured from the reference screenshots: non-max gears use the solid
    // blue #4685ff; the max gear auto-generates 7 middle stops between deep blue
    // (#2a42d2, left end) and bright violet (#a473ff, right end) and flows them as
    // a seamless mirror loop.
    const BUILTIN_DEFAULT_COLOR = '#4685ff'
    const BUILTIN_DEFAULT_MAX_MAIN = '#2a42d2'
    const BUILTIN_DEFAULT_MAX_FLOW = '#a473ff'
    const BUILTIN_DEFAULT_MAX_MIDDLE_STOPS = DEFAULT_GRADIENT_MIDDLE_STOPS
    // Fixed themed templates: one per effect (except 光点, covered by 默认). Every name is four
    // Chinese characters. params arrays are the [second gear, third gear, last gear] anchors;
    // models with another gear count interpolate the same curve across their real efforts.
    const BUILTIN_EFFECT_TEMPLATES = [
      { effect: 'band', name: '极光飘带', main: '#3b4bd8', flow: '#4fe3c1', flowMode: 'slide', params: { layers: [2, 3, 4], wave: [0.9, 1.3, 1.6] } },
      { effect: 'bars', name: '声浪频谱', main: '#5c7cfa', flow: '#ffd166', flowMode: 'sheen', params: { gap: [9, 7, 5], wave: [0.9, 1.3, 1.6] } },
      { effect: 'ripple', name: '清泉涟漪', main: '#3bb8c4', flow: '#8ed1fc', flowMode: 'sheen', params: { drops: [2, 3, 4], spread: [1.0, 1.3, 1.6] } },
      { effect: 'arc', name: '紫青电弧', main: '#b468ff', flow: '#67e8f9', flowMode: 'slide', params: { branches: [1, 2, 3], rest: [1.2, 0.9, 0.6] } },
      { effect: 'leaves', name: '金秋落叶', main: '#e08a3c', flow: '#ffd166', flowMode: 'sheen', params: { wind: [0.6, 0.8, 1.0], size: [1.0, 1.1, 1.3], fall: [0.9, 1.2, 1.5] } },
      { effect: 'fireworks', name: '火树银花', main: '#d14545', flow: '#ffd166', flowMode: 'sheen', params: { count: [2, 3, 4], sparks: [12, 18, 24], interval: [1.7, 1.2, 0.8], spread: [0.9, 1.2, 1.4] } },
      { effect: 'glitch', name: '赛博故障', main: '#b468ff', flow: '#ff7ad9', flowMode: 'slide', params: { block: [6, 9, 12], shift: [4, 7, 11], rate: [1.0, 1.4, 2.0] } },
      { effect: 'meteor', name: '流星雨夜', main: '#4f63f0', flow: '#d7e6ff', flowMode: 'sheen', params: { count: [2, 3, 5], tail: [22, 32, 44], interval: [1.6, 1.2, 0.7], slant: [0.2, 0.3, 0.4] } },
      { effect: 'bubble', name: '深海气泡', main: '#2563eb', flow: '#67e8f9', flowMode: 'slide', params: { size: [0.9, 1.1, 1.3], wobble: [0.8, 1.2, 1.6] } },
      { effect: 'strings', name: '月下琴弦', main: '#4c5bd4', flow: '#ffe0a3', flowMode: 'sheen', params: { lines: [2, 3, 4], wave: [0.8, 1.2, 1.6], pluck: [1.5, 1.0, 0.7] } },
    ]
    const BUILTIN_TEMPLATES = [
      { id: 'builtin:default', name: '默认', builtin: 'default', tag: '内置' },
      ...BUILTIN_EFFECT_TEMPLATES.map((theme) => ({
        id: `builtin:theme:${theme.effect}`, name: theme.name, builtin: 'theme', tag: '内置', theme,
      })),
    ]

    function builtinDefaultSteps(efforts) {
      const profile = defaultGearProfile(efforts)
      if (!profile) return []
      const last = profile.steps.length - 1
      return profile.steps.map((step, index) => {
        if (index < last) {
          return {
            ...step,
            color: BUILTIN_DEFAULT_COLOR,
            fill: 'solid',
            flow: false,
            effect: 'none',
            params: {},
            flowColor: BUILTIN_DEFAULT_COLOR,
            particleSpeed: 1,
            intensity: 1,
          }
        }
        return {
          ...step,
          color: BUILTIN_DEFAULT_MAX_MAIN,
          fill: 'gradient',
          flow: true,
          effect: 'dots',
          params: defaultEffectParams('dots'),
          flowColor: BUILTIN_DEFAULT_MAX_FLOW,
          particleSpeed: 1,
          intensity: 1,
          gradient: {
            middleStops: BUILTIN_DEFAULT_MAX_MIDDLE_STOPS,
            angle: 100,
            flow: 'slide',
          },
        }
      })
    }

    function builtinLerp(from, to, t) {
      return from + (to - from) * t
    }

    function builtinTri(anchors, t) {
      return t <= 0.5 ? builtinLerp(anchors[0], anchors[1], t / 0.5) : builtinLerp(anchors[1], anchors[2], (t - 0.5) / 0.5)
    }

    /**
     * Builds a theme template for the model's real efforts: gear 1 has no effect and a solid main
     * color; every effect-bearing gear from 2..N follows one monotonic curve (anchors = gears 2/3/4)
     * and uses the auto gradient engine with 3→7 middle stops and 1.0→1.5 speed/intensity.
     */
    function builtinThemeSteps(theme, efforts) {
      const profile = defaultGearProfile(efforts)
      if (!profile) return []
      const last = profile.steps.length - 1
      const defs = EFFECT_PARAM_DEFS[theme.effect] || []
      return profile.steps.map((step, index) => {
        if (index === 0) {
          return {
            ...step,
            color: theme.main,
            fill: 'solid',
            flow: false,
            effect: 'none',
            params: {},
            flowColor: theme.main,
            particleSpeed: 1,
            intensity: 1,
            gradient: null,
          }
        }
        const t = last <= 1 ? 1 : (index - 1) / (last - 1)
        const params = {}
        for (const def of defs) {
          const anchors = Array.isArray(theme.params[def.key]) && theme.params[def.key].length === 3
            ? theme.params[def.key] : [def.default, def.default, def.default]
          params[def.key] = snapEffectParam(def, builtinTri(anchors, t))
        }
        const round1 = (value) => Number((Math.round(value * 10) / 10).toFixed(1))
        return {
          ...step,
          color: theme.main,
          fill: 'gradient',
          flow: true,
          effect: theme.effect,
          params,
          flowColor: theme.flow,
          particleSpeed: round1(builtinTri([1.0, 1.2, 1.5], t)),
          intensity: round1(builtinTri([0.9, 1.2, 1.5], t)),
          gradient: {
            middleStops: Math.max(0, Math.min(MAX_GRADIENT_MIDDLE_STOPS, Math.round(3 + t * 4))),
            angle: 100,
            flow: theme.flowMode === 'sheen' ? 'sheen' : 'slide',
          },
        }
      })
    }

    function cloneGears(gears) {
      return {
        steps: (gears?.steps || []).map((step) => {
          const next = {
            ...step,
            params: normalizeEffectParams(effectOf(step), step.params),
          }
          const gradient = cloneStepGradient(step.gradient)
          if (gradient) next.gradient = gradient
          else delete next.gradient
          return next
        }),
      }
    }

    function adaptTemplateGears(templateGears, efforts) {
      const steps = (templateGears?.steps || []).map((step) => ({ ...step }))
      const ids = (efforts || []).map((effort) => effort.id)
      const available = new Set(ids)
      const maps = evenMapping(steps.length, ids)
      return {
        steps: steps.map((step, index) => {
          const effect = effectOf(step)
          return {
            ...step,
            effect,
            flow: effect !== 'none',
            params: normalizeEffectParams(effect, step.params),
            gradient: cloneStepGradient(step.gradient),
            mapsTo: available.has(step.mapsTo) ? step.mapsTo : maps[index],
          }
        }),
      }
    }

    function makeTemplateId() {
      return `tpl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    }

    function cleanTemplateName(value) {
      return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEMPLATE_NAME)
    }

    const LAST_MODEL_STORAGE_KEY = 'vivace.mascherata.settings.lastModel'

    function readLastModelKey() {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return ''
        return String(window.localStorage.getItem(LAST_MODEL_STORAGE_KEY) || '')
      } catch { return '' }
    }

    function writeLastModelKey(key) {
      try {
        if (typeof window === 'undefined' || !window.localStorage || typeof key !== 'string' || !key) return
        window.localStorage.setItem(LAST_MODEL_STORAGE_KEY, key)
      } catch { /* storage may be unavailable */ }
    }

    function resolveLocal(config, sessionOverrides, key) {
      const base = config?.defaults?.[key] || { displayName: '', injectIdentity: true, gears: null }
      const override = sessionOverrides?.[key] || {}
      return {
        displayName: Object.prototype.hasOwnProperty.call(override, 'displayName') ? override.displayName : (base.displayName || ''),
        injectIdentity: typeof override.injectIdentity === 'boolean' ? override.injectIdentity : base.injectIdentity !== false,
        gears: base.gears || null,
        selectedStep: typeof override.selectedStep === 'number' ? override.selectedStep : null,
      }
    }

    function findSelectedStep(gears, stored, actualEffort) {
      const steps = gears?.steps || []
      if (steps.length === 0) return 0
      if (typeof stored === 'number' && steps[stored] && steps[stored].mapsTo === actualEffort) return stored
      const found = steps.findIndex((step) => step.mapsTo === actualEffort)
      if (found >= 0) return found
      const first = steps.findIndex((step) => step.mapsTo !== null)
      return first >= 0 ? first : 0
    }

    // ----------------------------------------------------------- app store
    function createApp(vivace) {
      let snapshot = {
        version: 0, sessionId: vivace.selection.current(), config: EMPTY_STATE,
        session: EMPTY_SESSION, catalog: [], loading: true, error: null, catalogLoading: true,
        catalogError: null, configLoaded: false, sessionLoaded: false,
      }
      const listeners = new Set()
      let unsubSelection = null
      let unsubCatalog = null
      let disposed = false
      let overrideRevision = 0
      let loadSeq = 0
      let debounceTimer = null
      let pendingSessionSave = null
      let saveChain = Promise.resolve()
      let globalSaveChain = Promise.resolve()
      let catalogRetryTimer = null
      let confirmedSession = EMPTY_SESSION
      let confirmedSessionId = snapshot.sessionId
      const notify = () => { for (const listener of [...listeners]) { try { listener() } catch { /* ignore */ } } }
      const update = (patch) => {
        if (disposed) return
        snapshot = { ...snapshot, ...patch, version: snapshot.version + 1 }
        notify()
      }
      const rpc = (method, payload) => vivace.rpc.call(`vivace-mascherata.v2.${method}`, payload)
      const runSessionSave = (pending) => {
        const job = async () => {
          try {
            const raw = await rpc('setSession', { sessionId: pending.sessionId, session: pending.session })
            const savedSession = raw?.session || pending.session
            if (!disposed && snapshot.sessionId === pending.sessionId) {
              confirmedSession = savedSession
              confirmedSessionId = pending.sessionId
              if (overrideRevision === pending.revision) {
                update({ config: raw?.config || snapshot.config, session: savedSession, error: null })
              }
            }
            return raw
          } catch (error) {
            if (!disposed && snapshot.sessionId === pending.sessionId && overrideRevision === pending.revision) {
              const baseline = confirmedSessionId === pending.sessionId ? confirmedSession : EMPTY_SESSION
              update({ session: baseline, error: String(error?.message || error) })
            }
            throw error
          }
        }
        // Keep draining after an earlier failed save, while still rejecting this job's own promise.
        saveChain = saveChain.catch(() => {}).then(job)
        return saveChain
      }
      const executeSessionSave = (pending) => {
        const promise = runSessionSave(pending)
        const waiters = Array.isArray(pending.waiters) ? pending.waiters.splice(0) : []
        if (waiters.length > 0) {
          promise.then(
            (raw) => { for (const waiter of waiters) waiter.resolve(raw?.session || pending.session) },
            (error) => { for (const waiter of waiters) waiter.reject(error) },
          )
        }
        return promise
      }
      const takePendingSave = () => {
        if (debounceTimer !== null) { clearTimeout(debounceTimer); debounceTimer = null }
        const pending = pendingSessionSave
        pendingSessionSave = null
        return pending
      }
      const flushPendingSave = () => {
        const pending = takePendingSave()
        return pending ? executeSessionSave(pending) : saveChain
      }
      const schedulePendingSave = (pending, delay) => {
        if (debounceTimer !== null) clearTimeout(debounceTimer)
        pendingSessionSave = pending
        debounceTimer = setTimeout(() => {
          debounceTimer = null
          const next = pendingSessionSave
          pendingSessionSave = null
          if (next) void executeSessionSave(next).catch(() => {})
        }, delay)
        if (debounceTimer && typeof debounceTimer.unref === 'function') debounceTimer.unref()
      }
      const catalogGroupsOf = (state) => {
        const groups = state?.value?.groups ?? state?.groups
        return Array.isArray(groups) ? groups : null
      }
      const applyCatalogSnapshot = (state) => {
        if (disposed) return
        const groups = catalogGroupsOf(state)
        if (groups) {
          update({ catalog: groups, catalogLoading: false, catalogError: null })
          return
        }
        const phase = String(state?.status || state?.phase || '')
        if (phase === 'loading' || phase === 'pending') update({ catalogLoading: true })
        else if (state) update({ catalogLoading: false })
      }
      const loadState = async (sessionId) => {
        const seq = ++loadSeq
        const revisionAtStart = overrideRevision
        const targetId = sessionId || null
        update({ loading: true, error: null })
        try {
          const raw = await rpc('state', sessionId ? { sessionId } : {})
          if (disposed || seq !== loadSeq) return
          const patch = { config: raw?.config || EMPTY_STATE, configLoaded: true, loading: false, error: null }
          if (snapshot.sessionId === targetId) {
            if (overrideRevision === revisionAtStart) {
              const nextSession = raw?.session || EMPTY_SESSION
              patch.session = nextSession
              patch.sessionLoaded = true
              confirmedSession = nextSession
              confirmedSessionId = targetId
            } else {
              patch.sessionLoaded = true
            }
          }
          update(patch)
        } catch (error) {
          if (!disposed && seq === loadSeq) update({ loading: false, error: String(error?.message || error) })
        }
      }
      const refreshCatalog = async () => {
        update({ catalogLoading: true, catalogError: null })
        try {
          const state = await vivace.model.readCatalog()
          if (disposed) return snapshot.catalog
          const groups = catalogGroupsOf(state)
          if (groups) update({ catalog: groups, catalogLoading: false, catalogError: null })
          else update({ catalogLoading: false, catalogError: '模型目录读取失败，请重试' })
        } catch (error) {
          if (!disposed) update({ catalogLoading: false, catalogError: String(error?.message || error) })
        }
        return snapshot.catalog
      }
      const start = () => {
        const remove = vivace.selection.subscribe((id) => {
          if (disposed) return
          const nextId = typeof id === 'string' && id ? id : null
          if (nextId === snapshot.sessionId && !snapshot.loading) return
          overrideRevision += 1
          void flushPendingSave().catch(() => {})
          confirmedSession = EMPTY_SESSION
          confirmedSessionId = nextId
          update({ sessionId: nextId, session: EMPTY_SESSION, loading: true, sessionLoaded: false })
          void loadState(nextId)
        })
        unsubSelection = typeof remove === 'function' ? remove : null
        try {
          const store = typeof vivace.model.catalogState === 'function' ? vivace.model.catalogState() : null
          if (store && typeof store.subscribe === 'function' && typeof store.getSnapshot === 'function') {
            const apply = () => { if (!disposed) { try { applyCatalogSnapshot(store.getSnapshot()) } catch { /* ignore */ } } }
            const off = store.subscribe(apply)
            unsubCatalog = typeof off === 'function' ? off : null
            apply()
          }
        } catch { unsubCatalog = null }
        void loadState(snapshot.sessionId)
        void refreshCatalog()
        catalogRetryTimer = setTimeout(() => {
          catalogRetryTimer = null
          if (!disposed && snapshot.catalog.length === 0 && !snapshot.catalogLoading) void refreshCatalog()
        }, 2500)
        if (catalogRetryTimer && typeof catalogRetryTimer.unref === 'function') catalogRetryTimer.unref()
      }
      const dispose = () => {
        const pending = takePendingSave()
        if (pending) void executeSessionSave(pending).catch(() => {})
        disposed = true
        loadSeq += 1
        if (catalogRetryTimer !== null) { clearTimeout(catalogRetryTimer); catalogRetryTimer = null }
        try { unsubSelection?.() } catch { /* ignore */ }
        try { unsubCatalog?.() } catch { /* ignore */ }
        unsubSelection = null
        unsubCatalog = null
        listeners.clear()
      }
      const saveGlobal = (nextConfig) => {
        const run = async () => {
          if (disposed) throw new Error('应用已关闭')
          if (!snapshot.configLoaded) throw new Error('配置尚未加载完成，请稍后重试')
          const payload = { ...nextConfig }
          if (!Number.isFinite(payload.revision)) payload.revision = snapshot.config?.revision || 0
          try {
            const raw = await rpc('setGlobal', { config: payload, sessionId: snapshot.sessionId || undefined })
            if (!disposed) update({ config: raw?.config || payload, error: null })
            return raw
          } catch (error) {
            const message = String(error?.message || error)
            if (error?.code === 'CONFIG_CONFLICT' || /CONFIG_CONFLICT/.test(message)) {
              await loadState(snapshot.sessionId || null)
              throw new Error('配置已在其他地方更新，已刷新为最新配置，请重试刚才的操作')
            }
            throw error
          }
        }
        globalSaveChain = globalSaveChain.catch(() => {}).then(run)
        return globalSaveChain
      }
      const saveSession = async (nextSession) => {
        const sessionId = snapshot.sessionId
        if (!sessionId) throw new Error('当前没有选中的会话')
        const raw = await rpc('setSession', { sessionId, session: nextSession })
        update({ config: raw?.config || snapshot.config, session: raw?.session || nextSession, error: null })
      }
      const updateOverride = async (key, patch, options = {}) => {
        const sessionId = snapshot.sessionId
        if (!sessionId) throw new Error('当前没有选中的会话')
        if (!snapshot.sessionLoaded) throw new Error('会话状态尚未加载完成，请稍后重试')
        const previous = confirmedSessionId === sessionId ? confirmedSession : EMPTY_SESSION
        const overrides = { ...(snapshot.session?.overrides || {}) }
        const next = { ...(overrides[key] || {}) }
        for (const [name, value] of Object.entries(patch || {})) {
          if (value === null || value === undefined) delete next[name]
          else next[name] = value
        }
        if (Object.keys(next).length === 0) delete overrides[key]
        else overrides[key] = next
        const nextSession = { version: 1, overrides }
        overrideRevision += 1
        const pending = { sessionId, session: nextSession, previous, revision: overrideRevision }
        update({ session: { ...(snapshot.session || EMPTY_SESSION), version: 1, overrides }, error: null })
        const delay = options && options.defer ? Math.max(1, Number(options.defer) || 180) : 0
        if (delay > 0) {
          let waiterResolve = null
          let waiterReject = null
          const waiter = new Promise((resolve, reject) => { waiterResolve = resolve; waiterReject = reject })
          const entry = { resolve: waiterResolve, reject: waiterReject }
          if (pendingSessionSave && pendingSessionSave.sessionId === sessionId) {
            const existing = pendingSessionSave
            existing.session = nextSession
            existing.revision = overrideRevision
            existing.waiters = [...(existing.waiters || []), entry]
            schedulePendingSave(existing, delay)
          } else {
            if (pendingSessionSave) void executeSessionSave(takePendingSave()).catch(() => {})
            pending.waiters = [entry]
            schedulePendingSave(pending, delay)
          }
          return waiter
        }
        const previousPending = takePendingSave()
        if (previousPending) {
          if (previousPending.sessionId === sessionId) {
            pending.waiters = [...(pending.waiters || []), ...(previousPending.waiters || [])]
          } else {
            void executeSessionSave(previousPending).catch(() => {})
          }
        }
        await executeSessionSave(pending)
        return nextSession
      }
      const findModel = (key) => {
        for (const group of snapshot.catalog || []) {
          for (const model of group.models || []) {
            if (modelKeyOf(group.id, model.id) === key) return { provider: group, model }
          }
        }
        return null
      }
      return {
        vivace,
        subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
        getSnapshot: () => snapshot,
        start, dispose, loadState, refreshCatalog, saveGlobal, saveSession, updateOverride, findModel,
      }
    }

    function useDirectory(app, sessionId) {
      const dir = sessionId ? app.vivace.model.directory(sessionId) : null
      const subscribe = useCallback((listener) => (dir ? dir.subscribe(listener) : () => {}), [dir])
      const get = useCallback(() => (dir ? dir.getSnapshot() : EMPTY_DIR), [dir])
      const snap = useSyncExternalStore(subscribe, get, get)
      useEffect(() => {
        if (!dir) return
        try {
          const promise = dir.load()
          if (promise && typeof promise.catch === 'function') promise.catch(() => {})
        } catch { /* surfaced on store */ }
      }, [dir])
      return snap
    }

    function modelInfoFor(app, dirSnap, st, current) {
      const key = current ? modelKeyOf(current.provider, current.model) : ''
      const info = app.findModel(key) || (() => {
        for (const group of dirSnap.groups || []) {
          for (const model of group.models || []) {
            if (modelKeyOf(group.id, model.id) === key) return { provider: group, model }
          }
        }
        return null
      })()
      return { key, info }
    }

    function useGearSelection(app, current, directory, resolved, gears, effectiveEffort, hostLocked = false, reportFailure = null) {
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const selectedIndex = findSelectedStep(gears, resolved.selectedStep, effectiveEffort)
      const selectStep = useCallback(async (index) => {
        if (busy || hostLocked || !current || !gears) return
        const step = gears.steps?.[index]
        if (!step) return
        const report = (err) => {
          if (typeof reportFailure !== 'function') return
          try { reportFailure(err instanceof Error ? err : new Error(String(err))) } catch { /* optional host callback */ }
        }
        if (!step.mapsTo) {
          const message = '这个档位还没有映射到真实推理等级'
          setError(message)
          report(new Error(message))
          return
        }
        setBusy(true)
        setError('')
        try {
          if (step.mapsTo !== effectiveEffort) {
            if (!directory) throw new Error('当前会话无法切换模型档位')
            const result = await directory.select({ provider: current.provider, model: current.model, reasoningEffort: step.mapsTo })
            if (result && result.ok === false) throw new Error(result.error?.message || '切换真实档位失败')
          }
          await app.updateOverride(modelKeyOf(current.provider, current.model), { selectedStep: index })
        } catch (err) {
          const message = String(err?.message || err)
          setError(message)
          report(err)
        } finally {
          setBusy(false)
        }
      }, [app, busy, hostLocked, current, directory, effectiveEffort, gears, reportFailure])
      return { selectedIndex, selectStep, busy, error, setError }
    }

    // ----------------------------------------------------------- icons
    function BoltIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M13.2 2.6 5.4 13.3h5.7L9.9 21.4l8.7-11.6h-5.9l.5-7.2Z',
          stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function ResetIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 17, height: 17, fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M4 4.2v5.4h5.4M4.6 9.6A8.1 8.1 0 1 1 5 16.2',
          stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function MusicGlyph({ size = 16 }) {
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', 'aria-hidden': 'true' },
        h('ellipse', { cx: 8.9, cy: 17.2, rx: 3.4, ry: 2.55, transform: 'rotate(-18 8.9 17.2)', fill: 'currentColor' }),
        h('path', { d: 'M11.8 16.2V5.1', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' }),
        h('path', { d: 'M12.1 5.1c3.4-.2 5.5 1.1 6.3 3.7-1.3-1-2.8-1.3-4.6-1.1l-1.7.4', fill: 'currentColor' }))
    }

    function SelectBox({ value, options, onChange, placeholder, disabled, className, ariaLabel, size, up }) {
      const [open, setOpen] = useState(false)
      const [active, setActive] = useState(0)
      const rootRef = useRef(null)
      const listRef = useRef(null)
      const items = (options || []).map((option) => ({
        value: String(option?.value ?? ''),
        label: String(option?.label ?? option?.value ?? ''),
        disabled: option?.disabled === true,
      }))
      const currentIndex = items.findIndex((item) => item.value === String(value ?? ''))
      const current = currentIndex >= 0 ? items[currentIndex] : null
      useEffect(() => {
        if (!open || typeof document === 'undefined') return undefined
        const closeOutside = (event) => {
          if (!rootRef.current?.contains?.(event.target)) setOpen(false)
        }
        document.addEventListener('pointerdown', closeOutside, true)
        document.addEventListener('mousedown', closeOutside, true)
        return () => {
          document.removeEventListener('pointerdown', closeOutside, true)
          document.removeEventListener('mousedown', closeOutside, true)
        }
      }, [open])
      useEffect(() => {
        if (!open) return
        try {
          const el = listRef.current?.querySelector?.(`[data-vm-option="${active}"]`)
          el?.scrollIntoView?.({ block: 'nearest' })
        } catch { /* optional scrolling */ }
      }, [open, active])
      const showList = () => {
        const initial = currentIndex >= 0 ? currentIndex : Math.max(0, items.findIndex((item) => !item.disabled))
        setActive(initial)
        setOpen(true)
      }
      const pick = (index) => {
        const option = items[index]
        if (!option || option.disabled) return
        setOpen(false)
        if (option.value !== String(value ?? '')) onChange?.(option.value)
      }
      const move = (direction) => {
        if (items.length === 0) return
        let next = active
        for (let step = 0; step < items.length; step += 1) {
          next = (next + direction + items.length) % items.length
          if (!items[next].disabled) { setActive(next); break }
        }
      }
      const onKeyDown = (event) => {
        if (disabled) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault(); event.stopPropagation()
          if (!open) showList(); else move(1)
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault(); event.stopPropagation()
          if (open) move(-1)
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); event.stopPropagation()
          if (open) pick(active); else showList()
        } else if (event.key === 'Escape') {
          if (open) { event.preventDefault(); event.stopPropagation(); setOpen(false) }
        } else if (event.key === 'Home' && open) {
          event.preventDefault(); setActive(0)
        } else if (event.key === 'End' && open) {
          event.preventDefault(); setActive(Math.max(0, items.length - 1))
        } else if (event.key === 'Tab') {
          setOpen(false)
        }
      }
      return h('div', { ref: rootRef, className: `vm-selectbox${className ? ' ' + className : ''}${open ? ' vm-selectbox-open' : ''}` },
        h('button', {
          type: 'button', className: `vm-select-trigger${size === 'sm' ? ' vm-select-trigger-sm' : ''}`,
          role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': open,
          'aria-label': ariaLabel, disabled,
          onClick: () => { if (!disabled) { if (open) setOpen(false); else showList() } },
          onKeyDown,
        },
          h('span', { className: `vm-select-value${current ? '' : ' vm-select-placeholder'}` }, current ? current.label : (placeholder || '请选择')),
          h('span', { className: 'vm-select-chevron', 'aria-hidden': 'true' },
            h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none' },
              h('path', { d: 'm7.5 9.5 4.5 4.5 4.5-4.5', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }))),
        ),
        open ? h('div', { ref: listRef, className: `vm-select-list${up ? ' vm-select-list-up' : ''}`, role: 'listbox', 'aria-label': ariaLabel || '选项' },
          items.map((option, index) => {
            const selected = option.value === String(value ?? '')
            return h('button', {
              key: `${option.value}-${index}`, type: 'button', role: 'option', 'aria-selected': selected,
              'data-vm-option': index, disabled: option.disabled,
              className: `vm-select-option${index === active ? ' vm-select-option-active' : ''}${selected ? ' vm-select-option-selected' : ''}`,
              onMouseMove: () => { if (!option.disabled && index !== active) setActive(index) },
              onClick: () => pick(index),
            }, h('span', { className: 'vm-select-option-label' }, option.label),
              selected ? h('span', { className: 'vm-select-check', 'aria-hidden': 'true' }, '✓') : null)
          }),
        ) : null,
      )
    }

    // ----------------------------------------------------------- flow canvas
    function MusicCanvas({ active }) {
      const canvasRef = useRef(null)
      const effectId = effectOf(active)
      const enabled = effectId !== 'none'
      const liveRef = useRef(active)
      liveRef.current = active

      useEffect(() => {
        if (!enabled) return undefined
        const canvas = canvasRef.current
        const ctx = canvas && canvas.getContext && canvas.getContext('2d')
        if (!canvas || !ctx) return undefined
        const motionQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
        let reduced = motionQuery ? motionQuery.matches === true : false
        let width = 1
        let height = 24
        let totalHeight = 24
        let offsetY = 0
        let raf = 0
        let lastDraw = 0
        let observer = null
        let intersecting = true
        let pageVisible = !(typeof document !== 'undefined' && document.hidden)
        let intersectObserver = null
        let rngState = 0x9e3779b9 >>> 0
        const rand = () => {
          rngState += 0x6D2B79F5
          let t = rngState
          t = Math.imul(t ^ (t >>> 15), t | 1)
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296
        }
        const randRange = (min, max) => min + (max - min) * rand()
        const live = () => liveRef.current || {}
        const white = (alpha) => `rgba(255,255,255,${Math.max(0, Math.min(1, alpha)).toFixed(3)})`
        const rgba = (rgb, alpha) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`
        const currentParams = () => {
          const a = live()
          const defs = EFFECT_PARAM_DEFS[effectId] || []
          const input = a.params && typeof a.params === 'object' ? a.params : {}
          const out = {}
          for (const def of defs) out[def.key] = Number.isFinite(input[def.key]) ? clampNumber(input[def.key], def.min, def.max) : def.default
          return out
        }
        const canDraw = () => intersecting && pageVisible
        const syncPausedClass = () => {
          try {
            const wrap = canvas.closest && canvas.closest('.vm-track-wrap')
            if (!wrap) return
            if (!intersecting || !pageVisible) wrap.classList.add('vm-paused')
            else wrap.classList.remove('vm-paused')
          } catch { /* cosmetic pause only */ }
        }

        let dots = []
        let leaves = []
        let leafPile = []
        let leafPileReady = false
        let leafPileWidth = 0
        let leafPileSurface = null
        let leafPileAtlas = null
        let leafPileAtlasKey = ''
        let leafPileAtlasBuiltAt = -Infinity
        let leafPileDirtyAt = 0
        let leafSimTime = 0
        let bubbles = []
        let meteors = []
        let meteorNextAt = 0
        let meteorWave = 0
        let fireworks = []
        let fireworkNextAt = 0
        let lastFireworkX = -1
        let fireworksStatic = null
        let rippleRings = []
        let rippleTimers = []
        let rippleStatic = null
        let arcState = { paths: [], extras: [], expiresAt: 0, nextAt: 0, staticReady: false }
        let glitchBlocks = []
        let glitchNextAt = 0
        let glitchKey = ''
        let bandCache = { key: '', gradients: [] }
        let barsEnv = []

        const syncDots = (intensity) => {
          const target = Math.max(3, Math.min(46, Math.round(Math.round(23 * intensity) * clampNumber(width / 200, 0.25, 1.15))))
          while (dots.length < target) {
            dots.push({
              x: rand() * Math.max(1, width), y: height * (0.18 + rand() * 0.64),
              radius: 0.55 + rand() * 1.12, opacity: 0.48 + rand() * 0.45,
              speed: 4 + rand() * 15, phase: rand() * Math.PI * 2,
              twinkle: 0.75 + rand() * 1.8, tail: 2 + rand() * 7,
            })
          }
          if (dots.length > target) dots.length = target
        }
        const buildLeafPile = (intensity) => {
          leafPileReady = true
          leafPileWidth = width
          const safeWidth = Math.max(1, width)
          const strength = clampNumber(intensity, 0.2, 2)
          const moundCount = safeWidth < 70 ? 1 : safeWidth < 190 ? 2 : safeWidth < 430 ? 3 : 4
          const mounds = Array.from({ length: moundCount }, (_, i) => ({
            center: safeWidth * ((i + 0.5) / moundCount) + randRange(-0.16, 0.16) * (safeWidth / moundCount),
            radius: Math.max(9, (safeWidth / moundCount) * randRange(0.42, 0.6)),
            peak: randRange(1.15, 2.35) * (0.72 + 0.26 * strength),
          }))
          const baseline = height - randRange(1.0, 1.5)
          const edgeWidth = Math.min(15, Math.max(5, safeWidth * 0.2))
          const edgePeak = Math.min(5.0, height * 0.215 * (0.88 + 0.12 * strength))
          const surfaceAt = (x) => {
            let lift = 0
            for (const mound of mounds) {
              const d = (x - mound.center) / mound.radius
              lift += mound.peak * Math.exp(-d * d * 2.1)
            }
            const end = Math.pow(Math.max(0, 1 - x / edgeWidth), 1.25) + Math.pow(Math.max(0, 1 - (safeWidth - x) / edgeWidth), 1.25)
            return clampNumber(baseline - lift - edgePeak * Math.min(1, end), height - Math.max(6.0, height * 0.255), height - 0.95)
          }
          const surface = new Float32Array(Math.ceil(safeWidth) + 1)
          for (let i = 0; i < surface.length; i += 1) surface[i] = surfaceAt(Math.min(safeWidth, i))
          leafPileSurface = surface
          leafPile = []
          const count = Math.max(6, Math.min(460, Math.round(safeWidth * (0.92 + 0.42 * strength))))
          const depthMax = 6.2
          for (let i = 0; i < count; i += 1) {
            const x = rand() * safeWidth
            const top = surface[Math.min(surface.length - 1, Math.round(x))]
            const y = top + Math.pow(rand(), 1.55) * depthMax + randRange(-0.35, 0.55)
            leafPile.push({
              x, y, angle: randRange(-0.95, 0.95), size: randRange(0.6, 0.98), mix: rand(), flip: randRange(0.72, 1),
            })
          }
          leafPile.sort((a, b) => b.y - a.y)
          leafPileAtlasKey = ''
          leafPileAtlasBuiltAt = -Infinity
          leafPileDirtyAt = 0
        }
        const drawLeafShape = (target, leaf, x, y, angle, scaleX, alpha, fxRgb, baseHex, fxHex, sizeParam) => {
          const fillHex = mixHex(baseHex, fxHex, leaf.mix)
          const fillRgb = parseHexRgb(fillHex) || fxRgb
          const len = 5.8 * leaf.size * sizeParam
          const wid = 1.95 * leaf.size * sizeParam
          target.save()
          target.translate(x, y)
          target.rotate(angle)
          target.scale(scaleX, 1)
          target.fillStyle = rgba(fillRgb, alpha)
          target.strokeStyle = `rgba(24,16,10,${(0.36 * Math.min(1, alpha)).toFixed(3)})`
          target.lineWidth = 0.85
          target.beginPath()
          target.moveTo(-len, 0)
          target.bezierCurveTo(-len * 0.56, -wid, len * 0.24, -wid * 0.92, len, 0)
          target.bezierCurveTo(len * 0.24, wid * 0.92, -len * 0.56, wid, -len, 0)
          target.closePath()
          target.fill()
          target.stroke()
          target.strokeStyle = white(0.34 * Math.min(1, alpha))
          target.lineWidth = 0.7
          target.beginPath()
          target.moveTo(-len * 0.95, 0)
          target.lineTo(len * 0.86, 0)
          target.stroke()
          target.restore()
        }
        // Bake the static pile (a shadow bed + a thick blanket of overlapping leaves)
        // into an offscreen canvas once per style/width, then blit it above the falling
        // leaves every frame. The bed guarantees the track's bottom edge stays covered.
        const ensureLeafPileAtlas = (fxRgb, baseRgb, fxHex, baseHex, sizeParam, intensity, now, allowThrottle) => {
          const dpr = Math.min(typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1, 2)
          const buildWidth = Math.max(1, leafPileWidth || width)
          const key = `${fxHex}|${baseHex}|${sizeParam.toFixed(2)}|${intensity.toFixed(2)}|${buildWidth.toFixed(1)}|${dpr}`
          if (leafPileAtlas && leafPileAtlasKey === key) return leafPileAtlas
          // While dragging colors/size sliders, reuse the previous bake for up to ~90ms; the final
          // value is always rebuilt on a later frame once changes settle.
          if (allowThrottle && leafPileAtlas && leafPileAtlasKey && now - leafPileAtlasBuiltAt < 90) return leafPileAtlas
          if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null
          if (!leafPileAtlas) leafPileAtlas = document.createElement('canvas')
          leafPileAtlas.width = Math.max(1, Math.round(buildWidth * dpr))
          leafPileAtlas.height = Math.max(1, Math.round(totalHeight * dpr))
          const atlasCtx = leafPileAtlas.getContext && leafPileAtlas.getContext('2d')
          if (!atlasCtx) { leafPileAtlasKey = ''; return null }
          atlasCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
          atlasCtx.translate(0, offsetY)
          atlasCtx.globalCompositeOperation = 'source-over'
          const surface = leafPileSurface
          if (surface && surface.length) {
            const blend = parseHexRgb(mixHex(baseHex, fxHex, 0.58)) || fxRgb
            const rim = parseHexRgb(mixHex(baseHex, fxHex, 0.24)) || baseRgb
            const bed = atlasCtx.createLinearGradient(0, height - 9, 0, height + 14)
            bed.addColorStop(0, rgba(blend, 0.95))
            bed.addColorStop(1, rgba([Math.round(rim[0] * 0.5), Math.round(rim[1] * 0.5), Math.round(rim[2] * 0.5)], 0.97))
            atlasCtx.fillStyle = bed
            atlasCtx.beginPath()
            for (let i = 0; i < surface.length; i += 1) {
              const x = Math.min(buildWidth, i)
              if (i === 0) atlasCtx.moveTo(x, surface[i] + 0.6)
              else atlasCtx.lineTo(x, surface[i] + 0.6)
            }
            for (let i = surface.length - 1; i >= 0; i -= 1) {
              atlasCtx.lineTo(Math.min(buildWidth, i), surface[i] + 5.7)
            }
            atlasCtx.closePath()
            atlasCtx.fill()
          }
          const alpha = 0.97 * (0.8 + 0.2 * intensity)
          for (const pile of leafPile) {
            drawLeafShape(atlasCtx, pile, clampNumber(pile.x, 0, Math.max(0, buildWidth)), pile.y, pile.angle, pile.flip, alpha, fxRgb, baseHex, fxHex, sizeParam)
          }
          leafPileAtlasKey = key
          leafPileAtlasBuiltAt = now
          return leafPileAtlas
        }
        const syncLeaves = (params, intensity, now) => {
          const widthFactor = width < 24 ? 0.28 : clampNumber(width / 200, 0.3, 1.15)
          const target = Math.max(1, Math.min(18, Math.round((7 + 9 * intensity) * widthFactor)))
          if (!leafPileReady) {
            buildLeafPile(intensity)
          } else if (Math.abs(leafPileWidth - width) > 0.4) {
            if (reduced) buildLeafPile(intensity)
            else {
              if (!leafPileDirtyAt) leafPileDirtyAt = now
              if (now - leafPileDirtyAt >= 160) buildLeafPile(intensity)
            }
          } else if (leafPileDirtyAt) {
            leafPileDirtyAt = 0
          }
          while (leaves.length < target) {
            leaves.push({
              x: randRange(0, Math.max(1, width)), y: randRange(-6, Math.max(1, height - 11.5)),
              vy: randRange(1, 4), maxFall: randRange(10, 17), phase: rand() * Math.PI * 2,
              swayAmp: randRange(0.6, 1.3), swayFreq: randRange(1.2, 2.7), spinPhase: rand() * Math.PI * 2,
              spinSpeed: randRange(-2.4, 2.4), tilt: randRange(-0.55, 0.55), size: randRange(0.75, 1.3),
              mix: randRange(0, 1), waitingUntil: 0,
            })
          }
          if (leaves.length > target) leaves.length = target
        }
        const syncBubbles = (intensity) => {
          const widthFactor = clampNumber(width / 190, 0.35, 1.15)
          const target = Math.max(2, Math.min(11, Math.round((4 + 5 * intensity) * widthFactor)))
          while (bubbles.length < target) {
            bubbles.push({
              phase: rand(), xBase: randRange(0.08, 0.92), size: randRange(0.72, 1.28),
              rate: randRange(0.05, 0.1), wobble: randRange(0.5, 1.3), wobblePhase: rand() * Math.PI * 2,
            })
          }
          if (bubbles.length > target) bubbles.length = target
        }

        const resize = () => {
          const box = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 1, height: 24 }
          width = Math.max(1, box.width || 1)
          height = 24
          totalHeight = Math.max(24, box.height || 24)
          offsetY = (totalHeight - height) / 2
          const dpr = Math.min(typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1, 2)
          const pixelWidth = Math.max(1, Math.round(width * dpr))
          const pixelHeight = Math.max(1, Math.round(totalHeight * dpr))
          const resized = canvas.width !== pixelWidth || canvas.height !== pixelHeight
          if (resized) {
            canvas.width = pixelWidth
            canvas.height = pixelHeight
            bandCache = { key: '', gradients: [] }
            glitchKey = ''
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          if (reduced) drawFrame(0, 16)
          else if (resized) {
            const now = typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()
            drawFrame(now, 16)
            lastDraw = now
          }
        }

        const drawDots = (now, dt, a, fxRgb, fxHex, intensity, speed, params) => {
          syncDots(intensity)
          ctx.lineCap = 'butt'
          const glowScale = params.glow
          const trailScale = params.trail
          const radiusScale = 0.85 + 0.15 * intensity
          const opacityScale = Math.min(1, 0.68 + 0.32 * intensity)
          for (const p of dots) {
            if (!reduced) p.x += p.speed * speed * dt / 1000
            if (p.x > width + 10) p.x = -10
            p.y = Math.max(2, Math.min(height - 2, p.y))
            const flicker = 0.78 + Math.sin(now * 0.001 * p.twinkle + p.phase) * 0.22
            const alpha = Math.min(1, p.opacity * opacityScale * flicker)
            const radius = p.radius * radiusScale
            const glowRadius = radius * 4.2 * glowScale
            const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius)
            glow.addColorStop(0, white(alpha))
            glow.addColorStop(0.3, rgba(fxRgb, alpha * 0.56))
            glow.addColorStop(1, rgba(fxRgb, 0))
            ctx.fillStyle = glow
            ctx.beginPath()
            ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2)
            ctx.fill()
            if (!reduced && trailScale > 0.01) {
              const tail = p.tail * trailScale
              const trail = ctx.createLinearGradient(p.x - tail, p.y, p.x, p.y)
              trail.addColorStop(0, rgba(fxRgb, 0))
              trail.addColorStop(1, rgba(fxRgb, alpha * 0.55))
              ctx.strokeStyle = trail
              ctx.lineWidth = Math.max(0.35, radius * 0.55)
              ctx.beginPath()
              ctx.moveTo(p.x - tail, p.y)
              ctx.lineTo(p.x, p.y)
              ctx.stroke()
            }
            ctx.fillStyle = white(Math.min(1, alpha + 0.08))
            ctx.beginPath()
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
            ctx.fill()
          }
        }

        const drawBand = (now, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params) => {
          const t = reduced ? 0 : now * 0.001 * speed
          const layers = Math.max(1, Math.round(params.layers))
          const wave = params.wave
          const cacheKey = `${width}|${fxHex}|${baseHex}|${intensity}|${layers}`
          if (bandCache.key !== cacheKey) {
            const grads = []
            for (let index = 0; index < layers; index += 1) {
              const grad = ctx.createLinearGradient(0, 0, width, 0)
              grad.addColorStop(0, rgba(fxRgb, 0))
              grad.addColorStop(0.18, rgba(index === layers - 1 ? baseRgb : fxRgb, Math.min(0.58, 0.22 + 0.14 * intensity)))
              grad.addColorStop(0.5, white(Math.min(0.58, 0.32 + 0.14 * intensity)))
              grad.addColorStop(0.82, rgba(fxRgb, Math.min(0.5, 0.22 + 0.12 * intensity)))
              grad.addColorStop(1, rgba(baseRgb, 0))
              grads.push(grad)
            }
            bandCache = { key: cacheKey, gradients: grads }
          }
          const presets = [
            { y: 0.34, amp: 0.2, freq: 1.0, thick: 0.15, speed: 0.9, phase: 0.0 },
            { y: 0.56, amp: 0.24, freq: 0.82, thick: 0.12, speed: 0.7, phase: 1.9 },
            { y: 0.7, amp: 0.15, freq: 1.3, thick: 0.1, speed: 1.1, phase: 3.4 },
            { y: 0.44, amp: 0.17, freq: 1.55, thick: 0.09, speed: 1.3, phase: 4.8 },
          ]
          for (let index = 0; index < layers; index += 1) {
            const layer = presets[index % presets.length]
            const amplitude = height * layer.amp * (0.6 + 0.4 * intensity) * wave
            const thickness = Math.max(1.2, height * layer.thick * (0.62 + 0.38 * intensity))
            const phase = t * layer.speed + layer.phase + index * 0.8
            const yAt = (x) => height * layer.y + Math.sin((x / Math.max(1, width)) * Math.PI * 2 * layer.freq + phase) * amplitude
            ctx.beginPath()
            for (let x = 0; x <= width; x += 3) {
              const y = yAt(x) - thickness / 2
              if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
            }
            for (let x = width; x >= 0; x -= 3) ctx.lineTo(x, yAt(x) + thickness / 2)
            ctx.closePath()
            ctx.fillStyle = bandCache.gradients[index]
            ctx.fill()
            if (index < 2) {
              ctx.strokeStyle = white(0.14 + 0.08 * intensity)
              ctx.lineWidth = 0.8
              ctx.beginPath()
              for (let x = 0; x <= width; x += 4) {
                const y = yAt(x)
                if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
              }
              ctx.stroke()
            }
          }
        }

        const drawBars = (now, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params) => {
          const t = reduced ? 0 : now * 0.001 * speed
          const gap = Math.max(5, Math.min(12, Math.round(params.gap)))
          const count = Math.max(3, Math.floor(width / gap))
          const wave = params.wave
          if (barsEnv.length !== count) barsEnv = Array.from({ length: count }, () => 0.45)
          const dtStep = reduced ? 1 : 0.24
          const lineWidth = Math.max(2, Math.min(3.2, gap * 0.38)) * (0.82 + 0.18 * intensity)
          const caps = []
          ctx.lineCap = 'round'
          for (let i = 0; i < count; i += 1) {
            const p1 = Math.sin(t * (4.2 + (i % 3) * 0.7) + i * 1.1)
            const p2 = Math.sin(t * (2.1 + i * 0.17) + i * 0.55)
            const target = Math.max(0.08, Math.min(1, 0.52 + 0.32 * p1 + 0.22 * p2))
            barsEnv[i] += (target - barsEnv[i]) * (target > barsEnv[i] ? 0.55 : dtStep)
            const x = (i + 0.5) * width / count
            const half = Math.min(height / 2 - 1.5, (height * 0.06 + height * 0.38 * barsEnv[i] * (0.55 + 0.45 * intensity)) * wave)
            const color = mixHex(baseHex, fxHex, count > 1 ? i / (count - 1) : 0)
            const rgb = parseHexRgb(color) || fxRgb
            ctx.strokeStyle = rgba(rgb, 0.8)
            ctx.lineWidth = lineWidth
            ctx.beginPath()
            ctx.moveTo(x, height / 2 - half)
            ctx.lineTo(x, height / 2 + half)
            ctx.stroke()
            if (half > 1.4) caps.push([x, height / 2 - half])
          }
          if (caps.length > 0) {
            ctx.strokeStyle = white(Math.min(0.85, 0.45 + 0.12 * intensity))
            ctx.lineWidth = Math.max(1.2, lineWidth * 0.55)
            ctx.beginPath()
            for (const [x, y] of caps) {
              ctx.moveTo(x, y)
              ctx.lineTo(x, y + Math.min(1.6, height * 0.07))
            }
            ctx.stroke()
          }
          ctx.lineCap = 'butt'
        }

        const drawRipple = (now, a, fxRgb, intensity, speed, params) => {
          const drops = Math.max(1, Math.min(4, Math.round(params.drops)))
          const spread = params.spread
          const maxRadius = Math.max(10, Math.min(width * 0.3, 86) * spread * (0.85 + 0.15 * intensity))
          const drawRing = (x, y, p, alphaScale) => {
            const rx = 1.5 + p * maxRadius
            const ry = Math.min(9.5, Math.max(1, rx * 0.36))
            const alpha = Math.pow(1 - p, 1.15) * (0.46 + 0.22 * intensity) * alphaScale
            ctx.strokeStyle = rgba(fxRgb, alpha)
            ctx.lineWidth = Math.max(0.75, 1.65 * (1 - p) * (0.7 + 0.3 * intensity))
            ctx.beginPath()
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
            ctx.stroke()
          }
          if (reduced) {
            if (!rippleStatic || rippleStatic.length !== drops) {
              rippleStatic = Array.from({ length: drops }, (_, s) => ({
                x: width * (0.12 + rand() * 0.76),
                y: height * (0.36 + rand() * 0.28),
                progress: 0.22 + s * 0.2,
              }))
            }
            for (const drop of rippleStatic) {
              drawRing(drop.x, drop.y, drop.progress, 1)
              drawRing(drop.x, drop.y, drop.progress * 0.55, 0.55)
            }
            return
          }
          const interval = 1400 / Math.max(0.35, speed)
          if (rippleTimers.length !== drops) {
            rippleTimers = Array.from({ length: drops }, () => now + randRange(0, interval * 0.85))
            rippleRings = []
          }
          for (let s = 0; s < drops; s += 1) {
            if (now >= rippleTimers[s]) {
              const x = width * (0.1 + rand() * 0.8)
              const y = height * (0.34 + rand() * 0.32)
              rippleRings.push({ x, y, bornAt: now, lifeMs: interval * randRange(0.9, 1.2), maxR: maxRadius * randRange(0.8, 1.15) })
              rippleTimers[s] = now + interval * randRange(0.6, 1.4)
            }
          }
          if (rippleRings.length > 14) rippleRings.splice(0, rippleRings.length - 14)
          const alive = []
          for (const ring of rippleRings) {
            const p = (now - ring.bornAt) / ring.lifeMs
            if (p < 0 || p >= 1) continue
            alive.push(ring)
            const rx = 1.5 + p * ring.maxR
            const ry = Math.min(9.5, Math.max(1, rx * 0.36))
            const alpha = Math.pow(1 - p, 1.15) * (0.46 + 0.22 * intensity)
            ctx.strokeStyle = rgba(fxRgb, alpha)
            ctx.lineWidth = Math.max(0.75, 1.65 * (1 - p) * (0.7 + 0.3 * intensity))
            ctx.beginPath()
            ctx.ellipse(ring.x, ring.y, rx, ry, 0, 0, Math.PI * 2)
            ctx.stroke()
            if (p < 0.14) {
              const born = 1 - p / 0.14
              const glow = ctx.createRadialGradient(ring.x, ring.y, 0, ring.x, ring.y, 4.5)
              glow.addColorStop(0, white(0.42 * born * intensity))
              glow.addColorStop(1, rgba(fxRgb, 0))
              ctx.fillStyle = glow
              ctx.beginPath()
              ctx.arc(ring.x, ring.y, 4.5, 0, Math.PI * 2)
              ctx.fill()
            }
          }
          rippleRings = alive
        }

        const makeBolt = (intensity) => {
          const segments = 8 + Math.floor(rand() * 4)
          const startX = randRange(0, width * 0.16)
          const endX = randRange(width * 0.84, width)
          const startY = randRange(height * 0.28, height * 0.72)
          const endY = randRange(height * 0.28, height * 0.72)
          const amplitude = height * 0.4 * (0.6 + 0.4 * intensity)
          const points = []
          for (let i = 0; i <= segments; i += 1) {
            const env = i === 0 || i === segments ? 0.06 : 0.3 + 0.7 * Math.sin(Math.PI * i / segments)
            const x = startX + (endX - startX) * i / segments
            const y = startY + (endY - startY) * i / segments + (rand() * 2 - 1) * amplitude * env
            points.push([x, Math.max(3, Math.min(height - 3, y))])
          }
          return points
        }
        const makeArcExtras = (main, branches, intensity) => {
          const extras = []
          for (let b = 0; b < branches; b += 1) {
            const origin = main[2 + Math.floor(rand() * Math.max(1, main.length - 4))]
            if (!origin) continue
            const dir = rand() < 0.5 ? -1 : 1
            const points = [[origin[0], origin[1]]]
            let x = origin[0]
            let y = origin[1]
            const steps = 2 + Math.floor(rand() * 2)
            for (let i = 0; i < steps; i += 1) {
              x += randRange(2, 9) * (0.5 + 0.5 * rand())
              y += dir * randRange(1.5, 5) * (0.5 + 0.4 * intensity)
              points.push([Math.min(width, Math.max(0, x)), Math.max(3, Math.min(height - 3, y))])
            }
            extras.push(points)
          }
          return extras
        }
        const strokeArc = (points, rgb, lineWidth, alpha) => {
          ctx.strokeStyle = rgba(rgb, alpha)
          ctx.lineWidth = lineWidth
          ctx.lineJoin = 'round'
          ctx.lineCap = 'round'
          ctx.beginPath()
          points.forEach(([x, y], index) => { if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) })
          ctx.stroke()
        }
        const drawArc = (now, a, fxRgb, intensity, speed, params) => {
          const branches = Math.max(0, Math.min(3, Math.round(params.branches)))
          const rest = params.rest
          const drawBolt = (main, extras, fade) => {
            for (const extra of extras) {
              strokeArc(extra, fxRgb, 1.2, 0.55 * fade)
            }
            strokeArc(main, fxRgb, 4.2, 0.2 * fade)
            strokeArc(main, fxRgb, 2.0, 0.78 * fade)
            strokeArc(main, [255, 255, 255], 0.95, Math.min(1, 0.55 * fade + 0.25 * fade))
          }
          if (reduced) {
            if (!arcState.staticReady) {
              const main = makeBolt(intensity)
              arcState.paths = [main]
              arcState.extras = makeArcExtras(main, branches, intensity)
              arcState.staticReady = true
            }
            drawBolt(arcState.paths[0], arcState.extras, 1)
            return
          }
          if (!arcState.paths.length && arcState.nextAt === 0) arcState.nextAt = now
          if (now >= arcState.nextAt) {
            const main = makeBolt(intensity)
            arcState.paths = [main]
            arcState.extras = makeArcExtras(main, branches, intensity)
            const life = randRange(260, 430) / Math.max(0.5, speed)
            arcState.bornAt = now
            arcState.expiresAt = now + life
            arcState.nextAt = arcState.expiresAt + randRange(420, 900) * rest / Math.max(0.4, speed)
          }
          if (!arcState.paths.length || now >= arcState.expiresAt) return
          const age = now - arcState.bornAt
          const life = Math.max(1, arcState.expiresAt - arcState.bornAt)
          const fadeIn = Math.min(1, age / 25)
          const fadeOut = age < life * 0.45 ? 1 : Math.max(0, 1 - (age - life * 0.45) / (life * 0.55))
          drawBolt(arcState.paths[0], arcState.extras, fadeIn * fadeOut)
        }

        const drawLeaves = (now, dt, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params) => {
          syncLeaves(params, intensity, now)
          const wind = params.wind
          const sizeParam = params.size
          const fallScale = 0.65 + 0.35 * params.fall
          const dtSec = reduced ? 0 : Math.min(0.08, dt / 1000) * Math.max(0.25, speed)
          if (!reduced) leafSimTime += dtSec
          for (const leaf of leaves) {
            if (!reduced) {
              if (leaf.waitingUntil) {
                if (now < leaf.waitingUntil) continue
                leaf.waitingUntil = 0
                leaf.x = randRange(0, Math.max(1, width))
                leaf.y = randRange(-7, -2)
                leaf.vy = randRange(0, 2)
                leaf.maxFall = randRange(10, 17)
                leaf.size = randRange(0.75, 1.3)
                leaf.mix = randRange(0, 1)
                leaf.phase = rand() * Math.PI * 2
                leaf.spinPhase = rand() * Math.PI * 2
                leaf.spinSpeed = randRange(-2.4, 2.4)
                leaf.swayAmp = randRange(0.6, 1.3)
                leaf.swayFreq = randRange(1.2, 2.7)
                leaf.tilt = randRange(-0.55, 0.55)
              }
              leaf.vy = Math.min(leaf.maxFall * fallScale, leaf.vy + 26 * dtSec * fallScale)
              leaf.y += leaf.vy * dtSec
              leaf.x += (wind * 6 + Math.sin(leafSimTime * leaf.swayFreq + leaf.phase) * leaf.swayAmp * 9) * dtSec
              leaf.spinPhase += leaf.spinSpeed * dtSec
              if (leaf.x < -3) leaf.x = width + 2
              else if (leaf.x > width + 3) leaf.x = -2
              if (leaf.y >= height - 9.6) {
                const surface = leafPileSurface
                let collisionY = height - 2.4
                if (surface && surface.length) {
                  const px = Math.round(clampNumber(leaf.x / Math.max(0.0001, width) * leafPileWidth, 0, Math.max(0, leafPileWidth)))
                  collisionY = surface[Math.min(surface.length - 1, Math.max(0, px))] - 0.7
                }
                if (leaf.y >= collisionY) {
                  leaf.waitingUntil = now + randRange(180, 900)
                  continue
                }
              }
            }
            const flip = Math.cos(leaf.spinPhase)
            const scaleX = (flip >= 0 ? 1 : -1) * (0.28 + 0.72 * Math.abs(flip))
            const edge = clampNumber(Math.min((leaf.x + 8) / 10, (width + 8 - leaf.x) / 10), 0, 1)
            if (edge <= 0.01) continue
            const angle = leaf.tilt + Math.sin(leafSimTime * leaf.swayFreq * 1.4 + leaf.phase) * 0.5
            drawLeafShape(ctx, leaf, leaf.x, leaf.y, angle, scaleX, 0.9 * edge * (0.78 + 0.22 * intensity), fxRgb, baseHex, fxHex, sizeParam)
          }
          const atlas = ensureLeafPileAtlas(fxRgb, baseRgb, fxHex, baseHex, sizeParam, intensity, now, !reduced)
          if (atlas) ctx.drawImage(atlas, 0, -offsetY, width, totalHeight)
        }

        const makeFireworkShell = (nowMs, speed, params) => {
          const marginX = Math.min(width * 0.5, Math.max(4, width * 0.06))
          const laneMax = Math.max(marginX, width - marginX)
          const pickX = () => clampNumber(width * (0.06 + rand() * 0.88), marginX, laneMax)
          let peakX = pickX()
          if (lastFireworkX >= 0 && Math.abs(peakX - lastFireworkX) < width * 0.1) {
            peakX = pickX()
          }
          lastFireworkX = peakX
          // Burst point is uniformly random across the track (both axes), no longer pinned near the top edge.
          const marginY = Math.min(height * 0.5, Math.max(2.5, height * 0.1))
          const peakY = randRange(marginY, Math.max(marginY, height - marginY))
          const startY = height - 1
          const distance = Math.max(1.5, startY - peakY)
          const leanMax = Math.min(5, width * 0.03, Math.max(0.6, distance * 0.2))
          const startX = clampNumber(peakX + randRange(-leanMax, leanMax), marginX, laneMax)
          return {
            state: 'launch', bornAt: nowMs, launchMs: ((150 + distance * 27) * randRange(0.86, 1.16)) / Math.max(0.45, speed),
            holdMs: randRange(45, 85), startX, startY, peakX, peakY,
            trailPhase: rand() * Math.PI * 2,
            parts: [], burstAt: 0, lifeMs: 0,
          }
        }
        const makeBurstParts = (shell, intensity, params, speed) => {
          const spread = params.spread
          const sparks = Math.max(4, Math.min(36, Math.round(params.sparks * (0.62 + 0.38 * intensity))))
          const parts = []
          for (let i = 0; i < sparks; i += 1) {
            const angle = (i / sparks) * Math.PI * 2 + randRange(-0.22, 0.22)
            const v = randRange(24, 76) * spread
            parts.push({
              vx: Math.cos(angle) * v * (0.75 + 0.25 * speed),
              vy: Math.sin(angle) * v * 0.29 * spread,
              size: randRange(0.9, 1.65), mix: rand() < 0.3 ? 0 : 1, ember: false,
              delay: rand() < 0.1 ? randRange(0.02, 0.06) : 0, life: randRange(0.78, 1.14),
            })
          }
          if (intensity >= 0.55) {
            const embers = Math.max(1, Math.round(2 + intensity))
            for (let i = 0; i < embers; i += 1) {
              parts.push({
                vx: randRange(-6, 6), vy: randRange(-2, 3), size: randRange(0.55, 0.95),
                mix: 1, ember: true, delay: randRange(0.08, 0.16), life: randRange(1.35, 1.85),
              })
            }
          }
          return parts
        }
        const fireworkPoint = (shell, ageMs) => {
          const p = clampNumber(ageMs / shell.launchMs, 0, 1)
          const eased = 1 - Math.pow(1 - p, 2.3)
          return {
            x: shell.startX + (shell.peakX - shell.startX) * eased,
            y: shell.startY + (shell.peakY - shell.startY) * eased,
            p,
          }
        }
        const drawFireworkRocket = (shell, ageMs, fxRgb, intensity) => {
          const head = fireworkPoint(shell, Math.min(ageMs, shell.launchMs))
          const tail = fireworkPoint(shell, Math.max(0, ageMs - 230))
          const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y)
          grad.addColorStop(0, rgba(fxRgb, 0))
          grad.addColorStop(0.55, rgba(fxRgb, 0.35 + 0.12 * intensity))
          grad.addColorStop(1, white(0.9))
          ctx.strokeStyle = grad
          ctx.lineWidth = 1.5 + 0.3 * intensity
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(tail.x, tail.y)
          ctx.lineTo(head.x, head.y)
          ctx.stroke()
          for (let j = 0; j < 2; j += 1) {
            const k = 0.32 + j * 0.25 + Math.sin(shell.trailPhase + ageMs * 0.01 + j) * 0.08
            const sx = tail.x + (head.x - tail.x) * k + Math.sin(shell.trailPhase + ageMs * 0.021 + j * 2.1) * 1.6
            const sy = tail.y + (head.y - tail.y) * k
            ctx.fillStyle = rgba(fxRgb, 0.55 + 0.15 * j)
            ctx.beginPath()
            ctx.arc(sx, sy, 0.55 + 0.25 * j, 0, Math.PI * 2)
            ctx.fill()
          }
          const flick = ageMs > shell.launchMs ? 0.85 + 0.15 * Math.sin(ageMs * 0.06) : 1
          const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 5.5 + intensity)
          glow.addColorStop(0, white(0.95 * flick))
          glow.addColorStop(0.38, rgba(fxRgb, 0.58 * flick))
          glow.addColorStop(1, rgba(fxRgb, 0))
          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.arc(head.x, head.y, 5.5 + intensity, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = white(1)
          ctx.beginPath()
          ctx.arc(head.x, head.y, 1.25 + 0.2 * intensity, 0, Math.PI * 2)
          ctx.fill()
        }
        const drawFireworkBurst = (burst, ageSec, fxRgb, baseRgb, intensity) => {
          const ageMs = ageSec * 1000
          const originX = burst.peakX
          const originY = burst.peakY
          if (ageMs < 90) {
            const p = 1 - ageMs / 90
            const flash = ctx.createRadialGradient(originX, originY, 0, originX, originY, 8)
            flash.addColorStop(0, white(0.82 * p))
            flash.addColorStop(0.4, rgba(fxRgb, 0.38 * p))
            flash.addColorStop(1, rgba(fxRgb, 0))
            ctx.fillStyle = flash
            ctx.beginPath()
            ctx.arc(originX, originY, 8, 0, Math.PI * 2)
            ctx.fill()
          }
          if (ageMs < 280) {
            const rp = ageMs / 280
            ctx.strokeStyle = rgba(fxRgb, (1 - rp) * 0.34)
            ctx.lineWidth = 1.1
            ctx.beginPath()
            ctx.ellipse(originX, originY, 3 + rp * 20, 2 + rp * 10, 0, 0, Math.PI * 2)
            ctx.stroke()
          }
          const drag = 2.1
          for (const p of burst.parts) {
            if (ageSec < p.delay) continue
            const u = ageSec / p.life
            if (u >= 1) continue
            const travel = (1 - Math.exp(-drag * ageSec)) / drag
            const x = originX + p.vx * travel
            const y = originY + p.vy * travel + 6.5 * ageSec * ageSec
            const decay = Math.exp(-drag * ageSec)
            const vxNow = p.vx * decay
            const vyNow = p.vy * decay + 13 * ageSec
            let rgb = p.mix ? fxRgb : baseRgb
            if (u > 0.78) {
              const mixK = (u - 0.78) / 0.22
              rgb = [Math.round(rgb[0] + (255 - rgb[0]) * mixK), Math.round(rgb[1] + (238 - rgb[1]) * mixK), Math.round(rgb[2] + (205 - rgb[2]) * mixK)]
            }
            const sparkle = 0.75 + 0.25 * Math.sin(ageSec * 38 + p.vx)
            const alpha = Math.pow(1 - u, 0.72) * sparkle * (0.8 + 0.2 * intensity)
            const tailScale = p.ember ? 0.04 : 0.06
            ctx.strokeStyle = rgba(rgb, alpha * 0.8)
            ctx.lineWidth = Math.max(0.6, p.size * 0.75)
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(x - vxNow * tailScale, y - vyNow * tailScale)
            ctx.lineTo(x, y)
            ctx.stroke()
            ctx.fillStyle = white(Math.min(1, alpha + 0.18))
            ctx.beginPath()
            ctx.arc(x, y, Math.max(0.55, p.size * 0.85), 0, Math.PI * 2)
            ctx.fill()
          }
        }
        const drawFireworks = (now, a, fxRgb, baseRgb, intensity, speed, params) => {
          const count = Math.max(1, Math.min(5, Math.round(params.count ?? 3)))
          const staticKey = `${count}|${params.sparks}|${params.spread.toFixed(2)}|${width.toFixed(0)}|${intensity.toFixed(2)}`
          if (reduced) {
            if (!fireworksStatic || fireworksStatic.key !== staticKey) {
              const rocketShell = {
                startX: width * 0.14, startY: height - 1, peakX: width * 0.15, peakY: Math.max(2.5, height * 0.34), launchMs: 620, holdMs: 60,
                trailPhase: 0.9, parts: [],
              }
              const bursts = Array.from({ length: count }, (_, i) => {
                const shell = {
                  peakX: clampNumber(width * (0.34 + ((i + 0.5) / count) * 0.56), 3, Math.max(3, width - 3)),
                  peakY: randRange(Math.max(2.5, height * 0.18), Math.max(3, height * 0.82)), parts: [],
                }
                shell.parts = makeBurstParts(shell, intensity, params, 1)
                return { shell, life: Math.max(...shell.parts.map((p) => p.life)) }
              })
              fireworksStatic = { key: staticKey, count, rocketShell, bursts }
            }
            drawFireworkRocket(fireworksStatic.rocketShell, fireworksStatic.rocketShell.launchMs * 0.82, fxRgb, intensity)
            for (const item of fireworksStatic.bursts) {
              drawFireworkBurst(item.shell, item.life * 0.55, fxRgb, baseRgb, intensity)
            }
            return
          }
          if (now >= fireworkNextAt) {
            const maxActive = Math.min(10, count * 2)
            if (fireworks.length < maxActive) {
              const spawnCount = Math.min(count, maxActive - fireworks.length)
              for (let i = 0; i < spawnCount; i += 1) {
                fireworks.push(makeFireworkShell(now, speed, params))
              }
              fireworkNextAt = now + (1000 * params.interval * randRange(0.82, 1.14)) / Math.max(0.5, speed)
            } else {
              fireworkNextAt = now + 220 / Math.max(0.5, speed)
            }
          }
          const alive = []
          for (const shell of fireworks) {
            if (shell.state === 'launch') {
              const ageMs = now - shell.bornAt
              if (ageMs >= shell.launchMs + shell.holdMs) {
                shell.state = 'burst'
                shell.burstAt = now
                shell.parts = makeBurstParts(shell, intensity, params, speed)
                shell.lifeMs = Math.max(...shell.parts.map((p) => p.life)) * 1000 + 140
              }
              if (shell.state === 'launch') {
                drawFireworkRocket(shell, ageMs, fxRgb, intensity)
                alive.push(shell)
                continue
              }
            }
            const ageSec = (now - shell.burstAt) / 1000
            if (ageSec * 1000 < shell.lifeMs) {
              drawFireworkBurst(shell, ageSec, fxRgb, baseRgb, intensity)
              alive.push(shell)
            }
          }
          fireworks = alive
        }

        const makeGlitchBlocks = (params, intensity, fxRgb, baseRgb) => {
          const block = Math.max(4, Math.min(16, Math.round(params.block)))
          const shift = params.shift
          const rows = Math.max(2, Math.floor(height / block))
          const count = Math.max(3, Math.round((4 + intensity * 5) * randRange(0.75, 1.25)))
          const colors = [fxRgb, baseRgb, [255, 255, 255]]
          const blocks = []
          for (let i = 0; i < count; i += 1) {
            const bw = block * Math.round(randRange(1, 3.4))
            const bh = Math.max(2, block * randRange(0.38, 0.95))
            const row = Math.floor(rand() * rows)
            blocks.push({
              x: randRange(-shift, Math.max(1, width - bw + shift)),
              y: Math.min(height - bh, Math.max(0, row * (height / rows) + randRange(-1, 1))),
              w: bw, h: bh, dx: randRange(-shift, shift),
              color: colors[Math.floor(rand() * colors.length)],
              alpha: randRange(0.32, 0.82) * (0.7 + 0.3 * intensity),
            })
          }
          return blocks
        }
        const drawGlitch = (now, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params) => {
          const key = `${params.block}|${params.shift}|${params.rate}|${fxHex}|${baseHex}|${width}|${intensity.toFixed(2)}`
          if (reduced) {
            if (glitchKey !== key || glitchBlocks.length === 0) {
              glitchKey = key
              glitchBlocks = makeGlitchBlocks(params, intensity, fxRgb, baseRgb)
            }
          } else {
            const interval = Math.max(55, 160 / (Math.max(0.3, speed) * Math.max(0.5, params.rate)))
            if (now >= glitchNextAt || glitchBlocks.length === 0 || glitchKey !== key) {
              glitchKey = key
              glitchBlocks = makeGlitchBlocks(params, intensity, fxRgb, baseRgb)
              glitchNextAt = now + interval * randRange(0.65, 1.25)
            }
          }
          for (const block of glitchBlocks) {
            ctx.fillStyle = rgba(block.color, block.alpha)
            ctx.fillRect(block.x + (reduced ? block.dx * 0.4 : block.dx), block.y, block.w, block.h)
          }
        }

        const makeMeteor = (nowMs, reducedMeteor, a, intensity, speed, params, entry = null) => {
          const tail = params.tail
          const slant = params.slant
          const vx = randRange(70, 125) * Math.max(0.5, speed)
          // Steeper than the original 0.25 factor: the track is only 24px tall, so a larger
          // visual slant is needed for the diagonal to read clearly at this size.
          const vy = vx * slant * 0.5
          if (reducedMeteor) {
            return { bornAt: 0, startX: width * 0.28, startY: height * 0.55, vx: Math.max(1, vx), vy, tail, mix: 0.4, static: true }
          }
          // Slightly longer than the previous 0.58-0.88s; vertical fade bounds below keep
          // them from sinking too far under the track even though leaving the frame is allowed.
          const life = randRange(0.72, 1.02)
          const marginX = Math.min(width * 0.08, 16)
          const usableW = Math.max(1, width - marginX * 2)
          const fx = entry && Number.isFinite(entry.x)
            ? clampNumber(entry.x + (rand() - 0.5) * 0.06, 0, 1)
            : rand()
          const fy = entry && Number.isFinite(entry.y)
            ? clampNumber(entry.y + (rand() - 0.5) * 0.18, 0, 1)
            : rand()
          const startX = marginX + fx * usableW
          const startY = 2 + fy * Math.max(0, height - 4)
          return { bornAt: nowMs, startX, startY, vx, vy, tail, mix: rand(), life, static: false }
        }
        const drawMeteor = (m, x, y, fxRgb, baseRgb, intensity, opacity = 1) => {
          const fade = clampNumber(opacity, 0, 1)
          if (fade <= 0.01) return
          const len = Math.hypot(m.vx, m.vy) || 1
          const dx = m.vx / len
          const dy = m.vy / len
          const tail = Math.min(width + 20, m.tail * (0.85 + 0.15 * intensity))
          const hx = x
          const hy = y
          const tx = hx - dx * tail
          const ty = hy - dy * tail
          const tailRgb = m.mix > 0.5 ? fxRgb : baseRgb
          const grad = ctx.createLinearGradient(tx, ty, hx, hy)
          grad.addColorStop(0, rgba(tailRgb, 0))
          grad.addColorStop(0.55, rgba(tailRgb, (0.35 + 0.18 * intensity) * fade))
          grad.addColorStop(1, white(0.9 * fade))
          ctx.strokeStyle = grad
          ctx.lineWidth = 1.25 + 0.35 * intensity
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(tx, ty)
          ctx.lineTo(hx, hy)
          ctx.stroke()
          const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 4.5)
          glow.addColorStop(0, white(0.95 * fade))
          glow.addColorStop(0.4, rgba(fxRgb, 0.55 * fade))
          glow.addColorStop(1, rgba(fxRgb, 0))
          ctx.fillStyle = glow
          ctx.beginPath()
          ctx.arc(hx, hy, 4.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = white(fade)
          ctx.beginPath()
          ctx.arc(hx, hy, 1.35, 0, Math.PI * 2)
          ctx.fill()
        }
        const drawMeteors = (now, a, fxRgb, baseRgb, intensity, speed, params) => {
          const count = Math.max(1, Math.min(6, Math.round(params.count ?? 3)))
          if (reduced) {
            if (meteors.length !== count) {
              meteors = Array.from({ length: count }, () => {
                const m = makeMeteor(0, true, a, intensity, 1, params)
                m.startX = width * (0.12 + rand() * 0.76)
                m.startY = height * (0.22 + rand() * 0.56)
                m.mix = rand()
                return m
              })
            }
            for (const m of meteors) {
              drawMeteor({ ...m, vx: m.vx || 100, vy: m.vy || 10 }, m.startX, m.startY, fxRgb, baseRgb, intensity)
            }
            return
          }
          const maxMeteors = Math.min(18, count * 2)
          const intervalMs = 1000 * params.interval * randRange(0.8, 1.2) / Math.max(0.5, speed)
          if (now >= meteorNextAt) {
            if (meteors.length < maxMeteors) {
              const spawnCount = Math.min(count, maxMeteors - meteors.length)
              const layout = meteorEntryLayout(spawnCount, meteorWave, params.slant < 0)
              meteorWave += 1
              for (let i = 0; i < spawnCount; i += 1) {
                meteors.push(makeMeteor(now, false, a, intensity, speed, params, layout[i]))
              }
              meteorNextAt = now + intervalMs
            } else {
              meteorNextAt = now + 180 / Math.max(0.5, speed)
            }
          }
          const alive = []
          for (const m of meteors) {
            const age = (now - m.bornAt) / 1000
            const life = Number.isFinite(m.life) ? m.life : 1.2
            if (age >= life) continue
            const x = m.startX + m.vx * age
            const y = m.startY + m.vy * age
            // Allow the head to leave the 24px track, but fade it out within ~12px below
            // (and ~12px above) so it never lingers low in the overflow canvas.
            const opacity = meteorOpacity(age, life, y, height)
            if (x < width + m.tail + 12 && y > -offsetY + 2 && y < height + offsetY - 2 && opacity > 0.01) {
              drawMeteor(m, x, y, fxRgb, baseRgb, intensity, opacity)
              alive.push(m)
            }
          }
          meteors = alive
        }

        const drawBubbles = (now, a, fxRgb, fxHex, baseHex, intensity, speed, params) => {
          syncBubbles(intensity)
          const t = reduced ? 0 : now * 0.001 * speed
          const sizeParam = params.size
          const wobbleParam = params.wobble
          for (const b of bubbles) {
            const progress = reduced ? b.phase : ((b.phase + t * b.rate) % 1)
            const wobble = Math.sin(t * 1.9 * b.wobble + b.wobblePhase) * 0.045 * b.wobble * wobbleParam
            const x = width * clampNumber(b.xBase + wobble, 0.03, 0.97)
            const radius = (2.0 + b.size * 2.0) * sizeParam * clampNumber(width / 190, 0.65, 1.2)
            if (progress > 0.89) {
              const pop = (progress - 0.89) / 0.11
              const pr = radius * (1 + pop * 1.6)
              ctx.strokeStyle = rgba(fxRgb, (1 - pop) * 0.7)
              ctx.lineWidth = 0.9
              ctx.beginPath()
              ctx.arc(x, height - radius - pop * 3, pr, 0, Math.PI * 2)
              ctx.stroke()
              continue
            }
            const y = height + radius - progress * (height + radius * 2)
            const fill = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, 0, x, y, radius)
            fill.addColorStop(0, white(0.24 * (0.6 + 0.4 * intensity)))
            fill.addColorStop(0.45, rgba(fxRgb, 0.08))
            fill.addColorStop(1, rgba(fxRgb, 0.25))
            ctx.fillStyle = fill
            ctx.beginPath()
            ctx.arc(x, y, radius, 0, Math.PI * 2)
            ctx.fill()
            ctx.strokeStyle = rgba(fxRgb, 0.68 * (0.75 + 0.25 * intensity))
            ctx.lineWidth = 0.95
            ctx.beginPath()
            ctx.arc(x, y, radius, 0, Math.PI * 2)
            ctx.stroke()
            ctx.strokeStyle = white(0.7)
            ctx.lineWidth = 0.75
            ctx.beginPath()
            ctx.arc(x, y, radius * 0.68, Math.PI * 1.05, Math.PI * 1.55)
            ctx.stroke()
          }
        }

        const drawStrings = (now, a, fxRgb, intensity, speed, params) => {
          const t = reduced ? 0 : now * 0.001 * speed
          const lines = Math.max(1, Math.min(4, Math.round(params.lines)))
          const wave = params.wave
          const pluck = params.pluck
          ctx.lineCap = 'round'
          for (let i = 0; i < lines; i += 1) {
            const y0 = height * (i + 1) / (lines + 1)
            const phase = reduced ? (0.32 + i * 0.19) % 1 : ((t / (pluck * 1.9) + i * 0.37) % 1)
            const envelope = Math.sin(Math.PI * phase) * (0.55 + 0.45 * (1 - phase))
            const bumpX = width * phase
            const bumpWidth = Math.max(9, Math.min(22, width * 0.12))
            const amp = height * 0.22 * wave * envelope * (0.7 + 0.3 * intensity)
            const ambient = 0.45 * wave
            const yAt = (x) => {
              const ambientWave = Math.sin((x / Math.max(1, width)) * Math.PI * 4 + t * 2.1 + i) * ambient * Math.sin(Math.PI * clampNumber(x / Math.max(1, width), 0, 1))
              const d = Math.abs(x - bumpX)
              const bump = d < bumpWidth ? amp * (1 - d / bumpWidth) : 0
              return y0 + ambientWave - bump
            }
            ctx.strokeStyle = rgba(fxRgb, 0.54 + 0.14 * intensity)
            ctx.lineWidth = 1.15
            ctx.beginPath()
            for (let x = 0; x <= width; x += 2) {
              const y = yAt(x)
              if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
            }
            ctx.stroke()
            if (envelope > 0.05) {
              const peakX = bumpX
              const peakY = yAt(peakX)
              ctx.fillStyle = white(0.5 + 0.3 * envelope)
              ctx.beginPath()
              ctx.arc(peakX, peakY, 1.3 + 0.5 * envelope * intensity, 0, Math.PI * 2)
              ctx.fill()
            }
          }
          ctx.lineCap = 'butt'
        }

        function drawFrame(now, dt) {
          const a = live()
          const fxHex = normalizeHex6(a.flowColor) || normalizeHex6(a.color) || '#b69cff'
          const baseHex = normalizeHex6(a.color) || '#8b7cff'
          const fxRgb = parseHexRgb(fxHex) || [182, 156, 255]
          const baseRgb = parseHexRgb(baseHex) || [139, 124, 255]
          const intensity = clampNumber(a.intensity ?? 1, 0.2, 2)
          const speed = clampNumber(a.particleSpeed ?? 1, 0.2, 3)
          const params = currentParams()
          ctx.clearRect(0, 0, width, totalHeight)
          ctx.save()
          ctx.translate(0, offsetY)
          ctx.globalCompositeOperation = (effectId === 'leaves' || effectId === 'glitch') ? 'source-over' : 'lighter'
          if (effectId === 'dots') drawDots(now, dt, a, fxRgb, fxHex, intensity, speed, params)
          else if (effectId === 'band') drawBand(now, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params)
          else if (effectId === 'bars') drawBars(now, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params)
          else if (effectId === 'ripple') drawRipple(now, a, fxRgb, intensity, speed, params)
          else if (effectId === 'arc') drawArc(now, a, fxRgb, intensity, speed, params)
          else if (effectId === 'leaves') drawLeaves(now, dt, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params)
          else if (effectId === 'fireworks') drawFireworks(now, a, fxRgb, baseRgb, intensity, speed, params)
          else if (effectId === 'glitch') drawGlitch(now, a, fxRgb, baseRgb, fxHex, baseHex, intensity, speed, params)
          else if (effectId === 'meteor') drawMeteors(now, a, fxRgb, baseRgb, intensity, speed, params)
          else if (effectId === 'bubble') drawBubbles(now, a, fxRgb, fxHex, baseHex, intensity, speed, params)
          else if (effectId === 'strings') drawStrings(now, a, fxRgb, intensity, speed, params)
          ctx.globalCompositeOperation = 'source-over'
          ctx.restore()
        }

        const loop = (now) => {
          raf = requestAnimationFrame(loop)
          if (reduced || !canDraw()) return
          const elapsed = lastDraw ? now - lastDraw : 1000
          if (lastDraw && elapsed < 28) return
          const dt = lastDraw ? Math.min(60, elapsed) : 16
          lastDraw = now
          drawFrame(now, dt)
        }
        const startLoop = () => {
          if (raf || reduced || typeof requestAnimationFrame !== 'function') return
          lastDraw = 0
          raf = requestAnimationFrame(loop)
        }
        const stopLoop = () => {
          if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf)
          raf = 0
        }
        const onVisibility = () => {
          pageVisible = !(typeof document !== 'undefined' && document.hidden)
          if (pageVisible) lastDraw = 0
          syncPausedClass()
        }
        const onMotionChange = (event) => {
          reduced = event.matches === true
          syncPausedClass()
          if (reduced) {
            stopLoop()
            drawFrame(0, 16)
          } else {
            lastDraw = 0
            drawFrame(performance.now(), 16)
            startLoop()
          }
        }

        resize()
        try {
          if (typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(resize)
            observer.observe(canvas)
          }
        } catch { observer = null }
        try {
          if (typeof IntersectionObserver === 'function') {
            intersectObserver = new IntersectionObserver((entries) => {
              intersecting = entries.some((entry) => entry.isIntersecting)
              if (intersecting) lastDraw = 0
              syncPausedClass()
            }, { threshold: 0.01 })
            intersectObserver.observe(canvas)
          }
        } catch { intersectObserver = null }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', onVisibility)
        }
        if (motionQuery && typeof motionQuery.addEventListener === 'function') {
          motionQuery.addEventListener('change', onMotionChange)
        }
        syncPausedClass()
        if (reduced) drawFrame(0, 16)
        else {
          drawFrame(performance.now(), 16)
          startLoop()
        }
        return () => {
          stopLoop()
          if (observer) observer.disconnect()
          if (intersectObserver) intersectObserver.disconnect()
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', onVisibility)
          }
          if (motionQuery && typeof motionQuery.removeEventListener === 'function') {
            motionQuery.removeEventListener('change', onMotionChange)
          }
          try {
            const wrap = canvas.closest && canvas.closest('.vm-track-wrap')
            if (wrap) wrap.classList.remove('vm-paused')
          } catch { /* ignore */ }
        }
      }, [enabled, effectId])

      if (!enabled) return null
      return h('canvas', {
        ref: canvasRef, className: `vm-particle-canvas vm-fx-${effectId}`,
        'data-vm-effect': effectId, 'aria-hidden': 'true',
      })
    }

    // ----------------------------------------------------------- visuals
    function stageTextColor(color) {
      const hex = normalizeHex6(color) || color
      return isDarkTheme() ? `color-mix(in srgb, ${hex} 65%, white)` : hex
    }

    function GearStage({ active }) {
      if (!active) return null
      const hasEffect = effectOf(active) !== 'none'
      const intensity = clampNumber(active.intensity ?? 1, 0.2, 2)
      const autoGradient = fillOf(active) === 'gradient' ? normalizeStepGradient(active.gradient) : null
      const labelColor = autoGradient ? (normalizeHex6(active.flowColor) || active.color) : active.color
      return h('span', { className: `vm-stage${hasEffect ? ' vm-stage-flow' : ''}` },
        h('span', {
          key: `${active.label}-${labelColor}`,
          className: 'vm-stage-label',
          style: {
            color: stageTextColor(labelColor),
            textShadow: hasEffect ? `0 0 ${Math.round(8 + intensity * 2)}px ${active.flowColor || active.color}` : undefined,
          },
        }, active.label),
      )
    }

    function GearTrack({ gears, index, onChange, onPreview, disabled, ariaLabel }) {
      const steps = gears?.steps || []
      const count = steps.length
      const [dragRatio, setDragRatio] = useState(null)
      const wrapRef = useRef(null)
      const rangeRef = useRef(null)
      const dragRef = useRef(null)
      const lastNearestRef = useRef(index)
      if (count === 0) return null
      const safeIndex = Math.max(0, Math.min(count - 1, index))
      const active = steps[safeIndex] || steps[0]
      const baseRatio = count <= 1 ? 0.5 : clampNumber(safeIndex / (count - 1), 0, 1)
      const ratio = dragRatio === null ? baseRatio : dragRatio
      const dragging = dragRatio !== null
      const inset = 12
      const run = `calc(${inset}px + (100% - ${inset * 2}px) * ${ratio})`
      const nearestFor = (value) => (count <= 1 ? 0 : Math.round(clampNumber(value, 0, 1) * (count - 1)))
      const ratioForClientX = (clientX) => {
        const rect = wrapRef.current?.getBoundingClientRect?.()
        if (!rect) return baseRatio
        const travel = Math.max(1, rect.width - inset * 2)
        return clampNumber((clientX - rect.left - inset) / travel, 0, 1)
      }
      const startDrag = (event) => {
        if (disabled || count < 2 || event.button > 0) return
        event.preventDefault()
        try { wrapRef.current?.focus?.({ preventScroll: true }) } catch { /* focus */ }
        try { rangeRef.current?.focus?.({ preventScroll: true }) } catch { /* focus */ }
        try { wrapRef.current?.setPointerCapture?.(event.pointerId) } catch { /* capture */ }
        const nextRatio = ratioForClientX(event.clientX)
        const nearest = nearestFor(nextRatio)
        dragRef.current = nextRatio
        lastNearestRef.current = nearest
        setDragRatio(nextRatio)
        onPreview?.(nearest)
      }
      const moveDrag = (event) => {
        if (dragRef.current === null) return
        const nextRatio = ratioForClientX(event.clientX)
        dragRef.current = nextRatio
        setDragRatio(nextRatio)
        const nearest = nearestFor(nextRatio)
        if (nearest !== lastNearestRef.current) {
          lastNearestRef.current = nearest
          onPreview?.(nearest)
        }
      }
      const endDrag = (event) => {
        if (dragRef.current === null) return
        const finalRatio = dragRef.current
        dragRef.current = null
        try {
          if (event?.pointerId !== undefined) wrapRef.current?.releasePointerCapture?.(event.pointerId)
        } catch { /* capture already released */ }
        setDragRatio(null)
        onChange?.(nearestFor(finalRatio))
      }
      const effectId = effectOf(active)
      const hasEffect = effectId !== 'none'
      const speed = clampNumber(active.particleSpeed ?? 1, 0.2, 3)
      const intensity = clampNumber(active.intensity ?? 1, 0.2, 2)
      const customGradient = fillOf(active) === 'gradient' ? normalizeStepGradient(active.gradient) : null
      const gradientFlow = customGradient ? customGradient.flow : ''
      const gradientImage = customGradient ? buildFlowGradientImage(customGradient, active.color, active.flowColor || active.color) : ''
      return h('div', {
        className: 'vm-gears',
        style: {
          '--vm-active': active.color,
          '--vm-flow': active.flowColor || active.color,
          '--vm-flow-duration': `${(6 / speed).toFixed(2)}s`,
          '--vm-scan-duration': `${(3.8 / speed).toFixed(2)}s`,
          '--vm-effect-intensity': intensity,
          ...(customGradient ? {
            '--vm-grad-image': gradientImage,
            '--vm-grad-sheen-duration': `${(5 / speed).toFixed(2)}s`,
          } : {}),
        },
      },
        h('div', {
          ref: wrapRef,
          className: `vm-track-wrap${hasEffect ? ' vm-has-flow' : ''}${customGradient ? ` vm-grad-${gradientFlow}` : ''}${dragging ? ' vm-dragging' : ''}${disabled ? ' vm-disabled' : ''}`,
          'data-vm-effect': effectId,
          'data-vm-fill': fillOf(active),
          'data-vm-gradient-flow': customGradient ? gradientFlow : 'none',
          onPointerDown: startDrag, onPointerMove: moveDrag, onPointerUp: endDrag,
          onPointerCancel: endDrag, onLostPointerCapture: endDrag,
        },
          h('div', { className: 'vm-track' }),
          h('div', { className: 'vm-track-fill', style: { width: run } },
            customGradient && gradientFlow === 'slide' ? h('span', { className: 'vm-flow-layer', 'aria-hidden': 'true' }) : null),
          h('div', { className: 'vm-rail-canvas', style: { width: run } }, h(MusicCanvas, { active })),
          hasEffect ? h('div', { className: 'vm-scan-wrap', style: { width: run } }, h('span', { className: 'vm-scan' })) : null,
          h('div', { className: 'vm-knob', style: { left: run } }),
          h('div', { className: 'vm-dots' }, steps.map((step, i) => {
            const dotRatio = count <= 1 ? 0.5 : i / (count - 1)
            return h('span', {
              key: i, className: `vm-dot${ratio >= dotRatio - 0.0001 ? ' vm-dot-filled' : ''}`,
              style: { left: `calc(${inset}px + (100% - ${inset * 2}px) * ${dotRatio})` },
            })
          })),
          h('input', {
            ref: rangeRef, type: 'range', className: 'vm-range', min: 0, max: Math.max(0, count - 1), step: 1,
            value: safeIndex, disabled: disabled || count < 2, 'aria-label': ariaLabel || 'Vivace 推理档位',
            'aria-valuetext': active.label,
            onChange: (event) => onChange?.(Number(event.target.value)),
          }),
        ),
      )
    }

    function defaultStepIndex(gears, effectiveEffort, defaultEffort) {
      const steps = gears?.steps || []
      if (steps.length === 0) return 0
      const candidates = [defaultEffort, effectiveEffort].filter(Boolean)
      for (const effort of candidates) {
        const index = steps.findIndex((step) => step.mapsTo === effort)
        if (index >= 0) return index
      }
      const mapped = steps.findIndex((step) => step.mapsTo !== null)
      return mapped >= 0 ? mapped : 0
    }

    function SessionEffectEditor({ app, modelKey, override, gears, selectedIndex }) {
      const [saveState, setSaveState] = useState('idle')
      const saveSeq = useRef(0)
      const steps = gears?.steps || []
      if (steps.length === 0 || !modelKey) return h('div', { className: 'vm-note' }, '当前模型没有可调整的档位。')
      const index = Math.max(0, Math.min(steps.length - 1, selectedIndex))
      const step = steps[index]
      const stepOverride = override?.effects?.[String(index)] || {}
      const hasOverride = Object.keys(stepOverride).length > 0
      const styleValue = Object.prototype.hasOwnProperty.call(stepOverride, 'effect') ? stepOverride.effect : 'inherit'
      const fillValue = Object.prototype.hasOwnProperty.call(stepOverride, 'fill') ? stepOverride.fill : 'inherit'
      const effectiveFill = fillOf(step)
      const effectiveEffect = effectOf(step)
      const hasEffect = effectiveEffect !== 'none'
      const mainColor = normalizeHex6(step.color) || '#8b7cff'
      const effectColor = normalizeHex6(step.flowColor) || mainColor
      const speed = clampNumber(step.particleSpeed ?? 1, 0.2, 3)
      const strength = clampNumber(step.intensity ?? 1, 0.2, 2)
      const paramDefs = EFFECT_PARAM_DEFS[effectiveEffect] || []
      const effectiveParams = normalizeEffectParams(effectiveEffect, step.params)

      const saveEffects = (nextEffects) => {
        const value = Object.keys(nextEffects).length > 0 ? nextEffects : null
        const seq = saveSeq.current + 1
        saveSeq.current = seq
        setSaveState('saving')
        void Promise.resolve(app.updateOverride(modelKey, { effects: value }, { defer: 180 })).then(
          () => { if (saveSeq.current === seq) setSaveState('saved') },
          () => { if (saveSeq.current === seq) setSaveState('error') },
        )
      }
      const patchStepOverride = (patch) => {
        const nextStep = { ...stepOverride }
        for (const [name, value] of Object.entries(patch || {})) {
          if (value === null || value === undefined) delete nextStep[name]
          else if (name === 'params') nextStep.params = { ...(nextStep.params || {}), ...value }
          else nextStep[name] = value
        }
        const nextEffects = { ...(override?.effects || {}) }
        if (Object.keys(nextStep).length > 0) nextEffects[String(index)] = nextStep
        else delete nextEffects[String(index)]
        saveEffects(nextEffects)
      }
      const clearOverride = () => {
        const nextEffects = { ...(override?.effects || {}) }
        delete nextEffects[String(index)]
        saveEffects(nextEffects)
      }

      return h('div', { className: 'vm-effect-editor' },
        h('div', { className: 'vm-effect-target' },
          h('span', { className: 'vm-pane-label' }, '当前档位'),
          h('strong', { className: 'vm-effect-gear-name', style: { color: stageTextColor(step.color) } }, step.label),
          h('span', { className: 'vm-effect-map' }, step.mapsTo ? `→ ${step.mapsTo}` : '未映射'),
        ),
        hasOverride ? h('div', { className: 'vm-effect-overridden' }, '本会话已改 · 总设置不受影响') : null,
        h('div', { className: 'vm-effect-palette-row' },
          h('span', { className: 'vm-effect-label' }, '配色'),
          COLOR_PALETTES.map((palette) => h('button', {
            key: palette.name, type: 'button', className: 'vm-effect-palette',
            title: `${palette.name}：主色 ${palette.color} / 特效色 ${palette.effect}`,
            'aria-label': `配色 ${palette.name}`,
            style: { background: `linear-gradient(90deg, ${palette.color}, ${palette.effect})` },
            onClick: () => patchStepOverride({ color: palette.color, flowColor: palette.effect }),
          })),
        ),
        h('div', { className: 'vm-effect-row' },
          h('span', { className: 'vm-effect-label' }, '主色'),
          h('input', {
            type: 'color', className: 'vm-color-pick', 'aria-label': '当前档位主色', title: '当前档位主色',
            value: mainColor,
            onChange: (event) => patchStepOverride({ color: event.target.value }),
          }),
          h('span', { className: 'vm-effect-label vm-effect-label-gap' }, '特效色'),
          h('input', {
            type: 'color', className: 'vm-color-pick', 'aria-label': '当前档位特效颜色', title: '当前档位特效颜色',
            disabled: !hasEffect,
            value: effectColor,
            onChange: (event) => patchStepOverride({ flowColor: event.target.value }),
          }),
        ),
        h('div', { className: 'vm-effect-row' },
          h('span', { className: 'vm-effect-label' }, '底色'),
          h(SelectBox, {
            className: 'vm-effect-select', ariaLabel: '当前档位底色', value: fillValue, up: true,
            options: [
              { value: 'inherit', label: fillValue === 'inherit' ? `沿用总设置 · ${effectiveFill === 'solid' ? '纯色' : '渐变'}` : '沿用总设置底色' },
              { value: 'gradient', label: '渐变底光' },
              { value: 'solid', label: '纯色' },
            ],
            onChange: (value) => patchStepOverride({ fill: value === 'inherit' ? null : value }),
          }),
        ),
        h('div', { className: 'vm-effect-row' },
          h('span', { className: 'vm-effect-label' }, '样式'),
          h(SelectBox, {
            className: 'vm-effect-select', ariaLabel: '当前档位特效样式', value: styleValue, up: true,
            options: [
              { value: 'inherit', label: styleValue === 'inherit' ? `沿用总设置 · ${EFFECT_LABELS[effectiveEffect] || effectiveEffect}` : '沿用总设置样式' },
              ...EFFECT_OPTIONS,
            ],
            onChange: (value) => {
              if (value === 'inherit') patchStepOverride({ effect: null, params: null })
              else if (value !== effectiveEffect) patchStepOverride({ effect: value, params: null })
              else patchStepOverride({ effect: value })
            },
          }),
        ),
        h('div', { className: 'vm-effect-row' },
          h('span', { className: 'vm-effect-label' }, '速度'),
          h('input', {
            type: 'range', className: 'vm-effect-range', min: 0.2, max: 3, step: 0.1,
            'aria-label': '当前档位特效速度', value: speed, disabled: !hasEffect,
            onChange: (event) => patchStepOverride({ particleSpeed: Number(event.target.value) }),
          }),
          h('span', { className: 'vm-effect-value' }, `${speed.toFixed(1)}×`),
        ),
        h('div', { className: 'vm-effect-row' },
          h('span', { className: 'vm-effect-label' }, '强度'),
          h('input', {
            type: 'range', className: 'vm-effect-range', min: 0.2, max: 2, step: 0.1,
            'aria-label': '当前档位特效强度', value: strength, disabled: !hasEffect,
            onChange: (event) => patchStepOverride({ intensity: Number(event.target.value) }),
          }),
          h('span', { className: 'vm-effect-value' }, strength.toFixed(1)),
        ),
        paramDefs.length > 0 ? h('div', { className: 'vm-effect-extra' },
          paramDefs.map((def) => {
            const value = Number.isFinite(effectiveParams[def.key]) ? effectiveParams[def.key] : def.default
            return h('div', { key: def.key, className: 'vm-effect-row vm-effect-param-row' },
              h('span', { className: 'vm-effect-label' }, def.label),
              h('input', {
                type: 'range', className: 'vm-effect-range', min: def.min, max: def.max, step: def.step, value,
                'aria-label': `当前档位${def.label}`, disabled: !hasEffect,
                onChange: (event) => patchStepOverride({ params: { [def.key]: Number(event.target.value) } }),
              }),
              h('span', { className: 'vm-effect-value' }, formatEffectParamValue(def, value)),
            )
          }),
        ) : null,
        h('div', { className: 'vm-effect-actions' },
          h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm', disabled: !hasOverride,
            'aria-label': '当前档位清除本档会话改动', title: '清除当前档位在本会话里的全部特效覆盖',
            onClick: clearOverride,
          }, '清除本档改动'),
          h('span', { className: `vm-effect-hint${saveState === 'error' ? ' vm-effect-hint-error' : ''}` },
            saveState === 'saving' ? '保存中…' : saveState === 'saved' ? '已保存到本会话' : saveState === 'error' ? '保存失败，请重试' : '自动保存到本会话'),
        ),
      )
    }

    // ----------------------------------------------------------- slots
    function MascherataModelLabel({ app, provider, model, placement }) {
      const st = useSyncExternalStore(app.subscribe, app.getSnapshot)
      if (placement && placement !== 'trigger') return model?.name || ''
      const key = modelKeyOf(provider?.id, model?.id)
      const resolved = resolveLocal(st.config, st.session?.overrides, key)
      if (!resolved.displayName) return model?.name || ''
      return h(RichText, { text: resolved.displayName })
    }

    function MascherataModelOptions({ app, openPane, locked, disabled }) {
      const st = useSyncExternalStore(app.subscribe, app.getSnapshot)
      const hostLocked = Boolean(locked) || Boolean(disabled)
      return h('button', {
        type: 'button', role: 'menuitem', className: 'vm-model-option',
        disabled: hostLocked, 'aria-disabled': hostLocked,
        onClick: () => { if (!hostLocked) openPane?.({ key: 'vivace-mascherata', title: 'Vivace 档位' }) },
      }, h('span', { className: 'vm-model-option-icon' }, h(MusicGlyph, { size: 15 })), h('span', null, 'Vivace 档位'),
        h('span', { className: 'vm-model-option-sub' }, st.config?.immersive ? '沉浸模式' : '档位滑杆'))
    }

    function MascherataPane({ app, locked, disabled, reportFailure }) {
      const st = useSyncExternalStore(app.subscribe, app.getSnapshot)
      const hostLocked = Boolean(locked) || Boolean(disabled)
      const sessionId = st.sessionId
      const dirSnap = useDirectory(app, sessionId)
      const current = dirSnap.current
      const { key, info } = modelInfoFor(app, dirSnap, st, current)
      const resolved = resolveLocal(st.config, st.session?.overrides, key)
      const override = st.session?.overrides?.[key] || {}
      const [draftName, setDraftName] = useState(resolved.displayName)
      const [notice, setNotice] = useState('')
      const [editOpen, setEditOpen] = useState(false)
      const [editTab, setEditTab] = useState('name')
      const [saveState, setSaveState] = useState('idle')
      const saveSeqRef = useRef(0)
      useEffect(() => {
        setDraftName(Object.prototype.hasOwnProperty.call(override, 'displayName') ? override.displayName : resolved.displayName)
        setNotice('')
      }, [sessionId, key, override.displayName, resolved.displayName])
      useEffect(() => {
        saveSeqRef.current += 1
        setEditOpen(false); setEditTab('name'); setNotice(''); setSaveState('idle')
      }, [sessionId, key])
      const efforts = info?.model?.reasoning?.efforts || []
      const effortsSig = efforts.map((effort) => `${effort.id}:${effort.name || ''}`).join('|')
      const baseGears = useMemo(() => resolved.gears || defaultGearProfile(efforts), [resolved.gears, effortsSig])
      const gears = useMemo(() => applyEffectOverrides(baseGears, override.effects || {}), [baseGears, override.effects])
      const effective = current?.reasoningEffort ?? info?.model?.reasoning?.defaultEffort
      const selection = useGearSelection(app, current, app.vivace.model.directory(sessionId), resolved, gears, effective, hostLocked, reportFailure)
      const [previewIndex, setPreviewIndex] = useState(null)
      useEffect(() => { setPreviewIndex(null) }, [sessionId, key])
      if (!sessionId) return h('div', { className: 'vm-pane vm-empty' }, '先打开一个会话。')
      if (!st.sessionLoaded) {
        return h('div', { className: 'vm-pane vm-empty' },
          st.loading ? '正在读取当前会话…' : `读取当前会话失败：${st.error || '未知错误'}`,
          st.loading ? null : h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => { void app.loadState(sessionId) },
          }, '重试'))
      }
      if (!current || !info) return h('div', { className: 'vm-pane vm-empty' }, '正在读取当前模型…')
      if (!gears) return h('div', { className: 'vm-pane vm-empty' }, '这个模型没有可用的推理档位。')
      const shownIndex = previewIndex === null ? selection.selectedIndex : Math.max(0, Math.min(gears.steps.length - 1, previewIndex))
      const active = gears.steps[shownIndex] || gears.steps[0]
      const displayName = resolved.displayName || info.model.name
      const nameLength = Array.from(plainOf(displayName)).length
      const nameSizeClass = nameLength > 26 ? ' vm-center-name-xlong' : nameLength > 18 ? ' vm-center-name-long' : ''
      const hasNameOverride = Object.prototype.hasOwnProperty.call(override, 'displayName')
      const identityValue = typeof override.injectIdentity === 'boolean' ? (override.injectIdentity ? 'on' : 'off') : 'inherit'

      const autoSaveOverride = (patch) => {
        const seq = saveSeqRef.current + 1
        saveSeqRef.current = seq
        setNotice('')
        setSaveState('saving')
        void Promise.resolve(app.updateOverride(key, patch, { defer: 180 })).then(
          () => { if (saveSeqRef.current === seq) setSaveState('saved') },
          (err) => { if (saveSeqRef.current === seq) { setSaveState('error'); setNotice(String(err?.message || err)) } },
        )
      }
      const changeName = (value) => {
        setDraftName(value)
        autoSaveOverride({ displayName: value })
      }
      const changeIdentity = (value) => {
        autoSaveOverride({ injectIdentity: value === 'inherit' ? null : value === 'on' })
      }
      const commitStep = async (nextIndex) => {
        setPreviewIndex(nextIndex)
        try { await selection.selectStep(nextIndex) } finally { setPreviewIndex(null) }
      }
      const resetDefault = () => {
        if (!gears || selection.busy || hostLocked) return
        void commitStep(defaultStepIndex(gears, effective, info.model.reasoning?.defaultEffort))
      }
      const toggleEdit = () => {
        setEditOpen((open) => !open)
        setNotice('')
      }

      return h('div', { className: 'vm-pane' },
        h('div', { className: 'vm-card-top' },
          h('button', {
            type: 'button', className: 'vm-corner-btn', 'data-tip': editOpen ? '收起本会话编辑' : '编辑本会话',
            'aria-label': editOpen ? '收起本会话编辑' : '编辑本会话显示名与身份注入', 'aria-expanded': editOpen,
            onMouseDown: (event) => event.preventDefault(), onClick: toggleEdit,
          }, h(MusicGlyph, { size: 18 })),
          h('div', {
            className: `vm-center-btn vm-center-static${nameSizeClass ? ' vm-center-btn-long' : ''}`,
            title: `${info.provider.name} / ${info.model.name}`,
          },
            h(GearStage, { active }),
            h('span', { className: `vm-center-model${nameSizeClass}` },
              h('span', { className: 'vm-model-switch-name' }, h(RichText, { text: displayName })),
            ),
          ),
          h('button', {
            type: 'button', className: 'vm-corner-btn', 'data-tip': '重置为默认', 'aria-label': '恢复默认档位',
            disabled: selection.busy || hostLocked || !gears,
            onMouseDown: (event) => event.preventDefault(), onClick: resetDefault,
          }, h(ResetIcon)),
        ),
        h(GearTrack, {
          gears, index: shownIndex,
          onPreview: setPreviewIndex,
          onChange: (index) => { void commitStep(index) }, disabled: selection.busy || hostLocked,
        }),
        selection.error ? h('div', { className: 'vm-error' }, selection.error) : null,
        editOpen ? h('div', { className: 'vm-pane-edit' },
          h('div', { className: 'vm-edit-tabs', role: 'tablist', 'aria-label': '本会话编辑内容' },
            h('button', {
              type: 'button', role: 'tab', 'aria-selected': editTab === 'name',
              className: `vm-edit-tab${editTab === 'name' ? ' vm-edit-tab-active' : ''}`,
              onClick: () => setEditTab('name'),
            }, '显示名 / 身份'),
            h('button', {
              type: 'button', role: 'tab', 'aria-selected': editTab === 'effects',
              className: `vm-edit-tab${editTab === 'effects' ? ' vm-edit-tab-active' : ''}`,
              onClick: () => setEditTab('effects'),
            }, '当前档位特效'),
          ),
          editTab === 'name' ? h(React.Fragment, null,
            h('div', { className: 'vm-field-label' }, '本会话显示名', hasNameOverride ? h('span', { className: 'vm-inline-badge' }, '本会话已改') : null),
            h(RichEditor, { value: draftName, onChange: changeName, placeholder: '例如 GPT-114 Astra…' }),
            h('div', { className: 'vm-row vm-wrap' },
              h('button', {
                type: 'button', className: 'vm-btn vm-btn-sm', disabled: !hasNameOverride,
                onClick: () => { setDraftName(''); autoSaveOverride({ displayName: null }) },
              }, hasNameOverride ? '清除显示名改动' : '已使用总设置'),
              h('span', { className: `vm-effect-hint${saveState === 'error' ? ' vm-effect-hint-error' : ''}` },
                saveState === 'saving' ? '保存中…' : saveState === 'saved' ? '已保存到本会话' : saveState === 'error' ? '保存失败，请重试' : '输入即自动保存到本会话'),
            ),
            h('div', { className: 'vm-row vm-identity-row' },
              h('span', { className: 'vm-pane-label' }, '身份注入'),
              h(SelectBox, {
                className: 'vm-identity-select', ariaLabel: '本会话身份注入', value: identityValue, up: true,
                options: [
                  { value: 'inherit', label: '跟随总设置' },
                  { value: 'on', label: '开启' },
                  { value: 'off', label: '关闭' },
                ],
                onChange: changeIdentity,
              }),
            ),
          ) : h(SessionEffectEditor, {
            app, modelKey: key, override, gears, selectedIndex: selection.selectedIndex,
          }),
        ) : null,
        notice ? h('div', { className: 'vm-notice' }, notice) : null,
      )
    }

    function cloneDraft(draft) {
      return {
        displayName: draft?.displayName || '',
        injectIdentity: draft?.injectIdentity !== false,
        gears: draft?.gears ? cloneGears(draft.gears) : null,
      }
    }

    function draftStepFingerprint(step) {
      const effect = effectOf(step)
      return JSON.stringify({
        label: step?.label || '',
        mapsTo: step?.mapsTo ?? null,
        color: normalizeHex6(step?.color) || step?.color || '',
        fill: fillOf(step),
        effect,
        params: normalizeEffectParams(effect, step?.params),
        flowColor: normalizeHex6(step?.flowColor) || step?.flowColor || '',
        particleSpeed: clampNumber(step?.particleSpeed ?? 1, 0, 5),
        intensity: clampNumber(step?.intensity ?? 1, 0.2, 2),
        gradient: normalizeStepGradient(step?.gradient),
      })
    }

    function draftFingerprint(draft) {
      return JSON.stringify({
        displayName: draft?.displayName || '',
        injectIdentity: draft?.injectIdentity !== false,
        steps: (draft?.gears?.steps || []).map(draftStepFingerprint),
      })
    }

    function buildDraftForModel(saved, efforts) {
      const base = saved || { displayName: '', injectIdentity: true, gears: null }
      return {
        displayName: base.displayName || '',
        injectIdentity: base.injectIdentity !== false,
        gears: base.gears ? cloneGears(base.gears) : defaultGearProfile(efforts),
      }
    }

    function formatEffectParamValue(def, value) {
      if (def.step >= 1) return String(Math.round(value))
      return def.step < 0.1 ? Number(value).toFixed(2) : Number(value).toFixed(1)
    }

    function MascherataSettingsPage({ app }) {
      const st = useSyncExternalStore(app.subscribe, app.getSnapshot)
      const [selectedKey, setSelectedKey] = useState(() => readLastModelKey())
      const [settingsTab, setSettingsTab] = useState('general')
      const [detailGear, setDetailGear] = useState(0)
      const [draft, setDraft] = useState(null)
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState(false)
      const [previewStep, setPreviewStep] = useState(0)
      const [appliedTemplateId, setAppliedTemplateId] = useState('')
      const [baseTemplateId, setBaseTemplateId] = useState('')
      const [templateModified, setTemplateModified] = useState(false)
      const [templateFormOpen, setTemplateFormOpen] = useState(false)
      const [templateName, setTemplateName] = useState('')
      const [templateQuery, setTemplateQuery] = useState('')
      const [editingTemplateId, setEditingTemplateId] = useState('')
      const [editingTemplateName, setEditingTemplateName] = useState('')
      const [templateConfirm, setTemplateConfirm] = useState(null)
      const [previewTemplateId, setPreviewTemplateId] = useState('')
      const [undoStack, setUndoStack] = useState([])
      const [redoStack, setRedoStack] = useState([])
      const [copiedLook, setCopiedLook] = useState(null)
      const [quickGear, setQuickGear] = useState(null)
      const [dock, setDock] = useState(null)
      const rootRef = useRef(null)
      const templateListRef = useRef(null)
      const prevKeyRef = useRef('')
      const busyRef = useRef(false)

      const groups = st.catalog || []
      const modelEntries = useMemo(() => groups.flatMap((group) => (group.models || []).map((model) => ({
        key: modelKeyOf(group.id, model.id), provider: group, model,
      }))), [groups])
      const templates = Array.isArray(st.config?.templates) ? st.config.templates : []
      const selected = modelEntries.find((entry) => entry.key === selectedKey) || null
      const efforts = selected?.model?.reasoning?.efforts || []
      const effortsSig = efforts.map((effort) => effort.id).join('|')
      const saved = selectedKey ? st.config?.defaults?.[selectedKey] : null
      const savedSig = JSON.stringify(saved || null)
      const baselineDraft = useMemo(
        () => (selectedKey ? buildDraftForModel(saved, efforts) : null),
        [selectedKey, savedSig, selected?.key, effortsSig],
      )
      const baselineSig = baselineDraft ? draftFingerprint(baselineDraft) : ''

      useEffect(() => {
        if (modelEntries.length === 0) return
        if (selectedKey && modelEntries.some((entry) => entry.key === selectedKey)) return
        const remembered = readLastModelKey()
        let nextKey = remembered && modelEntries.find((entry) => entry.key === remembered)?.key
        if (!nextKey) {
          try {
            const sid = st.sessionId
            const cur = sid ? app.vivace.model.directory(sid)?.getSnapshot()?.current : null
            const currentKey = cur ? modelKeyOf(cur.provider, cur.model) : ''
            if (currentKey && modelEntries.some((entry) => entry.key === currentKey)) nextKey = currentKey
          } catch { /* fall back to first entry */ }
        }
        const resolvedKey = nextKey || modelEntries[0].key
        setSelectedKey(resolvedKey)
        writeLastModelKey(resolvedKey)
      }, [modelEntries, selectedKey, st.sessionId])

      useEffect(() => {
        if (!selectedKey) { setDraft(null); return }
        const base = baselineDraft || buildDraftForModel(saved, efforts)
        const next = cloneDraft(base)
        setDraft(next)
        setUndoStack([])
        setRedoStack([])
        setPreviewTemplateId('')
        setTemplateFormOpen(false)
        setEditingTemplateId('')
        setTemplateConfirm(null)
        setPreviewStep(0)
        setAppliedTemplateId('')
        setBaseTemplateId('')
        setTemplateModified(false)
        setQuickGear(null)
        setDetailGear((previous) => Math.max(0, Math.min(Math.max(0, (next.gears?.steps?.length || 1) - 1), previous)))
        if (prevKeyRef.current !== selectedKey) {
          setNotice('')
          prevKeyRef.current = selectedKey
        }
      }, [selectedKey, baselineSig])

      useEffect(() => {
        if (typeof window === 'undefined' || typeof document === 'undefined') return undefined
        let rafId = 0
        let timer = null
        let resizeObserver = null
        const measure = () => {
          const root = rootRef.current
          if (!root) { setDock(null); return }
          let dialog = null
          try { dialog = root.closest('[role="dialog"]') } catch { dialog = null }
          if (!dialog) {
            let el = root.parentElement
            while (el && el !== document.body) {
              try {
                const cs = window.getComputedStyle(el)
                const rect = el.getBoundingClientRect()
                if (cs.position === 'fixed' && rect.width > 520 && rect.width < window.innerWidth * 0.95 && rect.height > 300 && rect.height < window.innerHeight * 0.98) {
                  dialog = el
                  break
                }
              } catch { /* ignore */ }
              el = el.parentElement
            }
          }
          if (!dialog) { setDock(null); return }
          const rect = dialog.getBoundingClientRect()
          const panelWidth = 308
          const available = window.innerWidth - rect.right
          if (available < panelWidth + 20 || window.innerWidth < 1100) { setDock(null); return }
          let zIndex = 1000
          let node = dialog
          while (node && node !== document.body) {
            try {
              const z = parseInt(window.getComputedStyle(node).zIndex, 10)
              if (Number.isFinite(z)) zIndex = Math.max(zIndex, z)
            } catch { /* ignore */ }
            node = node.parentElement
          }
          const next = {
            left: Math.round(rect.right + 14),
            top: Math.round(Math.max(16, rect.top + Math.min(76, Math.max(0, rect.height * 0.08)))),
            width: panelWidth,
            maxHeight: Math.max(280, Math.round(window.innerHeight - Math.max(16, rect.top + 76) - 24)),
            zIndex: zIndex + 5,
          }
          setDock((previous) => (
            previous && previous.left === next.left && previous.top === next.top && previous.width === next.width && previous.maxHeight === next.maxHeight && previous.zIndex === next.zIndex
              ? previous : next
          ))
        }
        const schedule = () => {
          if (rafId) cancelAnimationFrame(rafId)
          rafId = requestAnimationFrame(() => { rafId = 0; measure() })
        }
        measure()
        timer = setTimeout(measure, 260)
        window.addEventListener('resize', schedule)
        try {
          if (typeof ResizeObserver === 'function') {
            resizeObserver = new ResizeObserver(schedule)
            const dialog = rootRef.current?.closest?.('[role="dialog"]') || rootRef.current?.parentElement
            if (dialog) resizeObserver.observe(dialog)
          }
        } catch { resizeObserver = null }
        return () => {
          if (timer) clearTimeout(timer)
          if (rafId) cancelAnimationFrame(rafId)
          window.removeEventListener('resize', schedule)
          if (resizeObserver) resizeObserver.disconnect()
        }
      }, [selectedKey, settingsTab, Boolean(draft)])

      if (!st.configLoaded) {
        return h('div', { className: 'vm-page' }, h('h2', { className: 'vm-title' }, '模型显示与档位'),
          h('div', { className: 'vm-note' }, st.loading ? '正在读取配置…' : `读取配置失败：${st.error || '未知错误'}`),
          st.loading ? null : h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => { void app.loadState(st.sessionId || null) },
          }, '重试'))
      }
      if (!modelEntries.length) {
        return h('div', { className: 'vm-page' }, h('h2', { className: 'vm-title' }, '模型显示与档位'),
          h('div', { className: 'vm-note' }, st.catalogLoading
            ? '正在读取模型目录…'
            : `还没有读到模型目录${st.catalogError ? `：${st.catalogError}` : '。先在任意会话选择模型后再试。'}`),
          st.catalogLoading ? null : h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => { void app.refreshCatalog() },
          }, '重新读取模型目录'))
      }
      if (!draft) return h('div', { className: 'vm-page' }, '正在准备配置…')

      const steps = draft.gears?.steps || []
      const safeDetailGear = Math.max(0, Math.min(Math.max(0, steps.length - 1), detailGear))
      const detailStep = steps[safeDetailGear] || null
      const detailEffect = detailStep ? effectOf(detailStep) : 'none'
      const detailParams = detailStep ? normalizeEffectParams(detailEffect, detailStep.params) : {}
      const detailGradient = normalizeStepGradient(detailStep?.gradient)
      const paramDefs = EFFECT_PARAM_DEFS[detailEffect] || []
      const isDirty = draftFingerprint(draft) !== baselineSig
      const trimmedTemplateQuery = templateQuery.trim().toLowerCase()

      const allTemplates = [...BUILTIN_TEMPLATES, ...templates]
      const resolveTemplateSteps = (template) => {
        if (template.builtin === 'default') return builtinDefaultSteps(efforts)
        if (template.builtin === 'theme') return builtinThemeSteps(template.theme, efforts)
        return adaptTemplateGears(template.gears, efforts).steps
      }
      const baseTemplate = baseTemplateId ? allTemplates.find((item) => item.id === baseTemplateId) || null : null
      const previewTemplate = previewTemplateId ? allTemplates.find((item) => item.id === previewTemplateId) || null : null
      const previewSteps = previewTemplate ? resolveTemplateSteps(previewTemplate) : steps
      const previewIndex = Math.max(0, Math.min(Math.max(0, previewSteps.length - 1), previewStep))
      const previewActive = previewSteps[previewIndex] || previewSteps[0] || null

      const templateEntries = allTemplates.map((template) => {
        const tSteps = resolveTemplateSteps(template)
        const effects = [...new Set(tSteps.map(effectOf).filter((effect) => effect !== 'none'))]
        const effectText = effects.length === 0 ? '无特效' : effects.map((effect) => EFFECT_LABELS[effect] || effect).join(' ')
        const summary = effects.length === 0 ? '无特效' : effects.length === 1 ? EFFECT_LABELS[effects[0]] : '混合特效'
        return {
          template, steps: tSteps, effectText, kind: template.builtin ? '内置' : '我的',
          meta: template.builtin === 'default' ? '纯色蓝 · 最高档光点' : `${summary} · ${tSteps.length}档`,
        }
      })
      const filteredEntries = templateEntries.filter((entry) => (
        !trimmedTemplateQuery
        || `${entry.template.name} ${entry.effectText} ${entry.kind}`.toLowerCase().includes(trimmedTemplateQuery)
      ))

      const markTemplateModified = () => {
        if (baseTemplateId) {
          setAppliedTemplateId('')
          setTemplateModified(true)
        }
      }
      const commitDraft = (updater) => {
        if (!draft) return
        const next = typeof updater === 'function' ? updater(draft) : updater
        if (!next || draftFingerprint(next) === draftFingerprint(draft)) return
        setUndoStack((stack) => [...stack.slice(-39), cloneDraft(draft)])
        setRedoStack([])
        setDraft(next)
        setNotice('')
      }
      const patchDraft = (patch) => commitDraft((previous) => ({ ...previous, ...patch }))
      const undo = () => {
        if (!undoStack.length || !draft) return
        const previous = undoStack[undoStack.length - 1]
        setUndoStack((stack) => stack.slice(0, -1))
        setRedoStack((stack) => [cloneDraft(draft), ...stack].slice(0, 40))
        setDraft(cloneDraft(previous))
        setAppliedTemplateId('')
        setBaseTemplateId('')
        setTemplateModified(false)
        setNotice('已撤销')
      }
      const redo = () => {
        if (!redoStack.length || !draft) return
        const next = redoStack[0]
        setRedoStack((stack) => stack.slice(1))
        setUndoStack((stack) => [...stack.slice(-39), cloneDraft(draft)])
        setDraft(cloneDraft(next))
        setAppliedTemplateId('')
        setBaseTemplateId('')
        setTemplateModified(false)
        setNotice('已重做')
      }
      const changeModel = (value) => {
        if (!value || value === selectedKey) return
        setSelectedKey(value)
        writeLastModelKey(value)
        setSettingsTab('general')
        setPreviewTemplateId('')
        setTemplateConfirm(null)
        setTemplateFormOpen(false)
        setNotice('')
      }
      const updateStep = (index, patch) => {
        commitDraft((previous) => {
          const currentSteps = previous.gears?.steps || []
          const nextSteps = currentSteps.map((step, i) => {
            if (i !== index) return step
            const oldEffect = effectOf(step)
            const next = { ...step }
            for (const [key, value] of Object.entries(patch || {})) {
              if (key === 'effect') {
                const effect = VALID_EFFECTS.has(value) ? value : 'none'
                next.effect = effect
                next.flow = effect !== 'none'
                if (effect !== oldEffect) next.params = defaultEffectParams(effect)
              } else if (key === 'params' && value && typeof value === 'object') {
                next.params = { ...(next.params || {}), ...value }
              } else if (key === 'gradient') {
                next.gradient = cloneStepGradient(value)
              } else {
                next[key] = value
              }
            }
            if (!Object.prototype.hasOwnProperty.call(patch || {}, 'effect')) {
              next.effect = VALID_EFFECTS.has(next.effect) ? next.effect : (step.flow === true ? 'dots' : 'none')
            }
            next.flow = next.effect !== 'none'
            next.params = normalizeEffectParams(next.effect, next.params)
            return next
          })
          return { ...previous, gears: { steps: nextSteps } }
        })
        markTemplateModified()
        setPreviewStep(index)
      }
      const changeCount = (value) => {
        const count = clampCount(value)
        commitDraft((previous) => {
          const currentSteps = previous.gears?.steps || []
          if (count === currentSteps.length) return previous
          const maps = evenMapping(count, efforts.map((effort) => effort.id))
          const next = Array.from({ length: count }, (_, index) => {
            const existing = currentSteps[index]
            const step = existing ? { ...existing, params: { ...(existing.params || {}) } } : makeStep(efforts, index, count, null)
            return { ...step, mapsTo: maps[index] ?? step.mapsTo }
          })
          return { ...previous, gears: { steps: next } }
        })
        markTemplateModified()
      }
      const evenize = () => {
        const maps = evenMapping(steps.length, efforts.map((effort) => effort.id))
        commitDraft((previous) => ({
          ...previous,
          gears: { steps: (previous.gears?.steps || []).map((step, index) => ({ ...step, mapsTo: maps[index] ?? step.mapsTo })) },
        }))
        markTemplateModified()
      }
      const applyLookToStep = (index, look) => {
        updateStep(index, {
          color: look.color, effect: look.effect, flowColor: look.flowColor,
          fill: look.fill, particleSpeed: look.particleSpeed, intensity: look.intensity, params: { ...look.params },
          gradient: look.gradient ? cloneStepGradient(look.gradient) : null,
        })
        setNotice(`已把外观粘贴到第 ${index + 1} 档（名称和映射未变）`)
      }
      const applyLookToAll = (look) => {
        commitDraft((previous) => ({
          ...previous,
          gears: {
            steps: (previous.gears?.steps || []).map((step, index) => {
              if (index === safeDetailGear) return step
              return {
                ...step,
                color: look.color,
                effect: look.effect,
                fill: look.fill || 'gradient',
                flow: look.effect !== 'none',
                flowColor: look.flowColor,
                particleSpeed: look.particleSpeed,
                intensity: look.intensity,
                params: { ...look.params },
                gradient: look.gradient ? cloneStepGradient(look.gradient) : null,
              }
            }),
          },
        }))
        markTemplateModified()
        setNotice('已把记录的外观应用到全部档位（名称和映射不变）')
      }
      const resetStepAppearance = (index) => {
        commitDraft((previous) => ({
          ...previous,
          gears: {
            steps: (previous.gears?.steps || []).map((step, i) => {
              if (i !== index) return step
              const color = PALETTE[i % PALETTE.length]
              return { ...step, color, fill: 'gradient', effect: 'none', flow: false, flowColor: color, particleSpeed: 1, intensity: 1, params: {}, gradient: null }
            }),
          },
        }))
        markTemplateModified()
        setNotice(`已恢复第 ${index + 1} 档默认外观（尚未保存）`)
      }
      const lookOf = (step) => {
        const effect = effectOf(step)
        return {
          color: normalizeHex6(step.color) || '#8b7cff', effect,
          fill: fillOf(step),
          flowColor: normalizeHex6(step.flowColor) || normalizeHex6(step.color) || '#b69cff',
          particleSpeed: clampNumber(step.particleSpeed ?? 1, 0.2, 3),
          intensity: clampNumber(step.intensity ?? 1, 0.2, 2),
          params: normalizeEffectParams(effect, step.params),
          gradient: cloneStepGradient(step.gradient),
        }
      }
      const suggestTemplateName = () => {
        const effects = [...new Set(steps.map(effectOf).filter((effect) => effect !== 'none'))]
        const effectLabel = effects.length === 0 ? '无特效' : effects.length === 1 ? EFFECT_LABELS[effects[0]] : '混合特效'
        const baseName = `${steps.length}档·${effectLabel}`
        let name = baseName
        let n = 2
        while (templates.some((template) => template.name.toLowerCase() === name.toLowerCase())) {
          name = cleanTemplateName(`${baseName} ${n}`)
          n += 1
        }
        return cleanTemplateName(name)
      }
      const startSaveTemplate = (prefill) => {
        if (templates.length >= MAX_TEMPLATES) { setNotice(`最多保存 ${MAX_TEMPLATES} 个模板，请先删除旧模板`); return }
        if (steps.length === 0) { setNotice('当前没有可保存的档位方案'); return }
        setTemplateName(typeof prefill === 'string' && prefill ? cleanTemplateName(prefill) : suggestTemplateName())
        setTemplateFormOpen(true)
        setEditingTemplateId('')
        setTemplateConfirm(null)
        setNotice('')
      }
      const saveNewTemplate = async () => {
        if (busyRef.current) return
        const name = cleanTemplateName(templateName) || suggestTemplateName()
        if (templates.length >= MAX_TEMPLATES) { setNotice(`最多保存 ${MAX_TEMPLATES} 个模板，请先删除旧模板`); return }
        if (steps.length === 0) { setNotice('当前没有可保存的档位方案'); return }
        if (templates.some((template) => template.name.toLowerCase() === name.toLowerCase())) {
          setNotice('已有同名模板，请换一个名字或使用覆盖')
          return
        }
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          const id = makeTemplateId()
          const nextTemplates = [...templates, { id, name, gears: cloneGears(draft.gears) }]
          await app.saveGlobal({ ...st.config, templates: nextTemplates })
          setAppliedTemplateId(id)
          setBaseTemplateId(id)
          setTemplateModified(false)
          setTemplateFormOpen(false)
          setPreviewTemplateId('')
          setNotice(`已保存模板「${name}」`)
          requestAnimationFrame(() => { try { const el = templateListRef.current; if (el) el.scrollTop = el.scrollHeight } catch { /* ignore */ } })
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const overwriteTemplate = async (template) => {
        if (busyRef.current) return
        if (steps.length === 0) { setNotice('当前没有可保存的档位方案'); return }
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          const nextTemplates = templates.map((item) => (item.id === template.id ? { ...item, gears: cloneGears(draft.gears) } : item))
          await app.saveGlobal({ ...st.config, templates: nextTemplates })
          setAppliedTemplateId(template.id)
          setBaseTemplateId(template.id)
          setTemplateModified(false)
          setTemplateConfirm(null)
          setNotice(`已用当前草稿覆盖模板「${template.name}」`)
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const requestOverwriteTemplate = (template) => {
        if (busyRef.current) return
        setTemplateConfirm({ kind: 'overwrite', template })
        setTemplateFormOpen(false)
        setEditingTemplateId('')
        setNotice('')
      }
      const requestDeleteTemplate = (template) => {
        if (busyRef.current) return
        setTemplateConfirm({ kind: 'delete', template })
        setTemplateFormOpen(false)
        setEditingTemplateId('')
        setNotice('')
      }
      const confirmTemplateAction = () => {
        if (!templateConfirm) return
        const { kind, template } = templateConfirm
        if (kind === 'overwrite') { void overwriteTemplate(template); return }
        void deleteTemplate(template)
      }
      const startRenameTemplate = (template) => {
        setEditingTemplateId(template.id)
        setEditingTemplateName(template.name)
        setTemplateFormOpen(false)
        setTemplateConfirm(null)
        setNotice('')
      }
      const saveRenameTemplate = async (template) => {
        if (busyRef.current) return
        const name = cleanTemplateName(editingTemplateName) || template.name
        if (templates.some((item) => item.id !== template.id && item.name.toLowerCase() === name.toLowerCase())) {
          setNotice('已有同名模板，请换一个名字')
          return
        }
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          const nextTemplates = templates.map((item) => (item.id === template.id ? { ...item, name } : item))
          await app.saveGlobal({ ...st.config, templates: nextTemplates })
          setEditingTemplateId('')
          setNotice(`模板已重命名为「${name}」`)
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const deleteTemplate = async (template) => {
        if (busyRef.current) return
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          const nextTemplates = templates.filter((item) => item.id !== template.id)
          await app.saveGlobal({ ...st.config, templates: nextTemplates })
          if (appliedTemplateId === template.id) setAppliedTemplateId('')
          if (baseTemplateId === template.id) { setBaseTemplateId(''); setTemplateModified(false) }
          if (editingTemplateId === template.id) setEditingTemplateId('')
          if (previewTemplateId === template.id) setPreviewTemplateId('')
          setTemplateConfirm(null)
          setNotice(`已删除模板「${template.name}」`)
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const copyTemplate = async (template) => {
        if (busyRef.current) return
        if (templates.length >= MAX_TEMPLATES) { setNotice(`最多保存 ${MAX_TEMPLATES} 个模板，请先删除旧模板`); return }
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          const suffix = ' 副本'
          const base = cleanTemplateName(template.name.slice(0, Math.max(1, MAX_TEMPLATE_NAME - suffix.length)) + suffix)
          let name = base
          let n = 2
          while (templates.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
            const extra = ` ${n}`
            name = cleanTemplateName(base.slice(0, Math.max(1, MAX_TEMPLATE_NAME - extra.length)) + extra)
            n += 1
          }
          const gears = template.builtin ? { steps: resolveTemplateSteps(template) } : cloneGears(template.gears)
          const nextTemplates = [...templates, { id: makeTemplateId(), name, gears: cloneGears(gears) }]
          await app.saveGlobal({ ...st.config, templates: nextTemplates })
          setNotice(`已复制为我的模板「${name}」`)
          requestAnimationFrame(() => { try { const el = templateListRef.current; if (el) el.scrollTop = el.scrollHeight } catch { /* ignore */ } })
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const applyTemplate = (template) => {
        const nextSteps = resolveTemplateSteps(template)
        commitDraft((previous) => ({ ...previous, gears: { steps: nextSteps } }))
        setAppliedTemplateId(template.id)
        setBaseTemplateId(template.id)
        setTemplateModified(false)
        setPreviewTemplateId('')
        setTemplateConfirm(null)
        setPreviewStep(Math.max(0, nextSteps.length - 1))
        setNotice(`已应用模板「${template.name}」到草稿（尚未保存）`)
      }
      const templateSwatch = (template) => {
        if (template.builtin) {
          const builtSteps = resolveTemplateSteps(template)
          const first = builtSteps[0]?.color || BUILTIN_DEFAULT_COLOR
          const lastStep = builtSteps[builtSteps.length - 1]
          const customGradient = normalizeStepGradient(lastStep?.gradient)
          if (customGradient && fillOf(lastStep) === 'gradient') {
            const stops = buildFlowGradientStops(customGradient, lastStep.color, lastStep.flowColor || lastStep.color)
            return `linear-gradient(${customGradient.angle}deg, ${gradientStopListCss(stops)})`
          }
          return `linear-gradient(90deg, ${first}, ${lastStep?.color || first}, ${lastStep?.flowColor || lastStep?.color || first})`
        }
        const tplSteps = template.gears?.steps || []
        const first = tplSteps[0]?.color || '#8b7cff'
        const last = tplSteps[tplSteps.length - 1]?.color || first
        return `linear-gradient(90deg, ${first}, ${last})`
      }
      const save = async () => {
        if (busyRef.current) return
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          const next = { ...st.config, defaults: { ...(st.config.defaults || {}), [selectedKey]: cloneDraft(draft) } }
          await app.saveGlobal(next)
          setNotice('已保存到总设置')
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const reset = () => {
        const fallback = defaultGearProfile(efforts)
        commitDraft((previous) => ({
          ...previous, displayName: '', injectIdentity: true,
          gears: fallback ? cloneGears(fallback) : null,
        }))
        setAppliedTemplateId('')
        setBaseTemplateId('')
        setTemplateModified(false)
        setPreviewTemplateId('')
        setPreviewStep(0)
        setTemplateFormOpen(false)
        setEditingTemplateId('')
        setTemplateConfirm(null)
        setNotice('已恢复默认草稿（无特效），点「保存总设置」后生效')
      }
      const toggleImmersive = async (checked) => {
        if (busyRef.current) return
        busyRef.current = true
        setBusy(true); setNotice('')
        try {
          await app.saveGlobal({ ...st.config, immersive: checked })
          setNotice(`${checked ? '沉浸模式已开启' : '已恢复标准模式'}（立即生效）`)
        } catch (err) { setNotice(String(err?.message || err)) }
        finally { busyRef.current = false; setBusy(false) }
      }
      const effortName = (id) => efforts.find((effort) => effort.id === id)?.name || id || '未映射'

      const renderTemplateRow = (entry) => {
        const template = entry.template
        if (template.builtin) {
          return h('div', {
            key: template.id,
            className: `vm-template-row${appliedTemplateId === template.id ? ' vm-template-row-active' : ''}${previewTemplateId === template.id ? ' vm-template-row-previewing' : ''}`,
          },
            h('button', {
              type: 'button', className: 'vm-template-apply', title: `预览内置模板「${template.name}」`,
              onClick: () => { setPreviewTemplateId(template.id); setPreviewStep(Math.max(0, resolveTemplateSteps(template).length - 1)) },
            },
              h('span', { className: 'vm-template-swatch', style: { background: templateSwatch(template) } }),
              h('span', { className: 'vm-template-name' }, template.name),
              h('span', { className: 'vm-template-meta' }, entry.meta),
              h('span', { className: 'vm-template-tag' }, template.tag),
            ),
            h('button', { type: 'button', className: 'vm-template-use vm-btn vm-btn-primary vm-btn-sm', title: `应用内置模板「${template.name}」`, 'aria-label': `应用模板 ${template.name}`, onClick: () => applyTemplate(template) }, '应用'),
            h('span', { className: 'vm-template-actions' },
              h('button', { type: 'button', title: '复制为我的模板', 'aria-label': `复制模板 ${template.name}`, disabled: busy || templates.length >= MAX_TEMPLATES, onClick: () => { void copyTemplate(template) } }, '⧉'),
            ),
          )
        }
        if (editingTemplateId === template.id) {
          return h('div', { key: template.id, className: 'vm-template-row vm-template-row-editing' },
            h('input', {
              className: 'vm-input vm-template-name-input', value: editingTemplateName, maxLength: MAX_TEMPLATE_NAME,
              'aria-label': '模板名称', autoFocus: true,
              onChange: (event) => setEditingTemplateName(event.target.value),
              onKeyDown: (event) => {
                if (event.isComposing || event.keyCode === 229) return
                if (event.key === 'Enter') { event.preventDefault(); void saveRenameTemplate(template) }
                else if (event.key === 'Escape') { event.preventDefault(); setEditingTemplateId('') }
              },
            }),
            h('span', { className: 'vm-template-actions' },
              h('button', { type: 'button', title: '保存名称', 'aria-label': '保存模板名称', disabled: busy, onClick: () => { void saveRenameTemplate(template) } }, '✓'),
              h('button', { type: 'button', title: '取消重命名', 'aria-label': '取消重命名', disabled: busy, onClick: () => setEditingTemplateId('') }, '×'),
            ),
          )
        }
        return h('div', {
          key: template.id,
          className: `vm-template-row${appliedTemplateId === template.id ? ' vm-template-row-active' : ''}${previewTemplateId === template.id ? ' vm-template-row-previewing' : ''}`,
        },
          h('button', {
            type: 'button', className: 'vm-template-apply', title: `预览模板「${template.name}」`,
            onClick: () => { setPreviewTemplateId(template.id); setPreviewStep(Math.max(0, resolveTemplateSteps(template).length - 1)) },
          },
            h('span', { className: 'vm-template-swatch', style: { background: templateSwatch(template) } }),
            h('span', { className: 'vm-template-name' }, template.name),
            h('span', { className: 'vm-template-meta' }, entry.meta),
          ),
          h('button', { type: 'button', className: 'vm-template-use vm-btn vm-btn-primary vm-btn-sm', title: `应用模板「${template.name}」`, 'aria-label': `应用模板 ${template.name}`, onClick: () => applyTemplate(template) }, '应用'),
          h('span', { className: 'vm-template-actions' },
            h('button', { type: 'button', title: '复制为我的模板', 'aria-label': `复制模板 ${template.name}`, disabled: busy || templates.length >= MAX_TEMPLATES, onClick: () => { void copyTemplate(template) } }, '⧉'),
            h('button', { type: 'button', title: '用当前草稿覆盖此模板', 'aria-label': `覆盖模板 ${template.name}`, disabled: busy, onClick: () => requestOverwriteTemplate(template) }, '⟳'),
            h('button', { type: 'button', title: '重命名', 'aria-label': `重命名模板 ${template.name}`, disabled: busy, onClick: () => startRenameTemplate(template) }, '✎'),
            h('button', { type: 'button', title: '删除模板', 'aria-label': `删除模板 ${template.name}`, disabled: busy, onClick: () => requestDeleteTemplate(template) }, '×'),
          ),
        )
      }

      const topbar = h('div', { className: 'vm-settings-topbar' },
        h('div', { className: 'vm-settings-tabs', role: 'tablist', 'aria-label': '模型显示与档位设置页面' },
          h('button', {
            type: 'button', role: 'tab', 'aria-selected': settingsTab === 'general',
            className: `vm-settings-tab${settingsTab === 'general' ? ' vm-settings-tab-active' : ''}`,
            onClick: () => setSettingsTab('general'),
          }, '常规'),
          h('button', {
            type: 'button', role: 'tab', 'aria-selected': settingsTab === 'detail',
            className: `vm-settings-tab${settingsTab === 'detail' ? ' vm-settings-tab-active' : ''}`,
            onClick: () => setSettingsTab('detail'),
          }, '详细参数'),
        ),
        h('div', { className: 'vm-save-area' },
          h('span', { className: `vm-save-state${isDirty ? ' vm-save-state-dirty' : ''}` }, busy ? '保存中…' : isDirty ? '有未保存修改' : '已保存'),
          h('button', { type: 'button', className: 'vm-icon-btn', title: '撤销', 'aria-label': '撤销', disabled: !undoStack.length || busy, onClick: undo }, '↶'),
          h('button', { type: 'button', className: 'vm-icon-btn', title: '重做', 'aria-label': '重做', disabled: !redoStack.length || busy, onClick: redo }, '↷'),
          h('button', { type: 'button', className: 'vm-btn vm-btn-primary vm-btn-sm', disabled: !isDirty || busy, onClick: () => { void save() } }, '保存总设置'),
        ),
      )

      const modelRow = h('div', { className: 'vm-settings-model-row' },
        h('div', { className: 'vm-field-label' }, '实际模型'),
        h(SelectBox, {
          className: 'vm-select-wide', ariaLabel: '实际模型', value: selectedKey,
          options: modelEntries.map((entry) => ({ value: entry.key, label: `${entry.provider.name} / ${entry.model.name}` })),
          onChange: changeModel,
        }),
        h('span', { className: 'vm-note vm-model-row-note' }, '总设置要保存才生效；本会话里的改动自动保存'),
      )

      const templateBlock = h('section', { className: 'vm-settings-block' },
        h('div', { className: 'vm-template-block' },
          h('div', { className: 'vm-template-head' },
            h('span', { className: 'vm-field-label' }, '模板'),
            h('span', { className: 'vm-note vm-template-count' }, `我的 ${templates.length}/${MAX_TEMPLATES}`),
            h('button', {
              type: 'button', className: 'vm-btn vm-btn-sm', disabled: busy || templates.length >= MAX_TEMPLATES,
              onClick: () => startSaveTemplate(),
            }, '＋ 存为模板'),
          ),
          templateFormOpen ? h('div', { className: 'vm-template-form' },
            h('input', {
              className: 'vm-input vm-template-name-input', value: templateName, maxLength: MAX_TEMPLATE_NAME,
              placeholder: '模板名称', 'aria-label': '新模板名称',
              onChange: (event) => setTemplateName(event.target.value),
              onKeyDown: (event) => {
                if (event.isComposing || event.keyCode === 229) return
                if (event.key === 'Enter') { event.preventDefault(); void saveNewTemplate() }
                else if (event.key === 'Escape') { event.preventDefault(); setTemplateFormOpen(false) }
              },
            }),
            h('button', { type: 'button', className: 'vm-btn vm-btn-primary vm-btn-sm', disabled: busy, onClick: () => { void saveNewTemplate() } }, '保存模板'),
            h('button', { type: 'button', className: 'vm-btn vm-btn-sm', disabled: busy, onClick: () => setTemplateFormOpen(false) }, '取消'),
          ) : null,
          templateConfirm ? h('div', { className: 'vm-template-confirm' },
            h('span', null, templateConfirm.kind === 'overwrite'
              ? `确定用当前草稿覆盖模板「${templateConfirm.template.name}」？`
              : `确定删除模板「${templateConfirm.template.name}」？`),
            h('span', { className: 'vm-template-confirm-actions' },
              h('button', { type: 'button', className: 'vm-btn vm-btn-primary vm-btn-sm', disabled: busy, onClick: confirmTemplateAction }, templateConfirm.kind === 'overwrite' ? '确认覆盖' : '确认删除'),
              h('button', { type: 'button', className: 'vm-btn vm-btn-sm', disabled: busy, onClick: () => setTemplateConfirm(null) }, '取消'),
            ),
          ) : null,
          baseTemplate ? h('div', { className: 'vm-template-basis' },
            h('span', { className: 'vm-template-basis-text' }, `基于「${baseTemplate.name}」${templateModified ? ' · 已修改（未存回）' : ' · 与模板一致'}`),
            templateModified ? h('span', { className: 'vm-template-basis-actions' },
              baseTemplate.builtin ? null : h('button', { type: 'button', className: 'vm-btn vm-btn-sm', disabled: busy, onClick: () => requestOverwriteTemplate(baseTemplate) }, '存回模板'),
              h('button', { type: 'button', className: 'vm-btn vm-btn-sm', disabled: busy, onClick: () => startSaveTemplate() }, '另存为'),
            ) : null,
          ) : null,
          h('div', { className: 'vm-template-search-row' },
            h('input', {
              type: 'search', className: 'vm-input vm-template-search', value: templateQuery,
              placeholder: '搜索模板名、特效…', 'aria-label': '搜索模板',
              onChange: (event) => {
                setTemplateQuery(event.target.value)
                setEditingTemplateId('')
                setTemplateConfirm(null)
              },
            }),
          ),
          h('div', {
            ref: templateListRef, className: 'vm-template-list', role: 'list', 'aria-label': '模板列表',
            style: { maxHeight: `${TEMPLATE_SCROLL_ROWS * 34}px` },
          },
            filteredEntries.length === 0
              ? h('div', { className: 'vm-template-empty' }, trimmedTemplateQuery ? '没有匹配的模板' : '还没有我的模板，点右上角「＋ 存为模板」把当前档位方案存下来')
              : filteredEntries.map(renderTemplateRow),
          ),
          h('div', { className: 'vm-template-footnote' },
            h('span', null, `共 ${filteredEntries.length} 个模板${filteredEntries.length > 0 ? '，列表可上下滚动' : ''}`),
            previewTemplate ? h('span', { className: 'vm-template-previewing-note' }, `正在右侧预览「${previewTemplate.name}」，点「应用」才写入草稿`) : h('span', null, '点模板行先在右侧预览，再点「应用」'),
          ),
        ),
      )

      const renderQuickEditor = (index) => {
        const step = steps[index]
        if (!step) return null
        const effect = effectOf(step)
        const color = normalizeHex6(step.color) || '#8b7cff'
        const fxColor = normalizeHex6(step.flowColor) || color
        const speed = clampNumber(step.particleSpeed ?? 1, 0.2, 3)
        const strength = clampNumber(step.intensity ?? 1, 0.2, 2)
        const stepGradient = normalizeStepGradient(step.gradient)
        return h('div', { className: 'vm-step-quick', role: 'region', 'aria-label': `第 ${index + 1} 档快捷设置` },
          h('div', { className: 'vm-quick-grid' },
            h('label', { className: 'vm-quick-field' },
              h('span', { className: 'vm-quick-label' }, '名称'),
              h('input', {
                className: 'vm-input vm-quick-input', value: step.label, maxLength: 24,
                'aria-label': `快捷设置第 ${index + 1} 档名称`,
                onChange: (event) => updateStep(index, { label: event.target.value }),
              }),
            ),
            h('div', { className: 'vm-quick-field' },
              h('span', { className: 'vm-quick-label' }, '真实映射'),
              h(SelectBox, {
                className: 'vm-quick-select', ariaLabel: `快捷设置第 ${index + 1} 档映射`, value: step.mapsTo || '',
                options: [{ value: '', label: '未映射' }, ...efforts.map((effort) => ({ value: effort.id, label: effort.name || effort.id }))],
                onChange: (value) => updateStep(index, { mapsTo: value || null }),
              }),
            ),
            h('div', { className: 'vm-quick-field' },
              h('span', { className: 'vm-quick-label' }, '底色'),
              h(SelectBox, {
                className: 'vm-quick-select', ariaLabel: `快捷设置第 ${index + 1} 档底色`, value: fillOf(step),
                options: [{ value: 'gradient', label: '渐变底光' }, { value: 'solid', label: '纯色' }],
                onChange: (value) => updateStep(index, { fill: value }),
              }),
            ),
            h('div', { className: 'vm-quick-field' },
              h('span', { className: 'vm-quick-label' }, '特效样式'),
              h(SelectBox, {
                className: 'vm-quick-select', ariaLabel: `快捷设置第 ${index + 1} 档特效样式`, value: effect,
                options: EFFECT_OPTIONS,
                onChange: (value) => updateStep(index, { effect: value }),
              }),
            ),
            fillOf(step) === 'gradient' ? h('div', { className: 'vm-quick-field' },
              h('span', { className: 'vm-quick-label' }, '渐变流动'),
              h(SelectBox, {
                className: 'vm-quick-select', ariaLabel: `快捷设置第 ${index + 1} 档渐变流动`,
                value: stepGradient ? stepGradient.flow : 'classic',
                options: GRADIENT_FLOW_OPTIONS,
                onChange: (value) => updateStep(index, { gradient: value === 'classic' ? null : { middleStops: stepGradient?.middleStops ?? DEFAULT_GRADIENT_MIDDLE_STOPS, angle: stepGradient?.angle ?? 100, flow: value } }),
              }),
            ) : null,
            stepGradient && fillOf(step) === 'gradient' ? h('div', { className: 'vm-quick-field' },
              h('span', { className: 'vm-quick-label' }, '中间色标数'),
              h('input', {
                type: 'number', className: 'vm-input vm-quick-input', min: 0, max: MAX_GRADIENT_MIDDLE_STOPS, step: 1,
                'aria-label': `快捷设置第 ${index + 1} 档中间色标数`, value: stepGradient.middleStops,
                onChange: (event) => {
                  const raw = Number(event.target.value)
                  if (!Number.isFinite(raw)) return
                  updateStep(index, { gradient: { ...stepGradient, middleStops: Math.max(0, Math.min(MAX_GRADIENT_MIDDLE_STOPS, Math.round(raw))) } })
                },
              }),
            ) : null,
          ),
          h('div', { className: 'vm-quick-palette-row' },
            h('span', { className: 'vm-quick-label' }, '配色'),
            COLOR_PALETTES.map((palette) => h('button', {
              key: palette.name, type: 'button', className: 'vm-palette-chip vm-palette-chip-sm',
              title: `${palette.name}：主色 ${palette.color} / 特效色 ${palette.effect}`,
              'aria-label': `快捷配色 ${palette.name}`,
              onClick: () => updateStep(index, { color: palette.color, flowColor: palette.effect }),
            },
              h('span', { className: 'vm-palette-swatch', style: { background: `linear-gradient(90deg, ${palette.color}, ${palette.effect})` } }),
              h('span', null, palette.name),
            )),
          ),
          h('div', { className: 'vm-quick-sliders' },
            h('label', { className: 'vm-quick-color-field' },
              h('span', { className: 'vm-quick-label' }, '主色'),
              h('input', {
                type: 'color', className: 'vm-color-pick vm-quick-color', 'aria-label': `快捷设置第 ${index + 1} 档主色`,
                value: color, onChange: (event) => updateStep(index, { color: event.target.value }),
              }),
              h('span', { className: 'vm-quick-hex' }, color),
            ),
            h('label', { className: 'vm-quick-color-field' },
              h('span', { className: 'vm-quick-label' }, '特效色'),
              h('input', {
                type: 'color', className: 'vm-color-pick vm-quick-color', 'aria-label': `快捷设置第 ${index + 1} 档特效颜色`,
                value: fxColor, onChange: (event) => updateStep(index, { flowColor: event.target.value }),
              }),
              h('span', { className: 'vm-quick-hex' }, fxColor),
            ),
            h('label', { className: 'vm-quick-slider' },
              h('span', { className: 'vm-quick-label' }, '速度'),
              h('input', {
                type: 'range', className: 'vm-quick-range', min: 0.2, max: 3, step: 0.1, value: speed,
                'aria-label': `快捷设置第 ${index + 1} 档速度`,
                onChange: (event) => updateStep(index, { particleSpeed: Number(event.target.value) }),
              }),
              h('span', { className: 'vm-quick-value' }, `${speed.toFixed(1)}×`),
            ),
            h('label', { className: 'vm-quick-slider' },
              h('span', { className: 'vm-quick-label' }, '强度'),
              h('input', {
                type: 'range', className: 'vm-quick-range', min: 0.2, max: 2, step: 0.1, value: strength,
                'aria-label': `快捷设置第 ${index + 1} 档强度`,
                onChange: (event) => updateStep(index, { intensity: Number(event.target.value) }),
              }),
              h('span', { className: 'vm-quick-value' }, strength.toFixed(1)),
            ),
          ),
          h('div', { className: 'vm-quick-footer' },
            h('span', { className: 'vm-note' }, effect === 'none'
              ? '当前只显示底色（渐变底光或纯色）'
              : '专属参数和完整细节可进入详细设置'),
            h('span', { className: 'vm-quick-actions' },
              h('button', {
                type: 'button', className: 'vm-btn vm-btn-sm',
                onClick: () => { setDetailGear(index); setPreviewStep(index); setSettingsTab('detail'); setQuickGear(null) },
              }, '打开完整详细设置'),
              h('button', { type: 'button', className: 'vm-btn vm-btn-sm', onClick: () => setQuickGear(null) }, '收起'),
            ),
          ),
        )
      }

      const generalColumn = h(React.Fragment, null,
        modelRow,
        h('section', { className: 'vm-settings-block' },
          h('div', { className: 'vm-field-label' }, '默认显示名'),
          h(RichEditor, {
            value: draft.displayName, onChange: (value) => patchDraft({ displayName: value }),
            placeholder: '留空则沿用 DSH 原生模型名', ariaLabel: '默认显示名',
          }),
          h('label', { className: 'vm-check' },
            h('input', { type: 'checkbox', checked: draft.injectIdentity !== false, onChange: (event) => patchDraft({ injectIdentity: event.target.checked }) }),
            h('span', null, '身份注入（系统提示里的模型名也使用它）'),
          ),
        ),
        templateBlock,
        h('section', { className: 'vm-settings-block' },
          h('div', { className: 'vm-card-head' },
            h('div', { className: 'vm-field-label' }, '推理档位'),
            h('div', { className: 'vm-row vm-wrap' },
              h('label', { className: 'vm-inline-label' }, '档位数'),
              h('input', {
                type: 'number', min: MIN_STEPS, max: MAX_STEPS, className: 'vm-input vm-input-num',
                value: steps.length || MIN_STEPS, onChange: (event) => changeCount(event.target.value),
              }),
              h('button', { type: 'button', className: 'vm-btn vm-btn-sm', onClick: evenize }, '均匀映射'),
            ),
          ),
          efforts.length === 0 ? h('div', { className: 'vm-note' }, '当前实际模型没有提供推理档位；仍可保留显示名。')
            : h('div', { className: 'vm-step-summary-list' },
              steps.map((step, index) => {
                const effect = effectOf(step)
                const color = normalizeHex6(step.color) || '#8b7cff'
                const effectText = effect === 'none' ? '无特效' : `${EFFECT_LABELS[effect] || effect} · ${Number(step.particleSpeed || 1).toFixed(1)}× / 强度 ${Number(step.intensity ?? 1).toFixed(1)}`
                const fillText = fillOf(step) === 'solid' ? '纯色底' : '渐变底'
                const open = quickGear === index
                const toggleQuick = () => {
                  setPreviewStep(index)
                  setQuickGear(open ? null : index)
                }
                return h('div', {
                  key: index,
                  className: `vm-step-summary-item${open ? ' vm-step-summary-item-open' : ''}`,
                },
                  h('div', {
                    className: `vm-step-summary${index === previewIndex && !previewTemplate ? ' vm-step-summary-active' : ''}${open ? ' vm-step-summary-current' : ''}`,
                  },
                    h('span', { className: 'vm-step-index' }, index + 1),
                    h('span', { className: 'vm-step-summary-dot', style: { background: color, boxShadow: `0 0 0 2px color-mix(in srgb, ${color} 25%, transparent)` } }),
                    h('button', {
                      type: 'button', className: 'vm-step-summary-main', 'aria-expanded': open,
                      onClick: toggleQuick,
                    },
                      h('span', { className: 'vm-step-summary-name' }, step.label || `档位 ${index + 1}`),
                      h('span', { className: 'vm-step-summary-meta' }, `${effortName(step.mapsTo)} · ${effectText} · ${fillText}`),
                    ),
                    h('button', {
                      type: 'button', className: 'vm-btn vm-btn-sm',
                      'aria-label': open ? `收起第 ${index + 1} 档快捷设置` : `调整第 ${index + 1} 档`,
                      onClick: toggleQuick,
                    }, open ? '收起' : '调整'),
                  ),
                  open ? renderQuickEditor(index) : null,
                )
              }),
            ),
        ),
        h('div', { className: 'vm-settings-actions vm-general-actions' },
          h('button', { type: 'button', className: 'vm-btn', disabled: busy, onClick: reset }, '恢复此模型默认'),
          h('span', { className: 'vm-note' }, '只重置草稿并标记未保存，点「保存总设置」后生效；可用撤销反悔'),
        ),
        h('div', { className: 'vm-settings-block vm-immersive-row' },
          h('label', { className: 'vm-check' },
            h('input', { type: 'checkbox', checked: st.config?.immersive === true, disabled: busy, onChange: (event) => { void toggleImmersive(event.target.checked) } }),
            h('span', { className: 'vm-immersive-label' }, '沉浸模式'),
          ),
          h('span', { className: 'vm-note' }, '用输入框右侧的 Vivace 模型卡片替换原生入口（勾选立即生效）'),
        ),
      )

      const detailMain = detailStep ? h(React.Fragment, null,
        h('div', { className: 'vm-detail-gear-tabs', role: 'tablist', 'aria-label': '选择要调整的档位' },
          steps.map((step, index) => h('button', {
            key: index, type: 'button', role: 'tab', 'aria-selected': index === safeDetailGear,
            className: `vm-detail-gear-tab${index === safeDetailGear ? ' vm-detail-gear-tab-active' : ''}`,
            onClick: () => { setDetailGear(index); setPreviewStep(index) },
          },
            h('span', { className: 'vm-detail-gear-dot', style: { background: normalizeHex6(step.color) || '#8b7cff' } }),
            `${index + 1} ${step.label || `档位 ${index + 1}`}`,
          )),
        ),
        h('div', { className: 'vm-detail-model-note' },
          h('span', { className: 'vm-pane-label' }, `第 ${safeDetailGear + 1} 档详细参数`),
          h('span', { className: 'vm-note' }, '改动进入总设置草稿，点右上角「保存总设置」后对所有会话生效'),
        ),
        h('section', { className: 'vm-detail-section' },
          h('h3', { className: 'vm-detail-title' }, '基础'),
          h('div', { className: 'vm-detail-grid' },
            h('label', { className: 'vm-detail-field' },
              h('span', { className: 'vm-detail-label' }, '名称'),
              h('input', {
                className: 'vm-input', value: detailStep.label, maxLength: 24,
                'aria-label': '档位名称', placeholder: `档位 ${safeDetailGear + 1}`,
                onChange: (event) => updateStep(safeDetailGear, { label: event.target.value }),
              }),
            ),
            h('label', { className: 'vm-detail-field' },
              h('span', { className: 'vm-detail-label' }, '真实推理映射'),
              h(SelectBox, {
                className: 'vm-detail-map', ariaLabel: '档位映射', value: detailStep.mapsTo || '',
                options: [{ value: '', label: '未映射' }, ...efforts.map((effort) => ({ value: effort.id, label: effort.name || effort.id }))],
                onChange: (value) => updateStep(safeDetailGear, { mapsTo: value || null }),
              }),
            ),
          ),
        ),
        h('section', { className: 'vm-detail-section' },
          h('h3', { className: 'vm-detail-title' }, '外观与特效'),
          h('div', { className: 'vm-detail-subhead' }, '配色对（同时设置主色和特效色）'),
          h('div', { className: 'vm-detail-palettes' },
            COLOR_PALETTES.map((palette) => h('button', {
              key: palette.name, type: 'button', className: 'vm-palette-chip',
              title: `${palette.name}：主色 ${palette.color} / 特效色 ${palette.effect}`,
              onClick: () => updateStep(safeDetailGear, { color: palette.color, flowColor: palette.effect }),
            },
              h('span', { className: 'vm-palette-swatch', style: { background: `linear-gradient(90deg, ${palette.color}, ${palette.effect})` } }),
              h('span', null, palette.name),
            )),
          ),
          h('div', { className: 'vm-detail-colors' },
            h('label', { className: 'vm-detail-color-field' },
              h('span', { className: 'vm-detail-label' }, '主色'),
              h('input', {
                type: 'color', className: 'vm-color-pick vm-detail-color-pick', 'aria-label': '档位主色',
                value: normalizeHex6(detailStep.color) || '#8b7cff',
                onChange: (event) => updateStep(safeDetailGear, { color: event.target.value }),
              }),
              h('span', { className: 'vm-detail-hex' }, normalizeHex6(detailStep.color) || '#8b7cff'),
            ),
            h('label', { className: 'vm-detail-color-field' },
              h('span', { className: 'vm-detail-label' }, '特效色'),
              h('input', {
                type: 'color', className: 'vm-color-pick vm-detail-color-pick', 'aria-label': '档位特效颜色',
                value: normalizeHex6(detailStep.flowColor) || normalizeHex6(detailStep.color) || '#b69cff',
                onChange: (event) => updateStep(safeDetailGear, { flowColor: event.target.value }),
              }),
              h('span', { className: 'vm-detail-hex' }, normalizeHex6(detailStep.flowColor) || normalizeHex6(detailStep.color) || '#b69cff'),
            ),
          ),
          h('div', { className: 'vm-detail-field' },
            h('span', { className: 'vm-detail-label' }, '底色'),
            h(SelectBox, {
              className: 'vm-detail-fill-select', ariaLabel: '档位底色', value: fillOf(detailStep),
              options: [
                { value: 'gradient', label: '渐变底光' },
                { value: 'solid', label: '纯色' },
              ],
              onChange: (value) => updateStep(safeDetailGear, { fill: value }),
            }),
            h('div', { className: 'vm-detail-desc' }, fillOf(detailStep) === 'solid'
              ? '纯色：整条填充使用主色，不叠渐变和流动底光；仍可叠加动态特效。'
              : detailGradient
                ? '渐变底光：当前使用根据主色与特效色自动生成的多段色标（见下方“渐变流动”与“中间色标数”）。'
                : '渐变底光：经典双色流动（原有主色→亮色→特效色循环公式）；可在下方“渐变流动”切换为自动多色标。'),
          ),
          fillOf(detailStep) === 'gradient' ? h('div', { className: 'vm-detail-field' },
            h('span', { className: 'vm-detail-label' }, '渐变流动'),
            h(SelectBox, {
              className: 'vm-detail-gradient-flow', ariaLabel: '档位渐变流动方式',
              value: detailGradient ? detailGradient.flow : 'classic',
              options: GRADIENT_FLOW_OPTIONS,
              onChange: (value) => updateStep(safeDetailGear, { gradient: value === 'classic' ? null : { middleStops: detailGradient?.middleStops ?? DEFAULT_GRADIENT_MIDDLE_STOPS, angle: detailGradient?.angle ?? 100, flow: value } }),
            }),
            h('div', { className: 'vm-detail-desc' }, !detailGradient
              ? '经典双色：保持原来的双色循环流动；选“镜像流动”或“光波流动”后，会根据主色与特效色自动生成多段色标渐变。'
              : detailGradient.flow === 'sheen'
                ? '光波流动：底色固定为自动生成的色标坡道（主色→中间色标→特效色），一条柔和高光沿轨道扫过；星点照常动。'
                : '镜像流动：自动生成的色标坡道正向与镜像折返拼成一条 200% 宽的循环色带，背景平移时无缝流动、不跳色。'),
          ) : null,
          detailGradient && fillOf(detailStep) === 'gradient' ? h('div', { className: 'vm-detail-slider-row vm-detail-gradient-stops' },
            h('span', { className: 'vm-detail-label' }, '中间色标数'),
            h('input', {
              type: 'range', className: 'vm-detail-range', min: 0, max: MAX_GRADIENT_MIDDLE_STOPS, step: 1,
              'aria-label': '档位渐变中间色标数', value: detailGradient.middleStops,
              onChange: (event) => updateStep(safeDetailGear, { gradient: { ...detailGradient, middleStops: Number(event.target.value) } }),
            }),
            h('span', { className: 'vm-detail-value' }, `${detailGradient.middleStops}`),
          ) : null,
          detailGradient && fillOf(detailStep) === 'gradient' ? h('div', { className: 'vm-detail-field' },
            h('div', { className: 'vm-detail-desc' }, `自动色标：共 ${detailGradient.middleStops + 2} 个（主色 + ${detailGradient.middleStops} 个中间色标 + 特效色），相邻色标等距、在 OKLab 感知均匀空间插值；改主色或特效色会实时重新生成。`),
          ) : null,
          h('div', { className: 'vm-detail-field vm-detail-style-field' },
            h('span', { className: 'vm-detail-label' }, '特效样式'),
            h(SelectBox, {
              className: 'vm-detail-style-select', ariaLabel: '档位特效样式', value: detailEffect,
              options: EFFECT_OPTIONS,
              onChange: (value) => updateStep(safeDetailGear, { effect: value }),
            }),
            h('div', { className: 'vm-detail-desc' }, EFFECT_DESCRIPTIONS[detailEffect] || ''),
          ),
          h('div', { className: 'vm-detail-slider-row' },
            h('span', { className: 'vm-detail-label' }, '速度'),
            h('input', {
              type: 'range', className: 'vm-detail-range', min: 0.2, max: 3, step: 0.1,
              'aria-label': '档位特效速度', value: clampNumber(detailStep.particleSpeed ?? 1, 0.2, 3),
              onChange: (event) => updateStep(safeDetailGear, { particleSpeed: Number(event.target.value) }),
            }),
            h('span', { className: 'vm-detail-value' }, `${clampNumber(detailStep.particleSpeed ?? 1, 0.2, 3).toFixed(1)}×`),
          ),
          h('div', { className: 'vm-detail-slider-row' },
            h('span', { className: 'vm-detail-label' }, '强度'),
            h('input', {
              type: 'range', className: 'vm-detail-range', min: 0.2, max: 2, step: 0.1,
              'aria-label': '档位特效强度', value: clampNumber(detailStep.intensity ?? 1, 0.2, 2),
              onChange: (event) => updateStep(safeDetailGear, { intensity: Number(event.target.value) }),
            }),
            h('span', { className: 'vm-detail-value' }, clampNumber(detailStep.intensity ?? 1, 0.2, 2).toFixed(1)),
          ),
        ),
        h('section', { className: 'vm-detail-section' },
          h('div', { className: 'vm-detail-subhead-row' },
            h('h3', { className: 'vm-detail-title' }, '专属参数'),
            h('span', { className: 'vm-note' }, EFFECT_LABELS[detailEffect] || '无特效'),
          ),
          paramDefs.length === 0
            ? h('div', { className: 'vm-detail-empty-param' }, '这个样式没有额外专属参数，只用上面的主色、特效色、速度和强度。')
            : h('div', { className: 'vm-detail-params' },
              paramDefs.map((def) => {
                const value = Number.isFinite(detailParams[def.key]) ? detailParams[def.key] : def.default
                return h('label', { key: def.key, className: 'vm-detail-param' },
                  h('span', { className: 'vm-detail-param-head' },
                    h('span', null, def.label),
                    h('span', { className: 'vm-detail-value' }, formatEffectParamValue(def, value)),
                  ),
                  h('input', {
                    type: 'range', className: 'vm-detail-range', min: def.min, max: def.max, step: def.step, value,
                    'aria-label': `${EFFECT_LABELS[detailEffect] || ''} ${def.label}`,
                    onChange: (event) => updateStep(safeDetailGear, { params: { [def.key]: Number(event.target.value) } }),
                  }),
                )
              }),
            ),
        ),
        h('div', { className: 'vm-detail-actions' },
          h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => { setCopiedLook(lookOf(detailStep)); setNotice(`已复制第 ${safeDetailGear + 1} 档外观（未保存）`) },
          }, '复制本档外观'),
          copiedLook ? h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => applyLookToStep(safeDetailGear, copiedLook),
          }, '粘贴外观到本档') : null,
          copiedLook ? h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => applyLookToAll(copiedLook),
          }, '应用到全部其它档') : null,
          h('button', {
            type: 'button', className: 'vm-btn vm-btn-sm',
            onClick: () => resetStepAppearance(safeDetailGear),
          }, '恢复本档默认外观'),
        ),
      ) : h('div', { className: 'vm-note' }, '当前模型没有可调整的档位。')

      const previewPanelNode = h('div', { className: 'vm-preview-panel' },
        h('div', { className: 'vm-preview-head' },
          h('div', { className: 'vm-preview-title-row' },
            h('span', { className: 'vm-field-label' }, '实时预览'),
            previewTemplate ? h('span', { className: 'vm-preview-badge' }, '模板预览') : null,
          ),
          h('span', { className: 'vm-note' }, previewTemplate
            ? `正在预览「${previewTemplate.name}」，点「应用」才会写入草稿`
            : '拖动只切预览档，不改任何设置'),
        ),
        previewTemplate ? h('div', { className: 'vm-preview-template-bar' },
          h('span', { className: 'vm-preview-template-name' }, previewTemplate.name),
          h('button', { type: 'button', className: 'vm-btn vm-btn-sm', onClick: () => { setPreviewTemplateId(''); setPreviewStep(safeDetailGear) } }, '返回草稿预览'),
        ) : null,
        previewActive
          ? h(React.Fragment, null,
            h('div', { className: 'vm-preview-stage-wrap' },
              h(GearStage, { active: previewActive }),
              h('div', { className: 'vm-preview-model-name' }, `${previewActive.label || ''} · ${EFFECT_LABELS[effectOf(previewActive)] || '无特效'}`),
            ),
            h(GearTrack, {
              gears: { steps: previewSteps }, index: previewIndex,
              onChange: (index) => setPreviewStep(index), onPreview: setPreviewStep,
              disabled: false, ariaLabel: '档位效果预览',
            }),
            h('div', { className: 'vm-preview-steps' }, previewSteps.map((step, index) => h('button', {
              key: index, type: 'button',
              className: `vm-preview-step${index === previewIndex ? ' vm-preview-step-active' : ''}`,
              style: index === previewIndex ? { color: stageTextColor(step.color) } : undefined,
              onClick: () => setPreviewStep(index),
            },
              h('span', { className: 'vm-preview-dot', style: { background: step.color } }),
              h('span', { className: 'vm-preview-step-name' }, step.label),
              effectOf(step) !== 'none' ? h('span', { className: 'vm-preview-flow' }, EFFECT_LABELS[effectOf(step)] || effectOf(step)) : null,
            ))),
          )
          : h('div', { className: 'vm-note' }, '当前模型没有可用的推理档位。'),
      )
      const previewColumn = h('aside', { className: 'vm-settings-side' }, previewPanelNode)
      const previewDock = dock && typeof document !== 'undefined' && ReactDOM && typeof ReactDOM.createPortal === 'function'
        ? ReactDOM.createPortal(h('div', {
          className: 'vm-preview-dock',
          style: { left: `${dock.left}px`, top: `${dock.top}px`, width: `${dock.width}px`, maxHeight: `${dock.maxHeight}px`, zIndex: dock.zIndex },
        }, previewPanelNode), document.body)
        : null

      const mainContent = h('div', { className: 'vm-settings-main' },
        h('header', { className: 'vm-page-head' },
          h('h2', { className: 'vm-title' }, '模型显示与档位'),
          h('span', { className: 'vm-subtitle' }, settingsTab === 'general' ? '常规设置' : '详细参数'),
        ),
        topbar,
        notice ? h('div', { className: 'vm-notice vm-settings-notice' }, notice) : null,
        settingsTab === 'general' ? generalColumn : detailMain,
      )

      return h('div', { ref: rootRef, className: 'vm-page vm-settings-page' },
        h('div', { className: dock ? 'vm-settings-single' : 'vm-settings-layout' },
          mainContent,
          dock ? null : previewColumn,
        ),
        previewDock,
      )
    }
    function MascherataImmersiveTrigger({ app, locked, disabled, reportFailure }) {
      const st = useSyncExternalStore(app.subscribe, app.getSnapshot)
      const hostLocked = Boolean(locked) || Boolean(disabled)
      const sessionId = st.sessionId
      const dirSnap = useDirectory(app, sessionId)
      const [open, setOpen] = useState(false)
      const [modelOpen, setModelOpen] = useState(false)
      const [picking, setPicking] = useState(false)
      const [pos, setPos] = useState(null)
      const [error, setError] = useState('')
      const [query, setQuery] = useState('')
      const [activeIndex, setActiveIndex] = useState(0)
      const [menuMaxHeight, setMenuMaxHeight] = useState(340)
      const [previewIndex, setPreviewIndex] = useState(null)
      const buttonRef = useRef(null)
      const popRef = useRef(null)
      const menuRef = useRef(null)
      const searchRef = useRef(null)
      const current = dirSnap.current
      const { key, info } = modelInfoFor(app, dirSnap, st, current)
      const resolved = resolveLocal(st.config, st.session?.overrides, key)
      const override = st.session?.overrides?.[key] || {}
      const efforts = info?.model?.reasoning?.efforts || []
      const effortsSig = efforts.map((effort) => `${effort.id}:${effort.name || ''}`).join('|')
      const baseGears = useMemo(() => resolved.gears || defaultGearProfile(efforts), [resolved.gears, effortsSig])
      const gears = useMemo(() => applyEffectOverrides(baseGears, override.effects || {}), [baseGears, override.effects])
      const effective = current?.reasoningEffort ?? info?.model?.reasoning?.defaultEffort
      const selection = useGearSelection(app, current, sessionId ? app.vivace.model.directory(sessionId) : null, resolved, gears, effective, hostLocked || !st.sessionLoaded, reportFailure)
      const [draftName, setDraftName] = useState(resolved.displayName)
      const [notice, setNotice] = useState('')
      const [editOpen, setEditOpen] = useState(false)
      const [editTab, setEditTab] = useState('name')
      const [saveState, setSaveState] = useState('idle')
      const saveSeqRef = useRef(0)
      useEffect(() => { setPreviewIndex(null) }, [sessionId, key])
      useEffect(() => {
        setDraftName(Object.prototype.hasOwnProperty.call(override, 'displayName') ? override.displayName : resolved.displayName)
        setNotice('')
      }, [sessionId, key, override.displayName, resolved.displayName])
      useEffect(() => {
        saveSeqRef.current += 1
        setEditOpen(false); setEditTab('name'); setNotice(''); setSaveState('idle')
      }, [sessionId, key])

      useEffect(() => {
        if (!open) { setModelOpen(false); setEditOpen(false); return undefined }
        if (typeof document === 'undefined') return undefined
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          if (modelOpen) setModelOpen(false)
          else setOpen(false)
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
      }, [open, modelOpen])
      useEffect(() => {
        if (!open || typeof document === 'undefined') return undefined
        const closeOutside = (event) => {
          if (popRef.current?.contains?.(event.target) || buttonRef.current?.contains?.(event.target)) return
          setOpen(false)
          setModelOpen(false)
          setEditOpen(false)
        }
        document.addEventListener('pointerdown', closeOutside, true)
        document.addEventListener('mousedown', closeOutside, true)
        return () => {
          document.removeEventListener('pointerdown', closeOutside, true)
          document.removeEventListener('mousedown', closeOutside, true)
        }
      }, [open])
      useEffect(() => {
        if (!modelOpen) return undefined
        const timer = setTimeout(() => {
          try {
            if (searchRef.current) searchRef.current.focus()
            else menuRef.current?.focus?.()
          } catch { /* focus best effort */ }
        }, 0)
        return () => clearTimeout(timer)
      }, [modelOpen])

      if (!st.config?.immersive || !sessionId || !current || !info) return null
      const shownIndex = previewIndex === null ? selection.selectedIndex : Math.max(0, Math.min((gears?.steps?.length || 1) - 1, previewIndex))
      const activeStep = gears?.steps?.[shownIndex] || null
      const displayName = resolved.displayName || info.model.name
      const nameLength = Array.from(plainOf(displayName)).length
      const nameSizeClass = nameLength > 26 ? ' vm-center-name-xlong' : nameLength > 18 ? ' vm-center-name-long' : ''
      const hasNameOverride = Object.prototype.hasOwnProperty.call(override, 'displayName')
      const identityValue = typeof override.injectIdentity === 'boolean' ? (override.injectIdentity ? 'on' : 'off') : 'inherit'
      const groups = dirSnap.groups?.length ? dirSnap.groups : st.catalog
      const choices = (groups || []).flatMap((group) => (group.models || []).map((model) => ({
        key: `${group.id}/${model.id}`, providerId: group.id, providerName: group.name, modelId: model.id, modelName: model.name,
        active: current.provider === group.id && current.model === model.id,
      })))
      const normalizedQuery = query.trim().toLowerCase()
      const filteredChoices = normalizedQuery
        ? choices.filter((choice) => `${choice.providerName} ${choice.modelName} ${choice.modelId}`.toLowerCase().includes(normalizedQuery))
        : choices
      const hasSearch = choices.length > 4
      const highlight = filteredChoices.length === 0 ? 0 : Math.min(activeIndex, filteredChoices.length - 1)
      const openPicker = () => {
        try {
          const rect = buttonRef.current?.getBoundingClientRect()
          if (rect) setPos({ right: Math.max(12, window.innerWidth - rect.right), bottom: Math.max(12, window.innerHeight - rect.top + 8) })
        } catch { /* fixed fallback */ }
        setError('')
        setModelOpen(false)
        setEditOpen(false)
        setOpen(true)
      }
      const toggleModelMenu = () => {
        if (picking || hostLocked) return
        if (!modelOpen) {
          const currentChoice = choices.findIndex((choice) => choice.active)
          setActiveIndex(currentChoice >= 0 ? currentChoice : 0)
          setQuery('')
          setEditOpen(false)
          try {
            const rect = popRef.current?.getBoundingClientRect()
            const space = rect ? rect.top - 10 : window.innerHeight * 0.5
            setMenuMaxHeight(Math.max(160, Math.min(380, Math.floor(space))))
          } catch { setMenuMaxHeight(340) }
        }
        setModelOpen(!modelOpen)
      }
      const commitStep = async (nextIndex) => {
        if (hostLocked || !st.sessionLoaded) return
        setPreviewIndex(nextIndex)
        try { await selection.selectStep(nextIndex) } finally { setPreviewIndex(null) }
      }
      const resetDefault = () => {
        if (!gears || selection.busy || hostLocked || !st.sessionLoaded) return
        const target = defaultStepIndex(gears, effective, info.model.reasoning?.defaultEffort)
        void commitStep(target)
      }
      const toggleEditSession = () => {
        if (!st.sessionLoaded) return
        setModelOpen(false)
        setNotice('')
        setEditOpen((value) => !value)
      }
      const autoSaveOverride = (patch) => {
        const seq = saveSeqRef.current + 1
        saveSeqRef.current = seq
        setNotice('')
        setSaveState('saving')
        void Promise.resolve(app.updateOverride(key, patch, { defer: 180 })).then(
          () => { if (saveSeqRef.current === seq) setSaveState('saved') },
          (err) => { if (saveSeqRef.current === seq) { setSaveState('error'); setNotice(String(err?.message || err)) } },
        )
      }
      const changeName = (value) => {
        setDraftName(value)
        autoSaveOverride({ displayName: value })
      }
      const changeIdentity = (value) => {
        autoSaveOverride({ injectIdentity: value === 'inherit' ? null : value === 'on' })
      }
      const pickModel = async (providerId, modelId) => {
        if (hostLocked) return
        setError('')
        setPicking(true)
        try {
          const dir = app.vivace.model.directory(sessionId)
          const result = await dir?.select({ provider: providerId, model: modelId })
          if (result && result.ok === false) {
            setError(result.error?.message || '切换模型失败')
          } else {
            setModelOpen(false)
          }
        } catch (err) {
          setError(String(err?.message || err))
        } finally {
          setPicking(false)
        }
      }
      const chooseModel = (choice) => {
        if (!choice || picking || hostLocked) return
        void pickModel(choice.providerId, choice.modelId)
      }
      const onMenuKeyDown = (event) => {
        if (event.isComposing || event.keyCode === 229) return
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          if (filteredChoices.length > 0) setActiveIndex((highlight + 1) % filteredChoices.length)
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          if (filteredChoices.length > 0) setActiveIndex((highlight - 1 + filteredChoices.length) % filteredChoices.length)
        } else if (event.key === 'Enter') {
          event.preventDefault()
          if (filteredChoices.length > 0) chooseModel(filteredChoices[highlight])
        } else if (event.key === 'Tab') {
          event.preventDefault()
          setModelOpen(false)
        } else if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          setModelOpen(false)
        }
      }
      return h('div', { className: 'vm-immersive-wrap' },
        h('button', {
          ref: buttonRef, type: 'button', className: 'vm-immersive-trigger', 'aria-haspopup': 'dialog', 'aria-expanded': open,
          onClick: () => { if (open) setOpen(false); else openPicker() },
        },
          h('span', { className: 'vm-immersive-name' }, h(RichText, { text: displayName })),
          activeStep ? h('span', { className: 'vm-immersive-gear', style: { color: stageTextColor(activeStep.color) } }, `· ${activeStep.label}`) : null,
        ),
        open && ReactDOM && typeof ReactDOM.createPortal === 'function' && typeof document !== 'undefined'
          ? ReactDOM.createPortal(h(React.Fragment, null,
            h('div', { className: 'vm-pop-backdrop', onClick: () => { setOpen(false); setModelOpen(false); setEditOpen(false) } }),
            h('div', {
              ref: popRef, className: 'vm-popover', role: 'dialog', 'aria-label': 'Vivace 模型与档位',
              style: pos ? { right: pos.right, bottom: pos.bottom } : { right: 24, bottom: 96 },
            },
              modelOpen ? h('div', {
                ref: menuRef, className: 'vm-model-menu', role: 'listbox', 'aria-label': '选择模型', tabIndex: -1,
                style: { maxHeight: `${menuMaxHeight}px` }, onKeyDown: onMenuKeyDown,
              },
                h('div', { className: 'vm-model-menu-head' }, '选择模型'),
                hasSearch ? h('div', { className: 'vm-model-search-row' },
                  h('input', {
                    ref: searchRef, type: 'search', className: 'vm-model-search', placeholder: '搜索模型…',
                    'aria-label': '搜索模型', value: query, disabled: picking,
                    onChange: (event) => { setQuery(event.target.value); setActiveIndex(0) },
                  }),
                ) : null,
                h('div', { className: 'vm-model-menu-list' },
                  filteredChoices.length === 0
                    ? h('div', { className: 'vm-model-menu-empty' }, '没有匹配的模型')
                    : filteredChoices.map((choice, index) => {
                      const previous = filteredChoices[index - 1]
                      const newGroup = !previous || previous.providerId !== choice.providerId
                      return h(React.Fragment, { key: choice.key },
                        newGroup ? h('div', { className: 'vm-model-group-title' }, choice.providerName) : null,
                        h('button', {
                          type: 'button', role: 'option', 'aria-selected': choice.active, disabled: picking,
                          className: `vm-model-item${choice.active ? ' vm-model-item-active' : ''}${index === highlight ? ' vm-model-item-hl' : ''}`,
                          onMouseMove: () => { if (index !== highlight) setActiveIndex(index) },
                          onClick: () => chooseModel(choice),
                        },
                          h('span', { className: 'vm-model-item-name' }, choice.modelName),
                          choice.active ? h('span', { className: 'vm-check-mark', 'aria-hidden': 'true' }, '✓') : null,
                        ),
                      )
                    }),
                ),
              ) : null,
              h('div', { className: 'vm-card-top' },
                h('button', {
                  type: 'button', className: 'vm-corner-btn', 'data-tip': editOpen ? '收起本会话编辑' : '编辑本会话',
                  'aria-label': editOpen ? '收起本会话编辑' : '编辑本会话显示名与身份注入', 'aria-expanded': editOpen,
                  disabled: !st.sessionLoaded,
                  onMouseDown: (event) => event.preventDefault(), onClick: toggleEditSession,
                }, h(MusicGlyph, { size: 18 })),
                h('button', {
                  type: 'button', className: `vm-center-btn${nameSizeClass ? ' vm-center-btn-long' : ''}`, 'aria-haspopup': 'listbox', 'aria-expanded': modelOpen,
                  title: `${info.provider.name} / ${info.model.name}`,
                  onClick: toggleModelMenu,
                },
                  h(GearStage, { active: activeStep }),
                  h('span', { className: `vm-center-model${nameSizeClass}` },
                    h('span', { className: 'vm-model-switch-name' }, h(RichText, { text: displayName })),
                  ),
                ),
                h('button', {
                  type: 'button', className: 'vm-corner-btn', 'data-tip': '重置为默认', 'aria-label': '恢复默认档位',
                  disabled: selection.busy || hostLocked || !st.sessionLoaded || !gears,
                  onMouseDown: (event) => event.preventDefault(), onClick: resetDefault,
                }, h(ResetIcon)),
              ),
              !st.sessionLoaded
                ? h('div', { className: 'vm-note vm-pop-note' },
                  st.loading ? '正在读取当前会话…' : `读取当前会话失败：${st.error || '未知错误'}`,
                  st.loading ? null : h('button', {
                    type: 'button', className: 'vm-btn vm-btn-sm',
                    onClick: () => { void app.loadState(sessionId) },
                  }, '重试'))
                : gears ? h(GearTrack, {
                  gears, index: shownIndex,
                  onPreview: setPreviewIndex,
                  onChange: (index) => { void commitStep(index) }, disabled: selection.busy || hostLocked,
                }) : h('div', { className: 'vm-note vm-pop-note' }, '此模型没有推理档位。'),
              selection.error || error ? h('div', { className: 'vm-error' }, selection.error || error) : null,
              editOpen ? h('div', { className: 'vm-pane-edit' },
                h('div', { className: 'vm-edit-tabs', role: 'tablist', 'aria-label': '本会话编辑内容' },
                  h('button', {
                    type: 'button', role: 'tab', 'aria-selected': editTab === 'name',
                    className: `vm-edit-tab${editTab === 'name' ? ' vm-edit-tab-active' : ''}`,
                    onClick: () => setEditTab('name'),
                  }, '显示名 / 身份'),
                  h('button', {
                    type: 'button', role: 'tab', 'aria-selected': editTab === 'effects',
                    className: `vm-edit-tab${editTab === 'effects' ? ' vm-edit-tab-active' : ''}`,
                    onClick: () => setEditTab('effects'),
                  }, '当前档位特效'),
                ),
                editTab === 'name' ? h(React.Fragment, null,
                  h('div', { className: 'vm-field-label' }, '本会话显示名', hasNameOverride ? h('span', { className: 'vm-inline-badge' }, '本会话已改') : null),
                  h(RichEditor, { value: draftName, onChange: changeName, placeholder: '例如 GPT-114 Astra…' }),
                  h('div', { className: 'vm-row vm-wrap' },
                    h('button', {
                      type: 'button', className: 'vm-btn vm-btn-sm', disabled: !hasNameOverride,
                      onClick: () => { setDraftName(''); autoSaveOverride({ displayName: null }) },
                    }, hasNameOverride ? '清除显示名改动' : '已使用总设置'),
                    h('span', { className: `vm-effect-hint${saveState === 'error' ? ' vm-effect-hint-error' : ''}` },
                      saveState === 'saving' ? '保存中…' : saveState === 'saved' ? '已保存到本会话' : saveState === 'error' ? '保存失败，请重试' : '输入即自动保存到本会话'),
                  ),
                  h('div', { className: 'vm-row vm-identity-row' },
                    h('span', { className: 'vm-pane-label' }, '身份注入'),
                    h(SelectBox, {
                      className: 'vm-identity-select', ariaLabel: '本会话身份注入', value: identityValue, up: true,
                      options: [
                        { value: 'inherit', label: '跟随总设置' },
                        { value: 'on', label: '开启' },
                        { value: 'off', label: '关闭' },
                      ],
                      onChange: changeIdentity,
                    }),
                  ),
                ) : h(SessionEffectEditor, {
                  app, modelKey: key, override, gears, selectedIndex: selection.selectedIndex,
                }),
              ) : null,
              notice ? h('div', { className: 'vm-notice vm-pop-notice' }, notice) : null,
            ),
          ), document.body)
          : null,
      )
    }

    // ----------------------------------------------------------- CSS
    const CSS = `
.vm-rich { display:inline; white-space:pre-wrap; }
.vm-rich-run { white-space:pre-wrap; }
.vm-glitch { display:inline-block; position:relative; }
.vm-glitch-edit { animation:vm-glitch-flick 1.2s steps(2,end) infinite; }
@keyframes vm-glitch-flick { 0%,88%,100% { transform:none; opacity:1; } 90% { transform:translate(1px,-1px); opacity:.8; } 93% { transform:translate(-1px,1px); opacity:.65; } }
.vm-page { display:flex; flex-direction:column; gap:0; width:100%; box-sizing:border-box; padding:2px 0 26px; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.55; container-type:inline-size; }
.vm-page-head { display:flex; align-items:baseline; gap:4px 10px; flex-wrap:wrap; margin-bottom:12px; }
.vm-settings-layout { display:grid; grid-template-columns:minmax(0,1fr) 258px; gap:16px; align-items:start; width:100%; }
.vm-settings-single { display:block; width:100%; }
.vm-settings-main { min-width:0; display:flex; flex-direction:column; gap:0; }
.vm-settings-side { min-width:0; position:sticky; top:4px; }
@container (max-width: 560px) {
  .vm-settings-layout { grid-template-columns:1fr; }
  .vm-settings-side { position:static; order:-1; }
}
.vm-title { margin:0; font-size:20px; font-weight:700; letter-spacing:-.01em; }
.vm-subtitle { font-size:12px; color:var(--dsw-alias-label-secondary); }
.vm-settings-block { display:flex; flex-direction:column; gap:9px; padding:12px 0; border-top:1px solid var(--dsw-alias-border-l1); }
.vm-settings-block:first-of-type { border-top:0; padding-top:0; }
.vm-card-head { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.vm-field-label { font-size:12.5px; font-weight:650; color:var(--dsw-alias-label-primary); }
.vm-note { font-size:11.5px; color:var(--dsw-alias-label-secondary); line-height:1.55; }
.vm-notice { font-size:12px; color:var(--dsw-alias-brand-primary, #7c8cff); }
.vm-error { padding:6px 9px; border-radius:8px; background:color-mix(in srgb, #d14545 12%, transparent); color:#ff8585; font-size:11.5px; }
.vm-row { display:flex; align-items:center; gap:8px; }
.vm-wrap { flex-wrap:wrap; }
.vm-input { box-sizing:border-box; height:32px; border:1px solid var(--dsw-alias-border-l1); border-radius:var(--dsw-radius-sm, 8px); background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; padding:0 9px; outline:none; }
.vm-input:focus { border-color:var(--dsw-alias-brand-primary, #6677ff); }
.vm-input-num { width:58px; text-align:center; padding:0 4px; }
.vm-selectbox { position:relative; min-width:0; display:inline-block; }
.vm-selectbox-open { z-index:35; }
.vm-select-wide { display:block; width:100%; }
.vm-select-trigger { display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%; box-sizing:border-box; height:32px; padding:0 8px 0 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:var(--dsw-radius-sm, 8px); background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; text-align:left; cursor:pointer; outline:none; transition:border-color .14s ease, background-color .14s ease; }
.vm-select-trigger-sm { height:28px; padding:0 5px 0 8px; font-size:12px; }
.vm-select-trigger:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-select-trigger:focus-visible, .vm-selectbox-open .vm-select-trigger { border-color:var(--dsw-alias-brand-primary, #6677ff); }
.vm-select-trigger:disabled { opacity:.45; cursor:not-allowed; }
.vm-select-value { min-width:0; flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-select-placeholder { color:var(--dsw-alias-label-secondary); }
.vm-select-chevron { flex:none; display:inline-flex; color:var(--dsw-alias-label-secondary); transition:transform .16s ease; }
.vm-selectbox-open .vm-select-chevron { transform:rotate(180deg); }
.vm-select-list { position:absolute; left:0; top:calc(100% + 4px); z-index:40; min-width:100%; max-height:220px; overflow:auto; box-sizing:border-box; padding:5px; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius:11px; background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #2c2d2e))); color:var(--dsw-alias-label-primary); box-shadow:0 12px 32px rgba(0,0,0,.36), 0 2px 6px rgba(0,0,0,.2); animation:vm-menu-in .12s ease-out; }
.vm-select-list-up { top:auto; bottom:calc(100% + 4px); }
.vm-select-option { display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; box-sizing:border-box; min-height:30px; padding:5px 8px; border:0; border-radius:7px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; text-align:left; cursor:pointer; white-space:nowrap; }
.vm-select-option:hover, .vm-select-option-active { background:var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)); }
.vm-select-option-selected { font-weight:600; }
.vm-select-option:disabled { opacity:.45; cursor:default; }
.vm-select-option-label { min-width:0; overflow:hidden; text-overflow:ellipsis; }
.vm-select-check { flex:none; font-size:12px; color:var(--dsw-alias-label-primary); }
.vm-step-map .vm-select-list { min-width:128px; left:auto; right:0; }
.vm-identity-select .vm-select-list { min-width:124px; left:auto; right:0; }
.vm-editor { display:flex; flex-direction:column; gap:7px; min-width:0; }
.vm-editor-field { position:relative; display:flex; align-items:center; min-height:42px; box-sizing:border-box; padding:0 11px; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius:var(--dsw-radius-md, 11px); background:var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base)); cursor:text; transition:border-color .15s ease, box-shadow .15s ease; }
.vm-editor-field.vm-focused { border-color:var(--dsw-alias-brand-primary, #6677ff); box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 14%, transparent); }
.vm-editor-input { flex:1 1 auto; min-width:0; min-height:40px; box-sizing:border-box; padding:8px 0; display:block; outline:none; white-space:nowrap; overflow:hidden; font-size:14px; line-height:24px; color:var(--dsw-alias-label-primary); }
.vm-editor-input:empty::before { content:attr(data-placeholder); color:var(--dsw-alias-label-secondary); opacity:.62; pointer-events:none; }
.vm-editor-overlay { position:absolute; inset:1px 12px; display:block; box-sizing:border-box; padding:8px 0; overflow:hidden; white-space:nowrap; font-size:14px; line-height:24px; pointer-events:none; }
.vm-editor-overlay .vm-rich { white-space:nowrap; }
.vm-editor-field.vm-has-glitch:not(.vm-focused) .vm-editor-input { opacity:0; }
.vm-editor-field.vm-has-glitch:not(.vm-focused) .vm-editor-input:empty::before { opacity:0; }
.vm-toolbar { display:flex; align-items:center; gap:3px; flex-wrap:wrap; }
.vm-tool { display:inline-flex; align-items:center; justify-content:center; gap:5px; height:27px; min-width:27px; padding:0 7px; border:0; border-radius:var(--dsw-radius-sm, 7px); background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; font-weight:550; cursor:pointer; user-select:none; }
.vm-tool:hover, .vm-tool:focus-within { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.vm-tool-active { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.vm-tool-glyph { font-size:13px; font-weight:800; }
.vm-under { text-decoration:underline; text-underline-offset:2px; }
.vm-strike-glyph { display:inline-block; line-height:1; text-decoration:line-through; text-decoration-thickness:1.6px; }
.vm-tool-wide { font-weight:550; }
.vm-color-tool { padding:0 6px; cursor:pointer; }
.vm-color-native { width:17px; height:17px; padding:0; border:0; border-radius:50%; background:transparent; cursor:pointer; overflow:hidden; appearance:none; -webkit-appearance:none; }
.vm-color-native::-webkit-color-swatch-wrapper { padding:0; }
.vm-color-native::-webkit-color-swatch { border:1px solid rgba(127,127,127,.35); border-radius:50%; }
.vm-tool-sep { width:1px; height:16px; margin:0 2px; background:var(--dsw-alias-border-l1); }
.vm-brightness { display:inline-flex; align-items:center; gap:6px; height:27px; padding:0 5px; border-radius:var(--dsw-radius-sm, 7px); color:var(--dsw-alias-label-secondary); font-size:11.5px; }
.vm-brightness:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-brightness-label { white-space:nowrap; }
.vm-brightness-range { width:68px; height:16px; margin:0; accent-color:var(--dsw-alias-brand-primary, #6677ff); cursor:pointer; }
.vm-brightness-value { min-width:35px; text-align:right; font-variant-numeric:tabular-nums; color:var(--dsw-alias-label-secondary); }
.vm-brightness-hot { color:var(--dsw-alias-label-primary); font-weight:650; }
.vm-color-pick { width:28px; height:28px; padding:0; border:1px solid var(--dsw-alias-border-l1); border-radius:50%; background:transparent; cursor:pointer; flex:none; appearance:none; -webkit-appearance:none; }
.vm-color-pick::-webkit-color-swatch-wrapper { padding:2px; }
.vm-color-pick::-webkit-color-swatch { border:0; border-radius:50%; }
.vm-color-pick:disabled { opacity:.35; cursor:not-allowed; }
.vm-check { display:flex; align-items:center; gap:7px; font-size:12px; color:var(--dsw-alias-label-secondary); cursor:pointer; }
.vm-check input { accent-color:var(--dsw-alias-brand-primary, #6677ff); margin:0; }
.vm-inline-label { font-size:12px; color:var(--dsw-alias-label-secondary); }
.vm-btn { display:inline-flex; align-items:center; justify-content:center; gap:4px; height:32px; padding:0 13px; border:0; border-radius:var(--dsw-radius-md, 10px); background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; line-height:18px; cursor:pointer; box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l3, var(--dsw-alias-border-l1)); }
.vm-btn:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-btn:disabled { opacity:.45; cursor:not-allowed; }
.vm-btn-sm { height:28px; padding:0 10px; font-size:12px; }
.vm-btn-primary { background:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); box-shadow:none; font-weight:600; }
.vm-btn-primary:hover:not(:disabled) { background:var(--dsw-alias-button-primary-hover); }
.vm-step-list { display:flex; flex-direction:column; gap:4px; padding-right:2px; }
.vm-step-row { display:flex; align-items:center; gap:6px; flex-wrap:wrap; padding:5px 6px; border-radius:var(--dsw-radius-sm, 8px); cursor:default; }
.vm-step-row:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-step-row-preview { background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 8%, transparent); box-shadow:inset 2px 0 0 color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 65%, transparent); }
.vm-step-row-preview:hover { background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 12%, transparent); }
.vm-step-index { width:20px; text-align:center; font-size:11px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.vm-step-name { flex:1 1 120px; min-width:92px; font-weight:620; }
.vm-step-map { width:104px; flex:none; }
.vm-step-effect { width:86px; flex:none; }
.vm-step-effect .vm-select-list { min-width:104px; left:auto; right:0; }
.vm-step-flow { flex:none; }
.vm-step-speed { display:inline-flex; align-items:center; gap:4px; }
.vm-settings-actions { display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding:12px 0; border-top:1px solid var(--dsw-alias-border-l1); }
.vm-template-block { display:flex; flex-direction:column; gap:6px; padding:8px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 38%, transparent); }
.vm-template-head { display:flex; align-items:center; gap:8px; }
.vm-template-count { margin-left:auto; font-variant-numeric:tabular-nums; }
.vm-template-form { display:flex; align-items:center; gap:5px; flex-wrap:wrap; }
.vm-template-name-input { flex:1 1 100px; min-width:76px; height:28px; padding:0 7px; font-size:12px; }
.vm-template-search-row { display:flex; }
.vm-template-search { width:100%; height:28px; padding:0 8px; font-size:12px; }
.vm-template-list { display:flex; flex-direction:column; gap:3px; max-height:338px; overflow-y:auto; padding-right:4px; scrollbar-gutter:stable; }
.vm-template-empty { padding:14px 6px; text-align:center; font-size:11.5px; color:var(--dsw-alias-label-secondary); }
.vm-template-pager { display:flex; align-items:center; justify-content:space-between; gap:6px; padding-top:4px; border-top:1px solid var(--dsw-alias-border-l1); }
.vm-pager-btn { display:inline-flex; align-items:center; height:24px; padding:0 7px; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:11px; cursor:pointer; }
.vm-pager-btn:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.vm-pager-btn:disabled { opacity:.35; cursor:default; }
.vm-template-page-info { font-size:11px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.vm-template-row { display:flex; align-items:center; gap:2px; padding:1px; border-radius:8px; }
.vm-template-row:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-template-row-active { background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 14%, transparent); }
.vm-template-row-editing { gap:4px; padding:2px; }
.vm-template-apply { flex:1 1 auto; min-width:0; display:flex; align-items:center; gap:6px; height:28px; padding:0 6px; border:0; border-radius:7px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; text-align:left; cursor:pointer; }
.vm-template-swatch { flex:none; width:28px; height:9px; border-radius:999px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.15); }
.vm-template-name { min-width:0; flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-template-tag { flex:none; font-size:9.5px; color:var(--dsw-alias-label-secondary); opacity:.8; }
.vm-template-actions { display:inline-flex; align-items:center; flex:none; }
.vm-template-actions button { display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; padding:0; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; cursor:pointer; }
.vm-template-actions button:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.vm-template-actions button:disabled { opacity:.4; cursor:default; }
.vm-preview-panel { display:flex; flex-direction:column; gap:5px; padding:12px 10px 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 55%, transparent); }
.vm-preview-head { display:flex; flex-direction:column; gap:2px; }
.vm-preview-panel .vm-stage { min-height:24px; }
.vm-preview-panel .vm-track-wrap { margin-top:8px; }
.vm-preview-steps { display:flex; flex-direction:column; gap:2px; max-height:210px; overflow:auto; margin-top:4px; padding-right:2px; }
.vm-preview-step { display:flex; align-items:center; gap:5px; width:100%; box-sizing:border-box; padding:3px 5px; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:11px; text-align:left; cursor:pointer; }
.vm-preview-step:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-preview-step-active { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); font-weight:650; }
.vm-preview-dot { width:7px; height:7px; border-radius:50%; flex:none; }
.vm-preview-step-name { min-width:0; flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-preview-flow { flex:none; font-size:9px; opacity:.75; }
.vm-immersive-row { flex-direction:row; align-items:center; gap:10px; flex-wrap:wrap; }
.vm-immersive-label { font-size:13px; font-weight:600; color:var(--dsw-alias-label-primary); }
.vm-gears { display:flex; flex-direction:column; gap:0; }
.vm-track-wrap { position:relative; height:30px; margin:10px 0 0; cursor:pointer; touch-action:none; user-select:none; -webkit-user-select:none; }
.vm-track-wrap.vm-disabled { cursor:default; }
.vm-track { position:absolute; left:0; right:0; top:50%; height:24px; margin-top:-12px; border-radius:12px; background:color-mix(in srgb, var(--dsw-alias-label-primary) 15%, transparent); box-shadow:inset 0 1px rgba(255,255,255,.14), inset 0 -1px rgba(0,0,0,.15); z-index:0; }
.vm-track-fill { position:absolute; left:0; top:50%; height:24px; margin-top:-12px; border-radius:12px; overflow:hidden; z-index:1; transition:width .22s cubic-bezier(.22,.9,.3,1); background:linear-gradient(100deg, color-mix(in srgb, var(--vm-active) 82%, black) 0%, var(--vm-active) 55%, color-mix(in srgb, var(--vm-active) 48%, white) 100%); box-shadow:inset 0 1px rgba(255,255,255,.22), inset 0 -1px rgba(0,0,0,.18); }
.vm-track-fill::before { content:''; position:absolute; inset:0; z-index:2; background:radial-gradient(ellipse at 80% 50%, rgba(251,221,255,.16), transparent 40%), linear-gradient(90deg, rgba(255,255,255,.04), transparent 34%, rgba(255,255,255,.03)); pointer-events:none; }
.vm-track-wrap.vm-has-flow .vm-track-fill { background:linear-gradient(100deg, var(--vm-active) 0%, color-mix(in srgb, var(--vm-active) 48%, white) 16%, var(--vm-flow) 32%, var(--vm-active) 48%, color-mix(in srgb, var(--vm-active) 48%, white) 64%, var(--vm-flow) 80%, var(--vm-active) 96%, var(--vm-active) 100%); background-size:200% 100%; animation:vm-flow var(--vm-flow-duration, 6s) linear infinite; }
.vm-track-wrap[data-vm-fill="solid"] .vm-track-fill, .vm-track-wrap[data-vm-fill="solid"].vm-has-flow .vm-track-fill { background:var(--vm-active); background-size:auto; animation:none; }
.vm-track-wrap[data-vm-fill="solid"] .vm-track-fill::before { display:none; }
.vm-track-wrap.vm-grad-slide .vm-track-fill { background:none; animation:none; }
.vm-track-wrap.vm-grad-slide .vm-flow-layer { position:absolute; top:0; left:0; bottom:0; width:200%; z-index:1; background-image:var(--vm-grad-image); background-size:100% 100%; background-repeat:no-repeat; pointer-events:none; will-change:transform; animation:vm-flow-slide var(--vm-flow-duration, 6s) linear infinite; }
.vm-track-wrap.vm-grad-sheen .vm-track-fill { background-image:var(--vm-grad-image); background-size:100% 100%; background-repeat:no-repeat; background-position:0% 50%; animation:none; }
.vm-track-wrap.vm-grad-sheen .vm-scan-wrap { display:none; }
.vm-track-wrap.vm-grad-sheen .vm-track-fill::after { content:''; position:absolute; top:-25%; bottom:-25%; left:-42%; width:34%; background:linear-gradient(100deg, transparent 0%, rgba(255,255,255,.05) 28%, rgba(255,255,255,.26) 50%, rgba(255,255,255,.05) 72%, transparent 100%); filter:blur(3px); opacity:.75; pointer-events:none; will-change:transform; transform:translateX(0) skewX(-14deg); animation:vm-grad-sheen var(--vm-grad-sheen-duration, 5s) cubic-bezier(.3,0,.2,1) infinite; }
@keyframes vm-grad-sheen { 0%,16% { transform:translateX(0) skewX(-14deg); } 78%,100% { transform:translateX(441%) skewX(-14deg); } }
.vm-track-wrap.vm-paused .vm-track-fill, .vm-track-wrap.vm-paused .vm-flow-layer, .vm-track-wrap.vm-paused .vm-track-fill::after, .vm-track-wrap.vm-paused .vm-scan { animation-play-state:paused !important; }
@keyframes vm-flow-slide { 0% { transform:translateX(0); } 100% { transform:translateX(-50%); } }
@keyframes vm-flow { 0% { background-position:0% 50%; } 100% { background-position:200% 50%; } }
.vm-rail-canvas { position:absolute; left:0; top:50%; height:80px; margin-top:-40px; border-radius:0; overflow:visible; pointer-events:none; z-index:2; mix-blend-mode:screen; }
.vm-rail-canvas .vm-particle-canvas { display:block; width:100%; height:100%; }
.vm-track-wrap[data-vm-effect="bars"] .vm-scan-wrap, .vm-track-wrap[data-vm-effect="arc"] .vm-scan-wrap { display:none; }
.vm-scan-wrap { position:absolute; left:0; top:50%; height:24px; margin-top:-12px; overflow:hidden; border-radius:12px; pointer-events:none; z-index:3; -webkit-mask-image:linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent); mask-image:linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent); }
.vm-track-fill, .vm-rail-canvas, .vm-scan-wrap { transition:width .22s cubic-bezier(.22,.9,.3,1); }
.vm-scan { position:absolute; top:-35%; left:-44%; display:block; width:28%; height:170%; border-radius:50%; background:linear-gradient(100deg, transparent 0%, rgba(255,255,255,.02) 29%, rgba(255,255,255,.20) 48%, rgba(255,255,255,.04) 65%, transparent 100%); filter:blur(5px); opacity:.48; pointer-events:none; will-change:transform; transform:translateX(0) skewX(-16deg); animation:vm-scan var(--vm-scan-duration, 3.8s) cubic-bezier(.3,0,.2,1) infinite; }
@keyframes vm-scan { 0%,20% { transform:translateX(0) skewX(-16deg); } 80%,100% { transform:translateX(557%) skewX(-16deg); } }
.vm-knob { position:absolute; top:50%; width:28px; height:28px; margin-top:-14px; border-radius:9999px; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.25); transform:translateX(-50%); transition:left .22s cubic-bezier(.22,.9,.3,1), transform .13s ease; pointer-events:none; z-index:5; }
.vm-track-wrap.vm-dragging .vm-knob { transform:translateX(-50%) scale(1.145); transition:left 0s linear, transform .13s ease; }
.vm-track-wrap.vm-dragging .vm-track-fill, .vm-track-wrap.vm-dragging .vm-rail-canvas, .vm-track-wrap.vm-dragging .vm-scan-wrap { transition:none; }
.vm-range { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; pointer-events:none; z-index:6; outline:none; }
.vm-dots { position:absolute; inset:0; pointer-events:none; z-index:4; }
.vm-dot { position:absolute; top:50%; width:4px; height:4px; margin:-2px 0 0 -2px; border-radius:50%; background:color-mix(in srgb, var(--dsw-alias-label-primary) 25%, transparent); }
.vm-dot-filled { background:color-mix(in srgb, var(--vm-active) 65%, white); }
.vm-stage { display:flex; align-items:center; justify-content:center; min-height:0; min-width:0; width:100%; }
.vm-stage-label { display:inline-block; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:16px; line-height:20px; font-weight:600; letter-spacing:0; animation:vm-stage-in .18s cubic-bezier(.2,.8,.2,1); transition:color .16s ease; }
.vm-stage-flow .vm-stage-label { animation:vm-stage-in .18s cubic-bezier(.2,.8,.2,1), vm-stage-breathe 2.4s ease-in-out .18s infinite; }
@keyframes vm-stage-in { from { opacity:.4; transform:translateY(1px) scale(.985); } to { opacity:1; transform:none; } }
@keyframes vm-stage-breathe { 0%,100% { filter:brightness(1); } 50% { filter:brightness(1.12); } }
.vm-pane { --vm-pop-hover:color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); position:relative; display:flex; flex-direction:column; width:252px; max-width:100%; min-width:0; box-sizing:border-box; margin:0 auto; padding:3px 11px 7px; border:1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); border-radius:16px; background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #2c2d2e))); color:var(--dsw-alias-label-secondary, #a7a7a9); }
[data-model-menu]:has(.vm-pane) { width:252px !important; max-width:calc(100vw - 24px) !important; padding:0 !important; border-radius:16px !important; background:transparent !important; box-shadow:none !important; overflow:visible !important; --dsw-menu-surface-fill:transparent !important; --dsw-menu-backdrop-filter:none !important; }
.vm-pane-edit { display:flex; flex-direction:column; gap:8px; margin-top:10px; padding-top:10px; padding-right:3px; border-top:1px solid var(--dsw-alias-border-l1); max-height:min(420px, 62vh); overflow-y:auto; scrollbar-gutter:stable; animation:vm-edit-in .18s ease-out; }
[data-model-menu] .vm-pane-edit { max-height:170px; }
@keyframes vm-edit-in { from { opacity:0; transform:translateY(-3px); } to { opacity:1; transform:none; } }
.vm-edit-tabs { display:flex; gap:2px; padding:2px; border-radius:9px; background:color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
.vm-edit-tab { flex:1 1 0; min-width:0; height:26px; padding:0 6px; border:0; border-radius:7px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:11.5px; line-height:26px; white-space:nowrap; cursor:pointer; }
.vm-edit-tab:hover { color:var(--dsw-alias-label-primary); }
.vm-edit-tab-active, .vm-edit-tab-active:hover { background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, #2c2d2e)); color:var(--dsw-alias-label-primary); font-weight:650; box-shadow:0 1px 4px rgba(0,0,0,.16); }
.vm-effect-editor { display:flex; flex-direction:column; gap:7px; min-width:0; }
.vm-effect-target { display:flex; align-items:baseline; gap:6px; min-width:0; }
.vm-effect-gear-name { font-size:13px; font-weight:650; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-effect-map { margin-left:auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-effect-row { display:flex; align-items:center; gap:6px; min-width:0; min-height:24px; }
.vm-effect-label { flex:none; width:38px; font-size:11.5px; color:var(--dsw-alias-label-secondary); }
.vm-effect-label-gap { width:auto; margin-left:8px; }
.vm-effect-editor .vm-color-pick { width:24px; height:24px; }
.vm-effect-select { flex:1 1 auto; min-width:0; }
.vm-effect-select .vm-select-list { min-width:128px; left:auto; right:0; }
.vm-effect-range { flex:1 1 auto; min-width:0; height:16px; margin:0; accent-color:var(--dsw-alias-brand-primary, #6677ff); cursor:pointer; }
.vm-effect-range:disabled { opacity:.35; cursor:not-allowed; }
.vm-effect-value { flex:none; width:34px; text-align:right; font-size:11px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.vm-effect-actions { justify-content:space-between; gap:6px; margin-top:2px; }
.vm-effect-hint { font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-pane-label { font-size:12px; font-weight:600; color:var(--dsw-alias-label-primary); }
.vm-identity-row { justify-content:space-between; }
.vm-identity-select { width:132px; }
.vm-empty { width:auto; border:0; background:transparent; color:var(--dsw-alias-label-secondary); font-size:12px; padding:12px 0; }
.vm-model-option { display:flex; align-items:center; gap:8px; width:100%; box-sizing:border-box; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; padding:8px 10px; cursor:pointer; text-align:left; }
.vm-model-option:hover, .vm-model-option:focus-visible { background:var(--dsw-alias-bg-layer-2); outline:none; }
.vm-model-option-icon { color:#8f93ff; font-size:13px; }
.vm-model-option-sub { margin-left:auto; font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-immersive-wrap { display:inline-flex; align-items:center; }
.vm-immersive-trigger { display:inline-flex; align-items:center; gap:4px; height:34px; max-width:320px; padding:0 8px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary, var(--dsw-alias-label-primary)); font:inherit; font-size:13px; cursor:pointer; }
.vm-immersive-trigger:hover, .vm-immersive-trigger:focus-visible { background:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.14)); outline:none; }
.vm-immersive-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-immersive-gear { font-weight:650; white-space:nowrap; }
.vm-pop-backdrop { position:fixed; inset:0; z-index:1450; background:transparent; }
.vm-popover { --vm-pop-hover:color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); position:fixed; z-index:1451; width:min(252px, calc(100vw - 24px)); box-sizing:border-box; display:flex; flex-direction:column; padding:3px 11px 7px; border:1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); border-radius:16px; background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #2c2d2e))); color:var(--dsw-alias-label-secondary, #a7a7a9); box-shadow:0 10px 28px rgba(0,0,0,.32), 0 2px 6px rgba(0,0,0,.18); animation:vm-pop-in .16s cubic-bezier(.2,.8,.2,1); }
@keyframes vm-pop-in { from { opacity:0; } to { opacity:1; } }
.vm-popover .vm-stage-label { animation:none; }
.vm-popover .vm-stage-flow .vm-stage-label { animation:vm-stage-breathe 2.4s ease-in-out infinite; }
.vm-card-top { position:relative; display:grid; grid-template-columns:30px minmax(0,1fr) 30px; align-items:center; column-gap:2px; height:43px; user-select:none; -webkit-user-select:none; }
.vm-corner-btn { position:relative; display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); cursor:pointer; transition:background .14s ease, color .14s ease, transform .1s ease; }
.vm-corner-btn svg { width:18px; height:18px; }
.vm-corner-btn:hover:not(:disabled), .vm-corner-btn:focus-visible { background:var(--vm-pop-hover, rgba(127,127,127,.12)); color:var(--dsw-alias-label-primary); outline:none; }
.vm-corner-btn:active:not(:disabled) { transform:scale(.94); }
.vm-corner-btn:disabled { opacity:.35; cursor:default; }
.vm-corner-btn::after { content:attr(data-tip); position:absolute; left:50%; bottom:calc(100% + 7px); transform:translate(-50%, 3px); padding:6px 10px; border-radius:9px; background:color-mix(in srgb, var(--dsw-alias-label-primary) 10%, var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, #2c2d2e))); color:var(--dsw-alias-label-primary, #f2f2f3); box-shadow:0 4px 12px rgba(0,0,0,.28); font-size:12px; line-height:16px; font-weight:500; white-space:nowrap; opacity:0; pointer-events:none; transition:opacity .12s ease, transform .12s ease; z-index:30; }
.vm-corner-btn:hover::after, .vm-corner-btn:focus-visible::after { opacity:1; transform:translate(-50%, 0); transition-delay:.45s; }
.vm-corner-btn:disabled:hover::after, .vm-corner-btn:disabled:focus-visible::after { opacity:0; transition-delay:0s; }
.vm-center-btn { display:inline-flex; flex-direction:column; align-items:center; justify-content:center; gap:1px; min-width:0; max-width:100%; height:43px; padding:3px 10px; border:0; border-radius:10px; overflow:hidden; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; cursor:pointer; justify-self:center; transition:background .14s ease; }
.vm-center-btn-long { padding-left:4px; padding-right:4px; }
.vm-center-btn:hover, .vm-center-btn:focus-visible { background:var(--vm-pop-hover, rgba(127,127,127,.12)); outline:none; }
.vm-center-btn:active { background:color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent); }
.vm-center-static, .vm-center-static:hover, .vm-center-static:focus-visible, .vm-center-static:active { cursor:default; background:transparent; }
.vm-center-btn .vm-stage { width:auto; max-width:100%; }
.vm-center-model { display:flex; align-items:center; justify-content:center; gap:4px; min-width:0; max-width:100%; overflow:hidden; white-space:nowrap; font-size:13px; line-height:17px; font-weight:400; color:var(--dsw-alias-label-secondary, #a7a7a9); }
.vm-center-model .vm-rich { white-space:nowrap; }
.vm-center-model.vm-center-name-long { font-size:11px; gap:3px; }
.vm-center-model.vm-center-name-xlong { font-size:10px; gap:2px; }
.vm-model-switch-name { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-pop-note { text-align:center; padding:4px 0 6px; }
.vm-pop-notice { padding:4px 2px 0; }
.vm-model-menu { position:absolute; left:0; right:0; bottom:calc(100% + 6px); top:auto; z-index:30; display:flex; flex-direction:column; max-height:340px; overflow:hidden; box-sizing:border-box; padding:6px; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius:12px; background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #2c2d2e))); box-shadow:0 14px 36px rgba(0,0,0,.36), 0 2px 6px rgba(0,0,0,.2); animation:vm-menu-in .14s ease-out; outline:none; }
@keyframes vm-menu-in { from { opacity:0; } to { opacity:1; } }
.vm-model-menu-head { flex:none; padding:5px 8px 3px; font-size:11px; font-weight:650; letter-spacing:.02em; color:var(--dsw-alias-label-secondary); }
.vm-model-search-row { flex:none; padding:2px 2px 5px; }
.vm-model-search { width:100%; box-sizing:border-box; height:30px; padding:0 9px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base)); color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; outline:none; }
.vm-model-search::placeholder { color:var(--dsw-alias-label-secondary); opacity:.7; }
.vm-model-search:focus { border-color:var(--dsw-alias-brand-primary, #6677ff); }
.vm-model-menu-list { flex:1 1 auto; min-height:0; overflow:auto; display:flex; flex-direction:column; gap:1px; padding:0 1px 2px; }
.vm-model-group-title { padding:5px 8px 3px; font-size:10.5px; font-weight:650; letter-spacing:.03em; color:var(--dsw-alias-label-secondary); }
.vm-model-group-title:not(:first-child) { margin-top:4px; border-top:1px solid var(--dsw-alias-border-l1); padding-top:7px; }
.vm-model-menu-empty { padding:10px 9px; font-size:12px; color:var(--dsw-alias-label-secondary); }
.vm-model-item { display:flex; align-items:center; justify-content:space-between; gap:8px; width:100%; box-sizing:border-box; min-height:36px; padding:6px 9px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; text-align:left; cursor:pointer; }
.vm-model-item:hover, .vm-model-item:focus-visible { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-1)); outline:none; }
.vm-model-item-hl { background:var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)); }
.vm-model-item:disabled { opacity:.55; cursor:default; }
.vm-model-item-active { font-weight:600; }
.vm-model-item-name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-check-mark { flex:none; color:var(--dsw-alias-label-primary); font-size:12px; }
.vm-settings-topbar { position:sticky; top:0; z-index:22; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:8px 10px; margin:0 0 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:13px; background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, #2c2d2e)); box-shadow:0 4px 14px rgba(0,0,0,.14); }
.vm-settings-tabs { display:inline-flex; align-items:center; gap:3px; padding:2px; border-radius:9px; }
.vm-settings-tab { height:30px; padding:0 16px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12.5px; font-weight:550; cursor:pointer; white-space:nowrap; }
.vm-settings-tab:hover { color:var(--dsw-alias-label-primary); background:var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)); }
.vm-settings-tab-active, .vm-settings-tab-active:hover { background:var(--dsw-alias-button-primary-fill, #6677ff); color:var(--dsw-alias-label-primary-foreground, #fff); font-weight:650; box-shadow:0 2px 6px rgba(0,0,0,.16); }
.vm-save-area { display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap; }
.vm-save-state { font-size:11.5px; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
.vm-save-state-dirty { color:var(--dsw-alias-warning-text, #e6a23c); font-weight:600; }
.vm-icon-btn { display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:16px; line-height:1; cursor:pointer; }
.vm-icon-btn:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.vm-icon-btn:disabled { opacity:.3; cursor:default; }
.vm-settings-notice { margin:-2px 0 10px; padding:7px 10px; border-radius:9px; background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 9%, transparent); }
.vm-settings-model-row { display:flex; flex-direction:column; gap:5px; margin-bottom:4px; padding-bottom:10px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.vm-model-row-note { margin-top:-1px; }
.vm-step-summary-list { display:flex; flex-direction:column; gap:4px; }
.vm-step-summary { display:flex; align-items:center; gap:8px; min-height:38px; padding:4px 6px; border-radius:9px; }
.vm-step-summary:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-step-summary-active { background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 8%, transparent); }
.vm-step-summary-dot { flex:none; width:12px; height:12px; border-radius:50%; }
.vm-step-summary-main { flex:1 1 auto; min-width:0; display:flex; flex-direction:column; align-items:flex-start; gap:1px; padding:3px 4px; border:0; border-radius:7px; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }
.vm-step-summary-name { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12.5px; font-weight:650; color:var(--dsw-alias-label-primary); }
.vm-step-summary-meta { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-step-summary-item { border-radius:10px; }
.vm-step-summary-item-open { background:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 35%, transparent); box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1); }
.vm-step-summary-current { background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 9%, transparent); }
.vm-step-quick { display:flex; flex-direction:column; gap:9px; margin:2px 6px 9px 34px; padding:10px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:11px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 42%, transparent); animation:vm-edit-in .16s ease-out; }
.vm-quick-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px 12px; }
.vm-quick-field { display:flex; flex-direction:column; gap:4px; min-width:0; }
.vm-quick-field .vm-selectbox { display:block; width:100%; }
.vm-quick-label { flex:none; font-size:11px; color:var(--dsw-alias-label-secondary); white-space:nowrap; }
.vm-quick-input { height:30px; font-size:12px; }
.vm-quick-select .vm-select-trigger { height:30px; font-size:12px; }
.vm-quick-palette-row { display:flex; align-items:center; gap:5px; flex-wrap:wrap; }
.vm-palette-chip-sm { height:26px; padding:0 7px 0 4px; font-size:10.5px; gap:4px; }
.vm-palette-chip-sm .vm-palette-swatch { width:22px; height:11px; }
.vm-quick-sliders { display:grid; grid-template-columns:auto auto minmax(0,1fr) minmax(0,1fr); gap:8px 12px; align-items:center; }
.vm-quick-color-field { display:inline-flex; align-items:center; gap:5px; }
.vm-quick-color { width:24px; height:24px; }
.vm-quick-hex { font-family:ui-monospace, SFMono-Regular, Consolas, monospace; font-size:10px; color:var(--dsw-alias-label-secondary); }
.vm-quick-slider { display:flex; align-items:center; gap:6px; min-width:0; }
.vm-quick-range { flex:1 1 auto; min-width:0; height:16px; accent-color:var(--dsw-alias-brand-primary, #6677ff); cursor:pointer; }
.vm-quick-value { flex:none; width:32px; text-align:right; font-size:11px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.vm-quick-footer { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.vm-quick-actions { display:inline-flex; align-items:center; gap:6px; flex-wrap:wrap; }
.vm-general-actions { padding:10px 0; }
.vm-template-row-previewing { box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 45%, transparent); }
.vm-template-meta { flex:none; font-size:10px; color:var(--dsw-alias-label-secondary); opacity:.8; white-space:nowrap; }
.vm-template-use { flex:none; height:26px !important; padding:0 10px !important; font-size:11px !important; }
.vm-template-confirm { display:flex; flex-direction:column; gap:6px; padding:8px; border:1px solid color-mix(in srgb, var(--dsw-alias-warning-text, #e6a23c) 40%, var(--dsw-alias-border-l1)); border-radius:9px; background:color-mix(in srgb, var(--dsw-alias-warning-text, #e6a23c) 8%, transparent); font-size:12px; color:var(--dsw-alias-label-primary); }
.vm-template-confirm-actions { display:flex; gap:6px; flex-wrap:wrap; }
.vm-template-basis { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:6px 8px; border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 7%, transparent); }
.vm-template-basis-text { font-size:11.5px; color:var(--dsw-alias-label-secondary); }
.vm-template-basis-actions { display:inline-flex; align-items:center; gap:5px; flex-wrap:wrap; }
.vm-template-footnote { display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-template-previewing-note { color:var(--dsw-alias-brand-primary, #6677ff); }
.vm-detail-gear-tabs { display:flex; flex-wrap:wrap; gap:5px; margin:0 0 12px; }
.vm-detail-gear-tab { display:inline-flex; align-items:center; gap:5px; height:30px; max-width:160px; padding:0 9px; border:1px solid var(--dsw-alias-border-l1); border-radius:9px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vm-detail-gear-tab:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.vm-detail-gear-tab-active { border-color:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 60%, var(--dsw-alias-border-l1)); background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 12%, transparent); color:var(--dsw-alias-label-primary); font-weight:650; }
.vm-detail-gear-dot { flex:none; width:8px; height:8px; border-radius:50%; }
.vm-detail-model-note { display:flex; align-items:baseline; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px; }
.vm-detail-section { display:flex; flex-direction:column; gap:10px; padding:13px 12px; margin-bottom:10px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 32%, transparent); }
.vm-detail-title { margin:0; font-size:13.5px; font-weight:700; color:var(--dsw-alias-label-primary); }
.vm-detail-subhead { font-size:11.5px; color:var(--dsw-alias-label-secondary); }
.vm-detail-subhead-row { display:flex; align-items:baseline; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.vm-detail-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:10px; }
.vm-detail-field { display:flex; flex-direction:column; gap:5px; min-width:0; }
.vm-detail-field .vm-selectbox, .vm-detail-style-select { display:block; width:100%; }
.vm-detail-label { font-size:11.5px; color:var(--dsw-alias-label-secondary); }
.vm-detail-colors { display:flex; gap:14px; flex-wrap:wrap; }
.vm-detail-color-field { display:inline-flex; align-items:center; gap:7px; font-size:12px; color:var(--dsw-alias-label-secondary); }
.vm-detail-color-pick { width:26px; height:26px; }
.vm-detail-hex { font-family:ui-monospace, SFMono-Regular, Consolas, monospace; font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-detail-palettes { display:flex; flex-wrap:wrap; gap:6px; }
.vm-palette-chip { display:inline-flex; align-items:center; gap:6px; height:30px; padding:0 9px 0 6px; border:1px solid var(--dsw-alias-border-l1); border-radius:9px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:11.5px; cursor:pointer; }
.vm-palette-chip:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.vm-palette-swatch { width:30px; height:14px; border-radius:999px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.18); }
.vm-detail-style-field { gap:6px; }
.vm-detail-desc { font-size:11.5px; color:var(--dsw-alias-label-secondary); line-height:1.55; }
.vm-detail-slider-row { display:flex; align-items:center; gap:10px; }
.vm-detail-slider-row .vm-detail-label { flex:none; width:48px; }
.vm-detail-slider-row.vm-detail-gradient-stops .vm-detail-label { width:64px; }
.vm-detail-range { flex:1 1 auto; min-width:0; height:18px; margin:0; accent-color:var(--dsw-alias-brand-primary, #6677ff); cursor:pointer; }
.vm-detail-range:disabled { opacity:.35; cursor:not-allowed; }
.vm-detail-value { flex:none; width:46px; text-align:right; font-size:12px; color:var(--dsw-alias-label-primary); font-variant-numeric:tabular-nums; }
.vm-detail-params { display:flex; flex-direction:column; gap:10px; }
.vm-detail-param { display:flex; flex-direction:column; gap:4px; }
.vm-detail-param-head { display:flex; align-items:baseline; justify-content:space-between; gap:10px; font-size:12px; color:var(--dsw-alias-label-primary); }
.vm-detail-empty-param { font-size:11.5px; color:var(--dsw-alias-label-secondary); }
.vm-detail-actions { display:flex; align-items:center; gap:7px; flex-wrap:wrap; padding-top:2px; }
.vm-preview-title-row { display:flex; align-items:center; gap:7px; }
.vm-preview-badge { padding:1px 7px; border-radius:999px; background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 14%, transparent); color:var(--dsw-alias-brand-primary, #6677ff); font-size:10px; font-weight:650; }
.vm-preview-template-bar { display:flex; align-items:center; justify-content:space-between; gap:6px; padding:6px 7px; border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 8%, transparent); }
.vm-preview-template-name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:11.5px; font-weight:650; color:var(--dsw-alias-label-primary); }
.vm-preview-panel { gap:7px !important; padding:14px 12px 12px !important; }
.vm-preview-stage-wrap { display:flex; flex-direction:column; align-items:center; gap:1px; padding:8px 0 2px; }
.vm-preview-model-name { font-size:10.5px; color:var(--dsw-alias-label-secondary); }
.vm-preview-panel .vm-preview-steps { max-height:300px; }
.vm-preview-dock { position:fixed; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l2, var(--dsw-alias-border-l1)); border-radius:16px; background:var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2, #2c2d2e)); color:var(--dsw-alias-label-primary, #f2f2f3); box-shadow:0 18px 52px rgba(0,0,0,.42), 0 2px 8px rgba(0,0,0,.24); overflow:auto; }
.vm-preview-dock .vm-preview-panel { border:0; background:transparent; }
.vm-effect-overridden { padding:2px 7px; border-radius:999px; background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 12%, transparent); color:var(--dsw-alias-brand-primary, #6677ff); font-size:10px; font-weight:600; align-self:flex-start; }
.vm-effect-palette-row { display:flex; align-items:center; gap:4px; flex-wrap:wrap; }
.vm-effect-palette { flex:none; width:19px; height:14px; padding:0; border:1px solid rgba(255,255,255,.16); border-radius:5px; cursor:pointer; box-shadow:inset 0 0 0 1px rgba(0,0,0,.12); }
.vm-effect-palette:hover { transform:translateY(-1px); }
.vm-effect-extra { display:flex; flex-direction:column; gap:5px; padding-top:3px; border-top:1px dashed var(--dsw-alias-border-l1); }
.vm-effect-param-row .vm-effect-label { font-size:10.5px; line-height:1.25; color:var(--dsw-alias-label-secondary); }
.vm-effect-hint-error { color:#ff8585 !important; }
.vm-inline-badge { margin-left:6px; padding:1px 6px; border-radius:999px; background:color-mix(in srgb, var(--dsw-alias-brand-primary, #6677ff) 12%, transparent); color:var(--dsw-alias-brand-primary, #6677ff); font-size:9.5px; font-weight:600; vertical-align:middle; }
.vm-track-wrap[data-vm-effect="leaves"] .vm-rail-canvas, .vm-track-wrap[data-vm-effect="glitch"] .vm-rail-canvas { mix-blend-mode:normal; }
.vm-track-wrap[data-vm-effect="bars"] .vm-scan-wrap, .vm-track-wrap[data-vm-effect="arc"] .vm-scan-wrap, .vm-track-wrap[data-vm-effect="glitch"] .vm-scan-wrap, .vm-track-wrap[data-vm-effect="leaves"] .vm-scan-wrap, .vm-track-wrap[data-vm-effect="fireworks"] .vm-scan-wrap, .vm-track-wrap[data-vm-effect="meteor"] .vm-scan-wrap { display:none; }
html[data-vivace-mascherata-theme="light"] .vm-rail-canvas { mix-blend-mode:normal; }
html[data-vivace-mascherata-theme="light"] .vm-track-wrap.vm-has-flow .vm-track-fill { filter:saturate(1.08) brightness(.96); }
html[data-vivace-mascherata-theme="light"] .vm-page,
html[data-vivace-mascherata-theme="light"] .vm-pane,
html[data-vivace-mascherata-theme="light"] .vm-popover,
html[data-vivace-mascherata-theme="light"] .vm-preview-dock,
html[data-vivace-mascherata-theme="light"] .vm-model-menu,
html[data-vivace-mascherata-theme="light"] .vm-select-list,
html[data-vivace-mascherata-theme="light"] .vm-model-search,
html[data-vivace-mascherata-theme="light"] .vm-editor-field {
  --dsw-alias-label-primary:#1c2029;
  --dsw-alias-label-secondary:#5c6472;
  --dsw-alias-border-l1:rgba(20,24,40,.12);
  --dsw-alias-border-l2:rgba(20,24,40,.18);
  --dsw-alias-border-l3:rgba(20,24,40,.16);
  --dsw-alias-bg-base:#ffffff;
  --dsw-alias-bg-layer-1:#ffffff;
  --dsw-alias-bg-layer-2:#f2f4f7;
  --dsw-alias-hovercard-bg:#ffffff;
  --dsw-alias-interactive-bg-hover:rgba(20,24,40,.06);
  --dsw-alias-button-primary-fill:#4f6bff;
  --dsw-alias-button-primary-hover:#405be6;
  --dsw-alias-label-primary-foreground:#ffffff;
  --dsw-alias-brand-primary:#4f6bff;
  --dsw-alias-warning-text:#b86b00;
}
html[data-vivace-mascherata-theme="light"] .vm-settings-topbar,
html[data-vivace-mascherata-theme="light"] .vm-preview-dock {
  background:#ffffff;
  color:#1c2029;
  border-color:rgba(20,24,40,.14);
  box-shadow:0 6px 22px rgba(20,28,50,.14), 0 2px 6px rgba(20,28,50,.08);
}
html[data-vivace-mascherata-theme="light"] .vm-preview-panel { background:#f7f8fa; border-color:rgba(20,24,40,.1); }
html[data-vivace-mascherata-theme="light"] .vm-preview-dock .vm-preview-panel { background:transparent; border-color:transparent; }
html[data-vivace-mascherata-theme="light"] .vm-detail-section,
html[data-vivace-mascherata-theme="light"] .vm-template-block { background:#f7f8fa; border-color:rgba(20,24,40,.1); }
html[data-vivace-mascherata-theme="light"] .vm-error { background:rgba(209,69,69,.1); color:#b42318; }
html[data-vivace-mascherata-immersive="on"] [data-vm-native-model="1"] { display:none !important; }
@media (prefers-reduced-motion: reduce) {
  .vm-track-wrap.vm-has-flow .vm-track-fill, .vm-track-wrap.vm-grad-slide .vm-flow-layer, .vm-scan, .vm-glitch, .vm-glitch-edit, .vm-knob, .vm-stage-label, .vm-popover, .vm-model-menu, .vm-select-list, .vm-pane-edit { animation:none !important; transition:none !important; }
  .vm-track-wrap.vm-grad-sheen .vm-track-fill::after { display:none !important; }
}
`

    // ----------------------------------------------------------- apply
    const inject = ['vivace']

    function apply(ctx) {
      const vivace = ctx.get('vivace')
      if (!vivace) return
      const app = createApp(vivace)
      ctx.effect(() => vivace.ui.registerStyle(CSS))
      ctx.effect(() => { app.start(); return () => { app.dispose() } })
      ctx.effect(() => vivace.ui.registerSlot('model.label', { id: 'vivace-mascherata-label' },
        (props) => h(MascherataModelLabel, { ...props, app })))
      ctx.effect(() => vivace.ui.registerSlot('model.options', { id: 'vivace-mascherata-options', order: 700 },
        (props) => h(MascherataModelOptions, { ...props, app })))
      ctx.effect(() => vivace.ui.registerSlot('model.pane', { key: 'vivace-mascherata', title: 'Vivace 档位', order: 700 },
        (props) => h(MascherataPane, { ...props, app })))
      ctx.effect(() => vivace.ui.registerSlot('input.toolbar.right', { id: 'vivace-mascherata-immersive', order: 700 },
        (props) => h(MascherataImmersiveTrigger, { ...props, app })))
      ctx.effect(() => vivace.ui.registerSlot('settings.page', { id: 'vivace-mascherata', order: 980, label: () => '模型显示与档位' },
        (props) => h(MascherataSettingsPage, { ...props, app })))
      ctx.effect(() => vivace.ui.registerSlot('settings.icon', { id: 'vivace-mascherata', order: 980 },
        (props) => h(MusicGlyph, { size: Number(props?.size) || 16 })))
      // Immersive skin: tag the official composer model trigger so CSS can
      // hide it, and keep the opt-in html flag in sync with saved config.
      ctx.effect(() => {
        if (typeof document === 'undefined') return undefined
        let nativeHidden = false
        const tick = () => {
          try {
            const root = document.documentElement
            const immersive = app.getSnapshot().config?.immersive === true
            if (immersive) root.dataset.vivaceMascherataImmersive = 'on'
            else delete root.dataset.vivaceMascherataImmersive
            root.dataset.vivaceMascherataTheme = isDarkTheme() ? 'dark' : 'light'
            if (immersive) {
              const label = document.querySelector('[data-composer-card] [data-model-id]')
              const button = label && typeof label.closest === 'function' ? label.closest('button') : null
              if (button) { button.dataset.vmNativeModel = '1'; nativeHidden = true }
            } else if (nativeHidden) {
              nativeHidden = false
              document.querySelectorAll('[data-vm-native-model]').forEach((el) => { delete el.dataset.vmNativeModel })
            }
          } catch { /* best-effort cosmetic layer */ }
        }
        tick()
        const timer = setInterval(tick, 500)
        if (timer && typeof timer.unref === 'function') timer.unref()
        return () => {
          clearInterval(timer)
          try {
            delete document.documentElement.dataset.vivaceMascherataImmersive
            delete document.documentElement.dataset.vivaceMascherataTheme
            document.querySelectorAll('[data-vm-native-model]').forEach((el) => { delete el.dataset.vmNativeModel })
          } catch { /* ignore */ }
        }
      })
    }

    return {
      inject,
      apply,
      __test: {
        parseRich, serializeRich, plainOf, adjustColor, glowShadow, normalizeHex6,
        effectOf, applyEffectOverrides, EFFECT_OPTIONS,
        builtinDefaultSteps, builtinThemeSteps, BUILTIN_TEMPLATES, BUILTIN_EFFECT_TEMPLATES, BUILTIN_DEFAULT_COLOR,
        BUILTIN_DEFAULT_MAX_MAIN, BUILTIN_DEFAULT_MAX_FLOW,
        runStyle, normalizeStepGradient, mirrorGradientStops, buildFlowGradientImage,
        buildFlowGradientStops, mixGradientColor, DEFAULT_GRADIENT_MIDDLE_STOPS,
        MAX_GRADIENT_MIDDLE_STOPS, GRADIENT_FLOW_OPTIONS,
        createApp,
        meteorEntryLayout,
        meteorOpacity,
      },
    }
  },
})
