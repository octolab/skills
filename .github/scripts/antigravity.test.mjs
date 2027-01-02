import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkInstalled, checkReport, oldTag, plugin } from './antigravity.mjs'

const native = '.antigravity-plugin/plugin.json'
const warning = {
  severity: 'warning',
  file: native,
  message: 'no version: the plugin marketplace in Antigravity doesn\'t list a plugin without one. Add a "version", such as "1.0.0"',
}

test('the bundle permits only the versionless listing warning, a release permits none', () => {
  const bundle = { name: 'hugs', bundle: true, skills: ['hugs'] }
  const release = { ...bundle, bundle: false }
  const report = { name: 'hugs', components: { skills: 1 }, manifest: native, findings: [{ severity: 'note' }] }
  checkReport(report, release)
  report.findings.push(warning)
  checkReport(report, bundle)
  assert.throws(() => checkReport(report, release))
  assert.throws(() => checkReport({ ...report, components: { skills: 0 } }, bundle))
  for (const extra of [{ ...warning, severity: 'error' }, { ...warning, file: 'other' }, { ...warning, message: 'the body is 24919 bytes' }]) {
    assert.throws(() => checkReport({ ...report, findings: [extra] }, bundle))
    assert.throws(() => checkReport({ ...report, findings: [warning, extra] }, bundle))
  }
})

test('a historical tag uses conversion, a republished plugin on main must match both manifests', t => {
  const root = mkdtempSync(join(tmpdir(), 'check-native-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'plugins/hugs-it')
  const manifest = { name: 'hugs-it', version: '0.3.1' }
  const save = (path, data) => writeFileSync(join(dir, path), JSON.stringify(data))
  mkdirSync(join(dir, 'skills/hugs-it'), { recursive: true })
  mkdirSync(join(dir, '.claude-plugin'))
  save('.claude-plugin/plugin.json', manifest)
  save('provenance.json', { version: '0.3.1', publisher: 'octolab/skills/.github/actions/publish@' + 'a'.repeat(40) })
  assert.equal(plugin('hugs-it', oldTag, root).source, 'claude-code')
  save('provenance.json', { version: '0.3.1', publisher: 'octomation/skills-action@v0.6.0' })
  assert.equal(plugin('hugs-it', oldTag, root).source, 'claude-code')
  assert.throws(() => plugin('hugs-it', 'hugs-it--v0.4.0', root))
  mkdirSync(join(dir, '.antigravity-plugin'))
  assert.throws(() => plugin('hugs-it', 'main', root), /ENOENT/)
  save(native, { ...manifest, name: 'other' })
  assert.throws(() => plugin('hugs-it', 'main', root))
  save(native, manifest)
  assert.equal(plugin('hugs-it', 'main', root).source, 'antigravity')
  assert.throws(() => plugin('hugs-it', oldTag, root), /immutable/)
  rmSync(join(dir, '.antigravity-plugin'), { recursive: true })
  save('provenance.json', { version: '0.3.1', publisher: 'octomation/skills-action@v0.7.0' })
  assert.throws(() => plugin('hugs-it', 'main', root), /missing/)
})

test('the Hugs bundle installs six members and its index without a version', () => {
  const hugs = plugin('hugs', 'main')
  assert.equal(hugs.version, undefined)
  assert.deepEqual(hugs.skills, ['brew', 'changelog', 'hugs', 'install', 'it', 'skills', 'vanity'])
})

test('duplicate skill names stay with the right plugin and native installs must not use conversion', () => {
  const tools = ['maintainer', 'reminders'].map(name => ({ ...plugin(name, 'main'), source: 'antigravity' }))
  const list = tools.map(p => ({ ...p, path: p.dir, enabled: true }))
  for (const tool of tools) assert.ok(tool.skills.includes('cli'))
  checkInstalled(list, tools)
  for (const change of [{ enabled: false }, { source: 'claude-code' }, { skills: ['cli'] }, { version: 'local' }]) {
    assert.throws(() => checkInstalled([{ ...list[0], ...change }, list[1]], tools))
  }
  assert.throws(() => checkInstalled(list.slice(0, 1), tools))
})

test('a native bundle writer requires the compatible reader in the showcase', () => {
  const writer = readFileSync('.github/workflows/cd.bundles.yml', 'utf8')
  const reader = readFileSync('.github/actions/reader/action.yml', 'utf8')
  if (!/uses: octolab\/hugs@[a-f0-9]{40} # v0\.[0-3]\.\d+$/m.test(writer)) {
    assert.doesNotMatch(reader, /uses: octomation\/skills-action@[a-f0-9]{40} # v0\.[0-6]\.\d+$/m)
  }
})
