import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const BASE = join(ROOT, 'Vivace-Tutti')
const FEATURES = ['Vivace-Prelude', 'Vivace-Coda', 'Vivace-Solo', 'Vivace-Mascherata']

function readJson(file) { return JSON.parse(readFileSync(file, 'utf8')) }

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

const FORBIDDEN = [
  /\bctx\.connection\b/,
  /\bctx\.sessions(?:\.|\?\.)/,
  /\bctx\.agents(?:\.|\?\.)/,
  /\bctx\.sessionPersistence\b/,
  /\bctx\.workspaceRegistry\b/,
  /\bctx\.systemPrompt\b/,
  /\bctx\.slots\b/,
  /\bctx\.contextMenus\b/,
  /\bctx\.uiWorkspace\b/,
  /\bctx\.locale\.getSnapshot\b/,
  /\bctx\.on\s*\(/,
  /\bctx\.inject\s*\(/,
  /\bctx\.provide\s*\(/,
  /['"]agent\/pre-step['"]/,
  /['"]session\/disposed['"]/,
  /['"]workspace\/session-unarchiving['"]/,
  /['"]@deepseek-ai\//,
]

test('base is the only Vivace package declaring an engines.dsh range', () => {
  const basePkg = readJson(join(BASE, 'package.json'))
  assert.equal(basePkg.name, 'dsh-vivace-tutti')
  assert.equal(basePkg.engines?.dsh, '^0.4.0-rc.1')
  for (const file of ['README.md', 'CALLING-RULES.md', 'index.js', 'client.js', 'lib/core.js', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg']) {
    assert.equal(existsSync(join(BASE, file)), true, `missing ${file}`)
  }
  for (const entry of ['index.js', 'lib/core.js', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'README.md', 'CALLING-RULES.md']) {
    assert.equal(basePkg.files.includes(entry), true, `manifest files misses ${entry}`)
  }
})

test('feature plugins depend on dsh-vivace-tutti and never declare engines.dsh', () => {
  for (const folder of FEATURES) {
    const dir = join(ROOT, folder)
    const pkg = readJson(join(dir, 'package.json'))
    assert.equal(pkg.engines?.dsh, undefined, `${folder} must not declare engines.dsh`)
    assert.equal(pkg.peerDependencies?.['dsh-vivace-tutti'], '^0.2.0', `${folder} must depend on the 0.2.x base`)
    assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
    assert.equal(pkg.dsh?.client?.platform, 'web')
    assert.equal(pkg.dsh?.client?.inject, undefined, `${folder} must not depend on official client packages directly`)
    assert.ok(pkg.exports?.['./client'])
    assert.ok(pkg.exports?.['./locale/*.json'])
    assert.ok(pkg.exports?.['./icon'])
  }
})

test('feature plugin code uses only the vivace service and local helpers', () => {
  for (const folder of FEATURES) {
    for (const file of ['index.js', 'client.js']) {
      const source = stripComments(readFileSync(join(ROOT, folder, file), 'utf8'))
      for (const pattern of FORBIDDEN) {
        const hit = source.match(pattern)
        assert.equal(hit, null, `${folder}/${file} still reaches DSH directly: ${hit?.[0] ?? pattern}`)
      }
      assert.match(source, /inject\s*=\s*\['vivace'\]/, `${folder}/${file} must inject only vivace`)
      assert.match(source, /ctx\.get\(['"]vivace['"]\)/, `${folder}/${file} must read the vivace service`)
    }
  }
})
