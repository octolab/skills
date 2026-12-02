// node --test docs/catalog.test.mjs: the data of the site, on the real
// catalog and on small catalogs made up for each rule.
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { canonical } from '../.github/scripts/hub-kit.mjs'
import { compareVersions, frontmatter, hubPresence, latestFirst, loadCatalog, missingOnHubs, presenceFrom, tierOf } from './catalog.mjs'
import { HERO, TIERS } from './tiers.mjs'

const SKILL = (name, tool, version, range = `>=${version} <0.2.0`) => `---
name: ${name}
description: >-
  Folded
  description.
metadata:
  version: "${version}"
  tool: ${tool}
  tool-version-range: "${range}"
---

# ${name}
`

// A record of the demo tool in the form of hub-kit; publisher "maintainer"
// unless the test says otherwise.
const record = (name = 'demo', { hub = {}, ...fields } = {}) => ({
  schema: 1,
  name,
  repository: `octolab/${name}`,
  title: name,
  emoji: '🧪',
  tagline: 'T',
  summary: 'S',
  site: `https://${name}.octolab.org/`,
  changelog: `https://${name}.octolab.org/changelog/v{version}/`,
  kind: 'tool',
  status: 'active',
  icon: null,
  og: null,
  hub: { install: `brew install --formula octolab/tap/${name}`, skills: { [name]: 'Does demo things.' }, ...hub },
  publisher: 'maintainer',
  ...fields,
})

// A catalog with the demo tool published at 0.1.0 with the given skills and
// described by the given records (a record of null: none).
function fixture({ published = ['demo'], version = '0.1.0', range, records = { demo: record() }, recorded } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'catalog-'))
  writeFileSync(join(root, 'catalog.json'), JSON.stringify({ marketplace: { name: 'octolab' } }))
  const base = join(root, 'plugins', 'demo')
  for (const name of published) {
    mkdirSync(join(base, 'skills', name), { recursive: true })
    writeFileSync(join(base, 'skills', name, 'SKILL.md'), SKILL(name, 'demo', version, range))
  }
  mkdirSync(join(base, '.claude-plugin'), { recursive: true })
  writeFileSync(join(base, '.claude-plugin', 'plugin.json'), JSON.stringify({ name: 'demo', description: 'Teach your agent the demo CLI', homepage: 'https://demo.example.org/' }))
  writeFileSync(join(base, 'provenance.json'), JSON.stringify({
    version, source: { repository: 'octolab/demo', tag: `v${version}`, path: 'skills/demo' },
    digest: { value: 'sha256:aaaa' }, ...(recorded && { skills: recorded }),
  }))
  for (const [name, r] of Object.entries(records)) {
    if (r === null) continue
    mkdirSync(join(root, 'catalog', name), { recursive: true })
    writeFileSync(join(root, 'catalog', name, 'index.json'), typeof r === 'string' ? r : canonical(r))
  }
  return root
}

// No git in a fixture: nothing to verify, nothing hidden. The tap holds every
// formula a fixture names; the install hub holds nothing.
const HUBS_HOLD = { tap: new Set(['demo', 'later']), install: new Set(), unreadable: {} }
const load = (root, opts = {}) => loadCatalog(root, { hero: [], hidden: new Map(), hubs: HUBS_HOLD, ...opts })

test('frontmatter: reads what the publisher accepts', () => {
  const fm = frontmatter(SKILL('demo', 'demo', '0.1.0'))
  assert.equal(fm.description, 'Folded description.')
  assert.equal(fm.metadata.version, '0.1.0')
  assert.equal(fm.metadata['tool-version-range'], '>=0.1.0 <0.2.0')
  assert.equal(frontmatter(SKILL('demo', 'demo', '0.1.0').replaceAll('\n', '\r\n')).metadata.tool, 'demo', 'CRLF')
  const folded = frontmatter('---\nname: demo\nmetadata:\n  version: "0.1.0"\n\n  tool-version-range: >-\n    >=0.1.0\n    <0.2.0\n---\n')
  assert.equal(folded.metadata['tool-version-range'], '>=0.1.0 <0.2.0', 'a folded value in the map, after a blank line')
  assert.throws(() => frontmatter('# no frontmatter'), /must start with a --- frontmatter line/)
})

test('compareVersions: semver precedence, prereleases included', () => {
  const sorted = ['1.0.0', '1.0.0-rc.1', '0.10.0', '1.0.0-alpha.1', '0.9.1', '1.0.0-alpha'].sort(compareVersions)
  assert.deepEqual(sorted, ['0.9.1', '0.10.0', '1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-rc.1', '1.0.0'])
})

// The migration of the cards of docs/products.mjs and the texts of
// catalog.json into maintainer records, frozen in fixtures/migration/ as the
// catalog stood on 2026-12-01: the records, and per plugin its provenance,
// its plugin.json and the range of each skill. No SKILL.md lies there (the
// skills CLI would find it): the test writes them into a copy.
const MIGRATION = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'migration')
function migration() {
  const root = mkdtempSync(join(tmpdir(), 'migration-'))
  cpSync(MIGRATION, root, { recursive: true })
  for (const [tool, p] of Object.entries(JSON.parse(readFileSync(join(MIGRATION, 'plugins.json'), 'utf8')))) {
    const base = join(root, 'plugins', tool)
    mkdirSync(join(base, '.claude-plugin'), { recursive: true })
    writeFileSync(join(base, 'provenance.json'), JSON.stringify(p.provenance))
    writeFileSync(join(base, '.claude-plugin', 'plugin.json'), JSON.stringify(p.plugin))
    for (const [skill, range] of Object.entries(p.skills)) {
      mkdirSync(join(base, 'skills', skill), { recursive: true })
      writeFileSync(join(base, 'skills', skill, 'SKILL.md'), SKILL(skill, tool, p.provenance.version, range))
    }
  }
  return root
}

test('the migration: the three tools of 2026-12-01, each described, every skill summarized, no warning', () => {
  const hubs = { tap: new Set(['indexit', 'maintainer', 'reminders']), install: new Set(), unreadable: {} }
  const c = loadCatalog(migration(), { hidden: new Map(), hubs })
  assert.deepEqual(c.warnings, [])
  assert.deepEqual(c.tiers.map((t) => [t.id, t.tools.map((x) => x.tool)]), [['products', ['indexit', 'maintainer', 'reminders']], ['tools', []], ['new', []], ['earlier', []]])
  assert.deepEqual(c.hero.map((t) => t.tool), HERO)
  for (const t of c.tools) {
    assert.ok(t.described && t.embedded && t.install && t.guide && t.releaseNotes, t.tool)
    assert.equal(t.skills[0].name, t.tool, 'the main skill comes first')
    assert.ok(t.skills.every((s) => s.summary), `${t.tool}: a summary for every skill`)
    assert.ok(t.range, `${t.tool} states the binaries it supports`)
  }
  const reminders = c.tools.find((t) => t.tool === 'reminders')
  assert.equal(reminders.binary, 'remindersctl', 'the binary is not always named after the tool')
  assert.deepEqual(reminders.skills.map((s) => s.name), ['reminders', 'sync'])
  assert.equal(reminders.releaseNotes, 'https://reminders.octolab.org/changelog/v0.1.0/')
  assert.equal(c.tools.find((t) => t.tool === 'maintainer').tagline, 'Keep the little things moving.')
})

// The live catalog, as a deployment builds it: it fails only on a maintainer's
// error, which loadCatalog throws. A publisher's problem, such as the first
// publication of a tool without a record, is one of the documented fallbacks.
const FALLBACK = /^(?:catalog\/|plugins\/|docs\/tiers\.mjs: the hero names |[a-z0-9-]+(?: is left out|: no valid |: the name of a section|: ".*" is not shown))/
test('the live catalog: no maintainer error, and every warning a documented fallback', () => {
  const c = loadCatalog(undefined, { hidden: new Map(), hubs: null })
  for (const t of c.tools) {
    assert.equal(t.tier === 'new', !t.described, `${t.tool}: just published exactly when it has no record`)
    if (t.skills.some((s) => s.name === t.tool)) assert.equal(t.skills[0].name, t.tool, 'the main skill comes first')
  }
  for (const w of c.warnings) assert.match(w, FALLBACK)
})

test('a published tool shows with the data of its release and its record', () => {
  const c = load(fixture())
  assert.equal(c.tools.length, 1)
  const [t] = c.tools
  assert.equal(t.version, '0.1.0')
  assert.equal(t.tier, 'products')
  assert.equal(t.catalogTag, 'demo--v0.1.0')
  assert.equal(t.homepage, 'https://demo.octolab.org/', 'the site of the record wins over plugin.json')
  assert.equal(t.releaseNotes, 'https://demo.octolab.org/changelog/v0.1.0/')
  assert.equal(t.embedded, false, 'a record that does not say so does not embed')
  assert.equal(t.binary, 'demo', 'the binary is the tool unless the record names one')
  assert.deepEqual(t.skills.map((s) => [s.id, s.digest, s.summary]), [['demo:demo', 'sha256:aaaa', 'Does demo things.']])
  assert.equal(t.published, null, 'no git history, no date')
  assert.deepEqual(t.history, [])
  assert.deepEqual(c.warnings, [])
})

test('the binary and the embedded skill come from the record', () => {
  const [t] = load(fixture({ records: { demo: record('demo', { hub: { binary: 'democtl', embedded: true } }) } })).tools
  assert.equal(t.binary, 'democtl')
  assert.equal(t.embedded, true)
})

test('an exact range and a prerelease are shown as published', () => {
  const c = load(fixture({ version: '0.0.2', range: '=0.0.2' }))
  assert.equal(c.tools[0].range, '=0.0.2')
  assert.equal(load(fixture({ version: '1.0.0-rc.1', range: '=1.0.0-rc.1' })).tools[0].version, '1.0.0-rc.1')
})

test('a published tool without a record shows as just published, from its plugin', () => {
  const c = load(fixture({ records: {} }))
  const [t] = c.tools
  assert.equal(t.tier, 'new')
  assert.equal(t.described, false)
  assert.equal(t.summary, 'Teach your agent the demo CLI')
  assert.equal(t.homepage, 'https://demo.example.org/')
  assert.equal(t.embedded, null, 'neither claimed nor denied')
  assert.equal(t.install, null)
  assert.equal(t.skills[0].summary, null)
  assert.match(c.warnings.join('\n'), /demo: no valid catalog\/demo\/index\.json; shown under "Just published"/)
})

test('a broken record of a publisher is a warning; the tool shows as just published', () => {
  const r = record('demo', { publisher: 'octomation/skills-action@v0.3.0' })
  for (const text of [canonical({ ...r, status: 'dead' }), JSON.stringify(r) + '\n']) {
    const c = load(fixture({ records: { demo: text } }))
    assert.equal(c.tools[0].tier, 'new')
    assert.ok(c.warnings.some((w) => w.startsWith('catalog/demo/index.json: ')), c.warnings.join('\n'))
  }
})

test('a broken maintainer record stops the build', () => {
  assert.throws(() => load(fixture({ records: { demo: canonical({ ...record(), status: 'dead' }) } })), /catalog\/demo\/index\.json: status must be one of/)
  assert.throws(() => load(fixture({ records: { demo: JSON.stringify(record()) } })), /catalog\/demo\/index\.json: not in canonical form/)
  assert.throws(() => load(fixture({ records: { demo: '{ not json' } })), /catalog\/demo\/index\.json: not JSON/, 'a file that does not say is the maintainer\'s')
  assert.throws(() => load(fixture({ records: { demo: record('other') } })), /catalog\/demo\/index\.json: name is other, not demo/)
})

test('a maintainer record needs an emoji, an install command and a summary for every skill it lists', () => {
  assert.throws(() => load(fixture({ records: { demo: record('demo', { emoji: null }) } })), /demo\/index\.json: emoji is required/)
  assert.throws(() => load(fixture({ records: { demo: record('demo', { hub: { install: undefined } }) } })), /hub\.install is required/)
  assert.throws(() => load(fixture({ records: { demo: record('demo', { hub: { 'extra-skills': ['review'] } }) } })), /hub\.skills\.review is missing/)
  assert.throws(() => load(fixture({ records: { demo: record('demo', { hub: { skills: { demo: 'x', stray: 'y' } } }) } })), /hub\.skills\.stray is neither demo nor one of its extra-skills/)
})

test('the same problems in a publisher record are warnings, and the card shows what it has', () => {
  const r = record('demo', { emoji: null, publisher: 'octomation/skills-action@v0.3.0', hub: { 'extra-skills': ['review'] } })
  const c = load(fixture({ records: { demo: r } }))
  assert.equal(c.tools[0].tier, 'products')
  assert.equal(c.tools[0].emoji, null)
  assert.match(c.warnings.join('\n'), /emoji is required[\s\S]*hub\.skills\.review is missing/)
})

test('a maintainer record is checked before its tool publishes', () => {
  const records = { demo: record(), later: record('later', { emoji: null }) }
  assert.throws(() => load(fixture({ records })), /catalog\/later\/index\.json: emoji is required/)
  assert.deepEqual(load(fixture({ records: { demo: record(), later: record('later') } })).tools.map((t) => t.tool), ['demo'], 'a record without a plugin does not show')
})

test('a published skill the record does not describe shows without a summary, with a warning', () => {
  const c = load(fixture({ published: ['demo', 'stray'] }))
  assert.deepEqual(c.tools[0].skills.map((s) => [s.name, s.summary]), [['demo', 'Does demo things.'], ['stray', null]])
  assert.match(c.warnings.join('\n'), /plugins\/demo\/skills\/stray: published, but catalog\/demo\/index\.json has no summary/)
})

test('skills: the main one first, then as the record lists the extra skills', () => {
  const r = record('demo', { hub: { 'extra-skills': ['zeta', 'alpha'], skills: { demo: 'd', zeta: 'z', alpha: 'a' } } })
  const c = load(fixture({ published: ['alpha', 'demo', 'zeta'], records: { demo: r } }))
  assert.deepEqual(c.tools[0].skills.map((s) => s.name), ['demo', 'zeta', 'alpha'])
})

test('a tool named after a section of the page is anchored apart', () => {
  const root = fixture()
  const base = join(root, 'plugins', 'install')
  mkdirSync(join(base, 'skills', 'install'), { recursive: true })
  writeFileSync(join(base, 'skills', 'install', 'SKILL.md'), SKILL('install', 'install', '0.1.0'))
  writeFileSync(join(base, 'provenance.json'), JSON.stringify({ version: '0.1.0', source: { repository: 'octolab/install', tag: 'v0.1.0', path: 'skills/install' } }))
  const c = load(root)
  assert.equal(c.tools.find((t) => t.tool === 'install').anchor, 'tool-install')
  assert.match(c.warnings.join('\n'), /install: the name of a section of the page/)
})

test('tiers come from the record', () => {
  assert.equal(tierOf(null), 'new')
  assert.equal(tierOf(record()), 'products')
  assert.equal(tierOf(record('demo', { site: null })), 'tools')
  for (const status of ['template', 'experimental']) assert.equal(tierOf(record('demo', { status })), 'tools', status)
  for (const status of ['legacy', 'fork', 'archived', 'personal']) assert.equal(tierOf(record('demo', { status })), 'earlier', status)
  const c = load(fixture({ records: { demo: record('demo', { status: 'fork' }) } }))
  assert.deepEqual(c.tiers.map((t) => [t.id, t.tools.length]), [['products', 0], ['tools', 0], ['new', 0], ['earlier', 1]])
  assert.equal(c.tiers.at(-1).collapsed, true)
})

test('inside a tier the latest release comes first', () => {
  const tools = [{ tool: 'b', published: '2026-11-01' }, { tool: 'a', published: null }, { tool: 'c', published: '2026-11-30' }, { tool: 'd', published: '2026-11-01' }]
  assert.deepEqual(tools.sort(latestFirst).map((t) => t.tool), ['c', 'b', 'd', 'a'])
})

test('the hero: at most three names the catalog holds, in their order', () => {
  assert.deepEqual(load(fixture(), { hero: ['demo'] }).hero.map((t) => t.tool), ['demo'])
  assert.throws(() => load(fixture(), { hero: ['demo', 'a', 'b', 'c'] }), /HERO names 4 tools, at most 3/)
  assert.throws(() => load(fixture(), { hero: ['ghost'] }), /HERO names ghost, which has neither plugins\/ghost\/ nor catalog\/ghost\//)
  assert.throws(() => load(fixture(), { hero: ['demo', 'demo'] }), /HERO names a tool twice/)
  const later = load(fixture({ records: { demo: record(), later: record('later') } }), { hero: ['later', 'demo'] })
  assert.deepEqual(later.hero.map((t) => t.tool), ['demo'])
  assert.match(later.warnings.join('\n'), /the hero names later, which the page does not show/)
})

test('the copy of the tiers is the maintainer\'s: a missing tier stops the build', () => {
  assert.throws(() => load(fixture(), { tiers: TIERS.slice(1) }), /TIERS must hold products, tools, new, earlier/)
  assert.throws(() => load(fixture(), { tiers: TIERS.map((t) => ({ ...t, lead: '' })) }), /TIERS products: lead is required/)
})

test('a tool whose provenance is not verified is left out, with the reason', () => {
  const root = fixture()
  const c = load(root, { hidden: new Map([['demo', ['plugins/demo@abcdef1: bypass: written by x[bot]']]]) })
  assert.deepEqual(c.tools, [])
  assert.match(c.warnings.join('\n'), /demo is left out, its provenance is not verified: plugins\/demo@abcdef1: bypass/)
  rmSync(root, { recursive: true })
})

test('the install line shows only once the tap holds its formula', () => {
  const root = fixture()
  assert.equal(load(root).tools[0].install, 'brew install --formula octolab/tap/demo')
  const later = load(root, { hubs: { tap: new Set(['other']), install: new Set(), unreadable: {} } })
  assert.equal(later.tools[0].install, null)
  assert.match(later.warnings.join('\n'), /demo: "brew install --formula octolab\/tap\/demo" is not shown: octolab\/homebrew-tap has no Formula\/demo\.rb on main yet/)
  const unread = load(root, { hubs: { tap: null, install: null, unreadable: { tap: 'octolab/homebrew-tap: Formula/ on main is not readable (HTTP 403)' } } })
  assert.equal(unread.tools[0].install, null, 'a hub that cannot be read shows nothing that names it')
  assert.match(unread.warnings.join('\n'), /HTTP 403/)
  assert.equal(load(root, { hubs: null }).tools[0].install, null, 'no answer, no line')
})

test('a line that names no other hub shows as it is; install.octolab.org needs its script', () => {
  const hubs = { tap: new Set(['demo']), install: new Set(['demo']), unreadable: {} }
  assert.deepEqual(missingOnHubs('go install go.octolab.org/demo/cmd/...@latest', null), [])
  assert.deepEqual(missingOnHubs('curl -sSfL https://install.octolab.org/demo | sh', hubs), [])
  assert.deepEqual(missingOnHubs('curl -sSfL https://install.octolab.org/other | sh', hubs), ['octolab/install has no dist/other on main yet'])
  assert.deepEqual(missingOnHubs('brew install octolab/homebrew-tap/demo', hubs), [])
  const go = load(fixture({ records: { demo: record('demo', { hub: { install: 'go install go.octolab.org/demo@latest' } }) } }), { hubs: null })
  assert.equal(go.tools[0].install, 'go install go.octolab.org/demo@latest')
})

test('hubPresence lists Formula/ of the tap and dist/ of install on main, with the token, or says why not', async () => {
  const listings = {
    'https://api.github.com/repos/octolab/homebrew-tap/contents/Formula?ref=main': [{ name: 'demo.rb', type: 'file' }, { name: 'README.md', type: 'file' }, { name: 'sub', type: 'dir' }],
    'https://api.github.com/repos/octolab/install/contents/dist?ref=main': [{ name: 'demo', type: 'file' }, { name: 'tools', type: 'dir' }],
  }
  const asked = []
  const hubs = await hubPresence({ get: async (url, token) => { asked.push(token); return listings[url] }, token: 't', env: {} })
  assert.deepEqual(asked, ['t', 't'])
  assert.deepEqual([...hubs.tap], ['demo'])
  assert.deepEqual([...hubs.install], ['demo'])
  const failing = await hubPresence({ get: async () => { throw new Error('HTTP 403') }, env: {} })
  assert.equal(failing.tap, null)
  assert.match(failing.unreadable.tap, /octolab\/homebrew-tap: Formula\/ on main is not readable \(HTTP 403\)/)
})

test('HUB_PRESENCE answers for an offline build; a malformed one stops it', async () => {
  const hubs = await hubPresence({ get: async () => assert.fail('no request offline'), env: { HUB_PRESENCE: '{"tap":["demo"]}' } })
  assert.deepEqual([...hubs.tap], ['demo'])
  assert.equal(hubs.install, null)
  assert.match(hubs.unreadable.install, /not in HUB_PRESENCE/)
  assert.throws(() => presenceFrom('{'), /HUB_PRESENCE is not JSON/)
  assert.throws(() => presenceFrom('[]'), /must map tap and install/)
})

test('every publisher fallback is one the live test accepts', () => {
  const root = fixture({ published: ['demo', 'stray'], records: { demo: record('demo', { publisher: 'octomation/skills-action@v0.3.0', emoji: null }) } })
  const add = (tool, provenance, skill = SKILL(tool, tool, '0.1.0')) => {
    mkdirSync(join(root, 'plugins', tool, 'skills', tool), { recursive: true })
    writeFileSync(join(root, 'plugins', tool, 'skills', tool, 'SKILL.md'), skill)
    writeFileSync(join(root, 'plugins', tool, 'provenance.json'), provenance)
  }
  const prov = (tool) => JSON.stringify({ version: '0.1.0', source: { repository: `octolab/${tool}`, tag: 'v0.1.0', path: `skills/${tool}` } })
  add('install', prov('install'), '# no frontmatter')
  add('broken', '{')
  add('gone', prov('gone'))
  mkdirSync(join(root, 'catalog', 'empty'), { recursive: true })
  writeFileSync(join(root, 'catalog', 'bad.json'), '{}')
  mkdirSync(join(root, 'catalog', 'gone'), { recursive: true })
  writeFileSync(join(root, 'catalog', 'gone', 'index.json'), canonical(record('gone', { publisher: 'octomation/skills-action@v0.3.0', status: 'dead' })))
  const c = load(root, { hero: ['gone'], hidden: new Map([['gone', ['plugins/gone/x@abcdef1: bypass: …']]]), hubs: { tap: new Set(), install: new Set(), unreadable: {} } })
  assert.ok(c.warnings.length >= 9, c.warnings.join('\n'))
  for (const w of c.warnings) assert.match(w, FALLBACK)
})
