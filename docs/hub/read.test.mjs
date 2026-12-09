// Tests of the rules of the generator that the stubs of real projects can't
// reach: the neighbors of a record, a record behind its
// artifact, the history files, a value outside the vocabulary, a file of
// another schema, the commands taken from the card and the history only.
// Made-up data, no artifacts of real tools.
//
//   node --test docs/hub/read.test.mjs

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { display, readCatalog, readNeighbors, readRecord, shownState } from './read.mjs'
import { render } from './render.mjs'

// A hub in a temporary folder: no git, as the build reads none.
function hub() {
  const root = mkdtempSync(join(tmpdir(), 'hub-'))
  const w = (p, v) => (mkdirSync(join(root, p, '..'), { recursive: true }), writeFileSync(join(root, p), typeof v === 'string' ? v : JSON.stringify(v)))
  const tool = (name, version, record) => {
    w(`plugins/${name}/provenance.json`, { schema: 1, tool: name, version, source: { repository: `octolab/${name}`, tag: `v${version}`, commit: 'a'.repeat(40), path: `skills/${name}` }, digest: { value: 'sha256:' + '0'.repeat(64) } })
    w(`plugins/${name}/skills/${name}/SKILL.md`, `---\nname: ${name}\ndescription: X.\nmetadata:\n  version: ${version}\n  tool: ${name}\n  tool-version-range: ">=${version} <9.0.0"\n---\n`)
    if (record) w(`catalog/${name}/index.json`, record)
  }
  return { root, w, tool }
}

// The commands as skills-action writes them; the page must show them as
// they are. The odd words prove that nothing is derived.
const LINK = {
  url: 'https://skills.octolab.org/tools/x/',
  install: [
    { id: 'claude', command: 'claude plugin marketplace add octolab/skills && claude plugin install x@octolab' },
    { id: 'codex', command: 'codex plugin marketplace add octolab/skills && codex plugin add x@octolab' },
    { id: 'skills', command: 'npx skills add octolab/skills --skill x' },
  ],
}
const pinned = (tag) => [
  { id: 'claude', command: `claude plugin marketplace add octolab/skills#x--${tag} && claude plugin install x@octolab` },
  { id: 'codex', command: `codex plugin marketplace add octolab/skills --ref x--${tag} && codex plugin add x@octolab` },
  { id: 'skills', command: `npx skills add octolab/skills#x--${tag} --skill x` },
]

const record = (tag, extra = {}) => ({
  schema: 1, profile: 'published', repository_id: 7, repository: 'octolab/x', tag, sha: 'b'.repeat(40),
  published_at: '2026-11-01T00:00:00Z', slogan: 'Fresh news', links: { release: `https://github.com/octolab/x/releases/tag/${tag}` },
  publisher: 'octomation/skills-action@v0.3.0',
  project: { name: 'x', title: 'X', about: 'X.', theme: 'dev-workflow', status: 'active' },
  thumb: null, skills: [{ name: 'x', summary: null, platforms: null }], tool_version_range: '>=0.1.0 <0.2.0', platforms: null, surface: null, guide: null,
  digest: 'sha256:' + '0'.repeat(64), link: LINK,
  ...extra,
})

const history = (tag, extra = {}) => ({
  schema: 1, repository_id: 7, tag, sha: 'b'.repeat(40), published_at: '2026-11-01T00:00:00Z', listed_at: '2026-11-02T00:00:00Z',
  slogan: null, links: { release: `https://github.com/octolab/x/releases/tag/${tag}` }, profile: 'published',
  publisher: 'octomation/skills-action@v0.3.0', skills: ['x'], tool_version_range: '>=0.1.0 <0.2.0', install: pinned(tag), ...extra,
})

const NEIGHBORS = {
  brew: { url: 'https://brew.octolab.org/x/', install: [{ id: 'brew', command: 'brew install --formula octolab/tap/x' }], name: 'x', service: true, service_url: 'http://x.localhost:17999/' },
  install: { url: 'https://install.octolab.org/catalog/x', install: [{ id: 'curl', command: 'curl -sSfL https://install.octolab.org/x | sh' }], since: 'v0.1.0', platforms: ['darwin/arm64', 'linux/amd64'] },
  vanity: { url: 'https://go.octolab.org/x', install: [{ id: 'go-install', command: 'go install go.octolab.org/x@v0.1.0' }] },
  changelog: { url: 'https://kamil.samigullin.info/changelog/x-v0.1.0/', slogan: 'From the chronology' },
}

test('only a card of schema 1 with its link is a card', () => {
  // a hand-written record of hub-kit, and the card of schema 2 that
  // skills-action v0.3.0 to v0.3.3 wrote
  assert.equal(readRecord({ schema: 1, repository: 'octolab/x', status: 'active', hub: {} }), null)
  const { digest, link, ...v2 } = record('v0.1.0')
  assert.equal(readRecord({ ...v2, schema: 2 }), null)
  assert.equal(readRecord(null), null)
  assert.equal(readRecord(record('v0.1.0')).form, 'schema 1')
  assert.equal(readRecord(record('v0.1.0'), 'y'), null)
  assert.deepEqual(readRecord(record('v0.1.0')).install, LINK.install)
  assert.equal(shownState(readRecord(record('v0.1.0', { project: { archived: true } })).project), 'archived')
})

// fixtures/display.json: the cases of the rules of display. Rules 1–4 are
// checked here; what's new and the release note come only from the record
// and neighbors.changelog: tested below.
test('the rules of display 1–4 of the package', () => {
  const { cases } = JSON.parse(readFileSync(new URL('fixtures/display.json', import.meta.url)))
  for (const c of cases) {
    const got = display(c.input.record)
    assert.deepEqual(got.description.hidden_by.map((h) => h.rule), c.expected.description.hidden_by.map((h) => h.rule), c.name)
    assert.equal(got.state, c.expected.state, c.name)
  }
})

test('what is new, the release note and the release on GitHub are separate', () => {
  const r = record('v0.1.0')
  assert.deepEqual(display(r).whats_new, { shown: true, value: 'Fresh news', source: 'record' })
  assert.equal(display(r).notes, null)
  assert.equal(display(r).release, 'https://github.com/octolab/x/releases/tag/v0.1.0')
  const n = display({ ...r, slogan: null, neighbors: { changelog: NEIGHBORS.changelog } })
  assert.deepEqual(n.whats_new, { shown: true, value: 'From the chronology', source: 'neighbors.changelog' })
  assert.equal(n.notes, 'https://kamil.samigullin.info/changelog/x-v0.1.0/')
  assert.equal(display({ ...r, slogan: null }).whats_new.shown, false)
})

test('neighbors: what the catalog declared, as it takes it', () => {
  const warnings = []
  const got = readNeighbors({ ...NEIGHBORS, skills: { url: 'https://skills.octolab.org/tools/x/' }, pypi: { url: 'https://pypi.org/x' } }, (m) => warnings.push(m))
  assert.deepEqual(Object.keys(got), ['brew', 'install', 'vanity', 'changelog'])
  // name of the tap is not declared by this catalog: dropped silently
  assert.equal(got.brew.name, undefined)
  assert.equal(got.brew.service, true)
  assert.deepEqual(got.install.platforms, ['darwin/arm64', 'linux/amd64'])
  assert.equal(got.install.host, 'install.octolab.org')
  assert.deepEqual(warnings, [])
})

test('neighbors: a bad fact goes alone, a link without a url goes whole, both with a warning', () => {
  const warnings = []
  const got = readNeighbors({
    brew: { url: 'https://brew.octolab.org:99999/x/', install: [] },
    install: { url: 'http://install.octolab.org/x', since: 'v0.1.0' },
    vanity: { install: [{ id: 'go-install', command: 'go install x@v1' }] },
    changelog: { url: 'https://kamil.samigullin.info/changelog/x/', slogan: 'A slogan far longer than forty-eight characters, so it goes' },
  }, (m) => warnings.push(m))
  assert.deepEqual(Object.keys(got), ['changelog'])
  assert.equal(got.changelog.slogan, undefined)
  assert.equal(warnings.length, 4, warnings.join('\n'))
  // an unknown id is skipped silently; an entry without a command takes the
  // whole list with it, with a warning (the rule every hub applies to the
  // links of its neighbours)
  const odd = readNeighbors({ brew: { url: 'https://brew.octolab.org/x/', install: [{ id: 'nix', command: 'nix profile install x' }, { id: 'brew', command: 'brew install x' }], service: 'yes', future: 1 } }, (m) => warnings.push(m))
  assert.deepEqual(odd.brew.install, [{ id: 'brew', command: 'brew install x' }])
  assert.equal(odd.brew.service, undefined)
  assert.equal(odd.brew.future, undefined)
  assert.equal(warnings.length, 5, warnings.join('\n'))
  const broken = readNeighbors({ brew: { url: 'https://brew.octolab.org/x/', install: [{ id: 'brew' }, { id: 'brew', command: 'brew install x' }] }, install: { url: 'https://install.octolab.org/catalog/x/', platforms: [] } }, (m) => warnings.push(m))
  assert.equal(broken.brew.install, undefined)
  assert.equal(broken.install.platforms, undefined)
  assert.equal(warnings.length, 7, warnings.join('\n'))
  assert.deepEqual(readNeighbors('broken', (m) => warnings.push(m)), {})
  assert.deepEqual(readNeighbors(undefined), {})
})

test('the page shows the neighbours only from the record, and its versions from history/', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', record('v0.1.0', { slogan: null, neighbors: NEIGHBORS }))
  w('history/x/v0.1.0.json', history('v0.1.0', { notes: { url: NEIGHBORS.changelog.url, slogan: 'From the chronology' }, slogan: null }))
  w('history/x/v0.0.9.json', history('v0.0.9', { listed_at: '2026-10-01T00:00:00Z', slogan: 'Older' }))
  w('history/x/v0.0.8.json', history('v0.0.8', { repository_id: 99 }))
  w('history/x/v0.0.7.json', '{ not json')
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  const t = cat.tools[0]
  assert.equal(existsSync(join(root, '.git')), false)
  assert.equal(t.neighbours.brew, 'brew install --formula octolab/tap/x')
  assert.equal(t.neighbours.curl, 'curl -sSfL https://install.octolab.org/x | sh')
  assert.deepEqual(t.neighbours.go, ['go install go.octolab.org/x@v0.1.0'])
  assert.deepEqual(t.neighbours.pages.map((p) => p.host), ['brew.octolab.org', 'install.octolab.org', 'go.octolab.org'])
  assert.deepEqual(t.surfaces, ['local-service'])
  assert.equal(t.slogan, 'From the chronology')
  assert.equal(t.notes, NEIGHBORS.changelog.url)
  assert.deepEqual(t.history.map((h) => h.tag), ['v0.1.0', 'v0.0.9'])
  assert.equal(t.listed_at, '2026-11-02T00:00:00Z')
  assert.equal(cat.warnings.filter((m) => m.startsWith('history/x/')).length, 2, cat.warnings.join('\n'))
  const { home, pages } = render(cat)
  const page = pages.x
  assert.match(page, /href="https:\/\/brew\.octolab\.org\/x\/"/)
  assert.match(page, /href="https:\/\/install\.octolab\.org\/catalog\/x"/)
  assert.match(page, /install\.octolab\.org installs v0\.1\.0</)
  assert.match(page, /Release notes v0\.1\.0/)
  assert.match(page, /Release on GitHub/)
  assert.match(page, /claude plugin marketplace add octolab\/skills#x--v0\.0\.9 &amp;&amp; claude plugin install x@octolab/)
  assert.match(page, /<td>Older<\/td>/)
  assert.doesNotMatch(home + page, /index\.json"/)
})

test('a tool without neighbors and without history renders, with a warning, and no block of a neighbour', () => {
  const { root, tool } = hub()
  tool('x', '0.1.0', record('v0.1.0'))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  const t = cat.tools[0]
  assert.deepEqual(t.neighbours.pages, [])
  assert.equal(t.neighbours.brew, null)
  assert.equal(t.listed_at, null)
  assert.ok(cat.warnings.some((m) => m.includes('no history file for v0.1.0')))
  const page = render(cat).pages.x
  assert.doesNotMatch(page, /In other catalogs|Get the tool|Release notes/)
  assert.match(page, /keeps no history of this tool yet/)
})

test('a record behind its artifact does not lend its release nor its neighbours to the newer version', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.1', record('v0.1.0', { profile: 'derived', slogan: 'Old news', neighbors: NEIGHBORS }))
  w('history/x/v0.1.0.json', history('v0.1.0', { slogan: 'Old news' }))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  const t = cat.tools[0]
  assert.equal(t.version, '0.1.1')
  assert.equal(t.slogan, null)
  assert.equal(t.notes, null)
  assert.equal(t.release, null)
  assert.deepEqual(t.neighbours.pages, [])
  assert.equal(t.neighbours.curl, null)
  assert.ok(cat.warnings.some((m) => m.includes('outdated derived card')))
  // the old version keeps its own slogan in the history
  assert.equal(t.history[0].slogan, 'Old news')
})

test('a theme outside the vocabulary is a shelf of its own, as it is', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', record('v0.1.0', { project: { name: 'x', title: 'X', about: 'X.', theme: 'robotics', kind: 'appliance', status: 'incubating' } }))
  w('history/x/v0.1.0.json', history('v0.1.0'))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  assert.deepEqual(cat.shelfOrder, ['robotics'])
  const { home } = render(cat)
  assert.match(home, /<h3>📦 robotics<\/h3>/)
  assert.match(home, /<span class="badge">appliance<\/span>/)
  assert.match(home, /<span class="badge">incubating<\/span>/)
})

test('an axis value that names a property of an object is still a value as it is', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', record('v0.1.0', { project: { name: 'x', title: 'X', about: 'X.', theme: 'constructor', family: 'constructor', status: 'active' } }))
  w('history/x/v0.1.0.json', history('v0.1.0'))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  assert.deepEqual(cat.shelfOrder, ['constructor'])
  const { home } = render(cat)
  assert.match(home, /<h3>📦 constructor<\/h3>/)
  assert.match(home, /<span class="badge">constructor<\/span>/)
  assert.doesNotMatch(home, /native code/)
})

test('a row shows the release note and the release on GitHub, each on its own', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', record('v0.1.0', { project: { name: 'x', title: 'X', about: 'X.', theme: 'dev-workflow', status: 'experimental' }, neighbors: { changelog: NEIGHBORS.changelog } }))
  w('history/x/v0.1.0.json', history('v0.1.0'))
  const { home } = render(readCatalog({ root, now: '2026-12-05T12:00:00Z' }))
  assert.match(home, /class="row"/)
  assert.match(home, /release notes<\/a>/)
  assert.match(home, /releases\/tag\/v0\.1\.0">release<\/a>/)
})

test('neighbors: a url and a line not of #URL and #Line go, with a warning', () => {
  const warnings = []
  const got = readNeighbors({
    brew: { url: 'https://user@brew.octolab.org/x/', install: [{ id: 'brew', command: 'brew install x' }] },
    install: { url: 'https://install.octolab.org/a b/', since: 'v0.1.0' },
    vanity: { url: 'https://go.octolab.org/x/', install: [{ id: 'go-install', command: 'go\tinstall x@v1' }] },
    changelog: { url: 'https://kamil.samigullin.info/changelog/x/', slogan: ' Padded' },
  }, (m) => warnings.push(m))
  assert.deepEqual(Object.keys(got), ['vanity', 'changelog'])
  assert.equal(got.vanity.install, undefined)
  assert.equal(got.changelog.slogan, undefined)
  assert.equal(warnings.length, 4, warnings.join('\n'))
  const svc = readNeighbors({ brew: { url: 'https://brew.octolab.org/x/', service_url: ' http://x.localhost:1/ ' } }, (m) => warnings.push(m))
  assert.equal(svc.brew.service_url, undefined)
  assert.equal(warnings.length, 5)
})

test('the commands are those of the card and of the history, as they are; none is derived', () => {
  const { root, w, tool } = hub()
  const odd = { url: LINK.url, install: [{ id: 'claude', command: 'claude plugin marketplace add octolab/skills && claude plugin install x@octolab # card' }, { id: 'binary', command: 'xbin skill install --agent claude-code # card' }] }
  tool('x', '0.1.0', record('v0.1.0', { link: odd, surface: { embedded: false, binary: null, mcp: false } }))
  w('history/x/v0.1.0.json', history('v0.1.0', { install: [{ id: 'claude', command: 'claude plugin marketplace add octolab/skills#x--v0.1.0 && claude plugin install x@octolab # history' }] }))
  w('history/x/v0.0.9.json', history('v0.0.9', { install: undefined }))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  const t = cat.tools[0]
  assert.deepEqual(t.install, odd.install)
  const { home, pages } = render(cat)
  // the card: its two commands, no codex and no skills line of its own
  assert.match(pages.x, /claude plugin install x@octolab # card/)
  assert.match(pages.x, /xbin skill install --agent claude-code # card/)
  assert.doesNotMatch(pages.x + home, /codex plugin add|npx skills add/)
  // the hero and the channels take the card's commands
  assert.match(home, /<span class="p">\$<\/span> claude plugin marketplace add octolab\/skills &amp;&amp; claude plugin install x@octolab # card/)
  assert.match(home, /<span class="p">\$<\/span> xbin skill install --agent claude-code # card/)
  // the versions: the history's command, and none for a file without it
  assert.match(pages.x, /<code class="pin">claude plugin marketplace add octolab\/skills#x--v0\.1\.0 &amp;&amp; claude plugin install x@octolab # history<\/code>/)
  assert.doesNotMatch(pages.x, /#x--v0\.0\.9/)
})

test('a package without a card shows no command', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', null)
  w('plugins/x/.claude-plugin/plugin.json', { name: 'x', description: 'X for agents.' })
  tool('y', '0.2.0', (({ digest, link, ...v2 }) => ({ ...v2, schema: 2, project: { name: 'y', title: 'Y', about: 'Y.', theme: 'dev-workflow', status: 'active' } }))(record('v0.2.0')))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  assert.deepEqual(cat.tools.map((t) => t.install), [[], []])
  assert.ok(cat.warnings.some((m) => m.startsWith('x: no card; shown from its plugin.json, without commands')))
  assert.ok(cat.warnings.some((m) => m.startsWith('y: catalog/y/index.json is not a card of schema 1')))
  const { home, pages } = render(cat)
  for (const html of [home, pages.x, pages.y]) {
    assert.doesNotMatch(html, /claude plugin|codex plugin|npx skills|skill install --agent/)
  }
  assert.doesNotMatch(pages.x, /Install the skills/)
  assert.match(home, /none of these tools has a card with its commands yet/)
})

test('a card behind its artifact shows no command: its commands are of another version', () => {
  const { root, tool } = hub()
  tool('x', '0.1.1', record('v0.1.0'))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  assert.deepEqual(cat.tools[0].install, [])
  assert.doesNotMatch(render(cat).pages.x, /claude plugin/)
})

test('a tool without a card shows no command of its versions either, as its warning says', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', null)
  w('history/x/v0.1.0.json', history('v0.1.0'))
  w('history/x/v0.0.9.json', history('v0.0.9'))
  const cat = readCatalog({ root, now: '2026-12-05T12:00:00Z' })
  const t = cat.tools[0]
  assert.deepEqual(t.history.map((h) => h.tag), ['v0.1.0', 'v0.0.9'])
  assert.deepEqual(t.history.map((h) => h.install), [[], []])
  assert.ok(cat.warnings.some((m) => m.startsWith('x: no card; shown from its plugin.json, without commands')))
  const { home, pages } = render(cat)
  assert.match(pages.x, /<td><code>v0\.0\.9<\/code><\/td>/)
  for (const html of [home, pages.x]) assert.doesNotMatch(html, /claude plugin marketplace add|codex plugin marketplace add|npx skills add/)
})

test('the versions say what a pin does, and the channels name the tool of their example', () => {
  const { root, w, tool } = hub()
  tool('x', '0.1.0', record('v0.1.0'))
  w('history/x/v0.1.0.json', history('v0.1.0'))
  const { home, pages } = render(readCatalog({ root, now: '2026-12-05T12:00:00Z' }))
  assert.match(pages.x, /pins the whole catalog <code>octolab<\/code>.*source doesn't match.*claude plugin marketplace remove octolab/)
  assert.match(pages.x, /PowerShell 7 or later, cmd, bash or zsh/)
  assert.match(home, /<b>Claude Code<\/b><p>For example, x:<\/p><div class="cmd">claude plugin marketplace add octolab\/skills &amp;&amp; claude plugin install x@octolab<\/div>/)
  assert.match(home, /PowerShell 7 or later, cmd, bash or zsh/)
})
