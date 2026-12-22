import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { actionsCheck, builtErrors, catalogErrors, expectedSite, expectedTools, pagesCheck, readManifest, settingsCheck, showcase, siteCheck, smoke, smokeOnce, uncarded } from './pages.mjs'

const SITE = 'https://skills.octolab.org/'
const FALLBACK = 'https://octolab.github.io/skills/'
const TOOLS = [{ tool: 'indexit', version: '0.4.2' }, { tool: 'maintainer', version: '0.6.1' }]

test('expectedSite: the custom domain, the project and the user site', () => {
  assert.equal(expectedSite({ cname: 'skills.octolab.org' }, 'octolab/skills'), SITE)
  assert.equal(expectedSite(null, 'octolab/skills'), FALLBACK)
  assert.equal(expectedSite({}, 'OctoLab/octolab.github.io'), 'https://octolab.github.io/')
  assert.equal(expectedSite(null, null), null)
})

test('pagesCheck: refuses a domain that settings.json does not expect', () => {
  const pages = { cname: 'skills.octolab.org' }
  assert.deepEqual(pagesCheck('https://skills.octolab.org', pages, 'octolab/skills'), [])
  assert.match(pagesCheck(FALLBACK, pages, 'octolab/skills')[0], /expects https:\/\/skills\.octolab\.org\//)
  assert.match(pagesCheck('', pages, 'octolab/skills')[0], /configure-pages/)
  assert.match(pagesCheck('http://skills.octolab.org/', pages, 'octolab/skills')[0], /Enforce HTTPS/)
})

test('actionsCheck: SHA pinning as settings.json declares passes, otherwise fails with the command', () => {
  const policy = { sha_pinning_required: true }
  assert.deepEqual(actionsCheck({ enabled: true, allowed_actions: 'all', sha_pinning_required: true }, policy, 'octolab/skills')[0], 'ok')
  const [status, msg] = actionsCheck({ enabled: true, allowed_actions: 'selected', sha_pinning_required: false }, policy, 'octolab/skills')
  assert.equal(status, 'fail')
  assert.match(msg, /sha_pinning_required is false, \.github\/settings\.json wants true/)
  assert.match(msg, /run: gh api -X PUT repos\/octolab\/skills\/actions\/permissions -F enabled=true -f allowed_actions=selected -F sha_pinning_required=true$/)
  assert.match(actionsCheck({ enabled: true }, policy, 'octolab/skills')[1], /allowed_actions=all /)
  assert.equal(actionsCheck({ sha_pinning_required: true }, {}, 'octolab/skills'), null)
})

test('actionsCheck: a token without administration is a note, another error fails', () => {
  const policy = { sha_pinning_required: true }
  const denied = Object.assign(new Error('Command failed'), { stderr: 'gh: Resource not accessible by integration (HTTP 403)' })
  assert.equal(actionsCheck(denied, policy, 'octolab/skills')[0], 'note')
  const forbidden = Object.assign(new Error('Command failed'), { stderr: 'gh: Forbidden (HTTP 403)' })
  assert.equal(actionsCheck(forbidden, policy, 'octolab/skills')[0], 'note')
  for (const code of [401, 404, 500]) {
    const e = Object.assign(new Error('Command failed'), { stderr: `gh: Error (HTTP ${code})` })
    assert.equal(actionsCheck(e, policy, 'octolab/skills')[0], 'fail', `HTTP ${code}`)
  }
  assert.equal(actionsCheck(new Error('gh: command not found'), policy, 'octolab/skills')[0], 'fail')
})

test('settingsCheck: the Pages source, domain and HTTPS as settings.json declares', () => {
  const want = { cname: 'skills.octolab.org', https_enforced: true, build_type: 'workflow' }
  const good = { build_type: 'workflow', cname: 'skills.octolab.org', https_enforced: true, protected_domain_state: 'verified' }
  assert.deepEqual(settingsCheck(good, want, 'octolab/skills'), [])
  assert.deepEqual(settingsCheck(good, undefined, 'octolab/skills'), [])
  assert.match(settingsCheck({ ...good, build_type: 'legacy' }, want, 'octolab/skills')[0], /Source: GitHub Actions/)
  assert.match(settingsCheck({ ...good, cname: null }, want, 'octolab/skills')[0], /domain is default, .* says skills\.octolab\.org/)
  assert.match(settingsCheck({ ...good, https_enforced: false }, want, 'octolab/skills')[0], /HTTPS enforcement is off/)
  assert.match(settingsCheck({ ...good, protected_domain_state: 'pending' }, want, 'octolab/skills')[0], /is pending; verify it/)
  assert.equal(settingsCheck({ build_type: 'legacy', cname: null, https_enforced: false }, want, 'octolab/skills').length, 3)
})

test('siteCheck: hugs.json must give the site the Pages serve', () => {
  assert.deepEqual(siteCheck('https://skills.octolab.org', SITE), [])
  assert.match(siteCheck('https://skills.example.org', SITE)[0], /hugs\.json gives the site https:\/\/skills\.example\.org, .* expects https:\/\/skills\.octolab\.org\//)
  assert.match(siteCheck(undefined, SITE)[0], /gives the site none/)
  assert.match(siteCheck(SITE, null)[0], /cannot resolve the repository/)
})

// A catalog as a showcase holds it: hugs.json and the cards of catalog/.
function catalog() {
  const root = mkdtempSync(join(tmpdir(), 'catalog-'))
  writeFileSync(join(root, 'hugs.json'), JSON.stringify({ schema: 1, type: 'skills', site: 'https://skills.octolab.org', marketplace: 'octolab' }))
  const card = (tool, tag) => {
    mkdirSync(join(root, 'catalog', tool), { recursive: true })
    writeFileSync(join(root, 'catalog', tool, 'index.json'), JSON.stringify({ schema: 1, type: 'skills', tag }))
  }
  card('maintainer', 'v0.6.1')
  card('indexit', 'v0.4.2')
  card('draft', null)
  mkdirSync(join(root, 'catalog', 'empty'))
  return root
}

test('expectedTools: every card of catalog/, at the version of its tag', () => {
  assert.deepEqual(expectedTools(catalog()), [{ tool: 'draft', version: null }, ...TOOLS])
  assert.deepEqual(expectedTools(mkdtempSync(join(tmpdir(), 'none-'))), [])
})

test('uncarded: a published plugin without its card', () => {
  const root = catalog()
  for (const [tool, provenance] of [['indexit', true], ['pulse', true], ['draft', false]]) {
    mkdirSync(join(root, 'plugins', tool), { recursive: true })
    if (provenance) writeFileSync(join(root, 'plugins', tool, 'provenance.json'), '{}')
  }
  assert.deepEqual(uncarded(root), ['pulse'])
  assert.deepEqual(uncarded(mkdtempSync(join(tmpdir(), 'none-'))), [])
})

test('showcase: hugs.json as it is, or nothing', () => {
  assert.equal(showcase(catalog()).marketplace, 'octolab')
  assert.deepEqual(showcase(mkdtempSync(join(tmpdir(), 'none-'))), {})
})

// The index of a site Hugs builds: index.json lists every card with its
// version, page and the commands of the plan.
const item = ({ tool, version }) => ({
  name: tool,
  version: `v${version}`,
  page: `catalog/${tool}/`,
  install: [{ id: 'claude', command: `claude plugin marketplace add octolab/skills && claude plugin install ${tool}@octolab` }],
})
const INDEX = { schema: 1, document: 'catalog', items: TOOLS.map(item) }

test('catalogErrors: every card at its version, with its page and its command', () => {
  assert.deepEqual(catalogErrors(INDEX, TOOLS, SITE, 'octolab'), [])
  const errors = catalogErrors(INDEX, [{ tool: 'indexit', version: '0.4.3' }, { tool: 'pulse', version: '0.1.0' }], SITE, 'octolab').join('\n')
  assert.match(errors, /indexit is shown at v0\.4\.2, its card is v0\.4\.3/)
  assert.match(errors, /no card of pulse v0\.1\.0; rebuild the site/)
  assert.match(catalogErrors(INDEX, TOOLS, SITE, 'example')[0], /indexit has no command that installs indexit@example/)
  const untagged = { items: [{ ...item(TOOLS[0]), version: null }] }
  assert.deepEqual(catalogErrors(untagged, [{ tool: 'indexit', version: null }], SITE, 'octolab'), [])
  const pageless = { items: [{ ...item(TOOLS[0]), page: null }] }
  assert.match(catalogErrors(pageless, [TOOLS[0]], SITE, 'octolab')[0], /indexit has no page/)
})

const sha256 = (text) => createHash('sha256').update(text).digest('hex')

// A folder as Hugs builds it, with its manifest.
function built(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'site-'))
  const all = {
    'index.html': '<link rel="stylesheet" href="kit/kit.css">',
    'index.json': JSON.stringify(INDEX),
    'kit/kit.css': 'body {}',
    '404.html': '<title>Not found · skills.octolab.org</title>',
    ...Object.fromEntries(TOOLS.map((t) => [`catalog/${t.tool}/index.html`, `<h1>${t.tool}</h1><p>v${t.version}</p>`])),
    ...files,
  }
  const manifest = {}
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(join(dir, path, '..'), { recursive: true })
    writeFileSync(join(dir, path), text)
    manifest[SITE + path] = sha256(text)
  }
  return { dir, manifest }
}

test('builtErrors: the folder of the manifest, with every card at its version', () => {
  const { dir, manifest } = built()
  assert.deepEqual(builtErrors(dir, manifest, TOOLS, SITE, 'octolab'), [])
})

test('builtErrors: a file out of the manifest, a changed file and a missing one fail', () => {
  const { dir, manifest } = built()
  writeFileSync(join(dir, 'extra.html'), 'x')
  writeFileSync(join(dir, 'kit', 'kit.css'), 'body { color: red }')
  const errors = builtErrors(dir, { ...manifest, [`${SITE}gone.html`]: sha256(''), 'https://elsewhere.example/x': sha256('') }, TOOLS, SITE, 'octolab').join('\n')
  assert.match(errors, /extra\.html: written, but not in the manifest/)
  assert.match(errors, /kit\/kit\.css: its SHA-256 is not the one of the manifest/)
  assert.match(errors, /gone\.html: in the manifest, but not written/)
  assert.match(errors, /https:\/\/elsewhere\.example\/x is outside https:\/\/skills\.octolab\.org\//)
})

test('builtErrors: a card the index does not list, or a page of another version, fails', () => {
  const { dir, manifest } = built({ 'catalog/maintainer/index.html': '<p>v0.6.0</p>' })
  const errors = builtErrors(dir, manifest, [...TOOLS, { tool: 'pulse', version: '0.1.0' }], SITE, 'octolab').join('\n')
  assert.match(errors, /catalog\/maintainer\/: no v0\.6\.1 on the page of maintainer/)
  assert.match(errors, /no card of pulse v0\.1\.0/)
  const { dir: bare, manifest: m } = built()
  rmSync(join(bare, 'index.json'))
  delete m[`${SITE}index.json`]
  assert.match(builtErrors(bare, m, TOOLS, SITE, 'octolab').at(-1), /no index\.json/)
})

test('builtErrors: a page the index names but the build did not write fails', () => {
  const { dir, manifest } = built()
  rmSync(join(dir, 'catalog', 'indexit', 'index.html'))
  delete manifest[`${SITE}catalog/indexit/index.html`]
  assert.match(builtErrors(dir, manifest, TOOLS, SITE, 'octolab').join('\n'), /catalog\/indexit\/: the page of indexit is not written/)
})

test('readManifest: refuses an empty or missing manifest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'manifest-'))
  assert.throws(() => readManifest(join(dir, 'missing.json')), /empty or missing/)
  writeFileSync(join(dir, 'empty.json'), '{}')
  assert.throws(() => readManifest(join(dir, 'empty.json')), /names no file/)
  writeFileSync(join(dir, 'one.json'), JSON.stringify({ [`${SITE}index.html`]: sha256('') }))
  assert.equal(Object.keys(readManifest(join(dir, 'one.json'))).length, 1)
})

// The site as GitHub Pages serves it: the index with its twin and its
// stylesheet, a page per card, its own 404, an HTTPS redirect and the
// default domain redirecting to the custom one.
const NOT_FOUND = '<title>Not found · skills.octolab.org</title>'
function server(overrides = {}) {
  const routes = {
    [SITE]: { status: 200, type: 'text/html', text: '<link rel="stylesheet" href="kit/kit.css">' },
    [`${SITE}kit/kit.css`]: { status: 200, type: 'text/css; charset=utf-8', text: 'body {}' },
    [`${SITE}index.json`]: { status: 200, type: 'application/json', text: JSON.stringify(INDEX) },
    ...Object.fromEntries(TOOLS.map((t) => [`${SITE}catalog/${t.tool}/`, { status: 200, type: 'text/html', text: `<h1>${t.tool}</h1><p>v${t.version}</p>` }])),
    [`${SITE}smoke-missing-page/`]: { status: 404, type: 'text/html', text: NOT_FOUND },
    'http://skills.octolab.org/': { status: 301, location: SITE },
    [`${FALLBACK}index.json`]: { status: 301, location: `${SITE}index.json` },
    ...overrides,
  }
  return async (url) => ({ type: '', text: '', location: null, ...(routes[url] || { status: 404 }) })
}
const OPTS = { fallback: FALLBACK, tools: TOOLS, marketplace: 'octolab' }

test('smokeOnce: a healthy site passes', async () => {
  assert.deepEqual(await smokeOnce(SITE, { ...OPTS, get: server() }), [])
})

test('smokeOnce: a published version the site does not show fails', async () => {
  const tools = [{ tool: 'indexit', version: '0.4.3' }, { tool: 'pulse', version: '0.1.0' }]
  const errors = (await smokeOnce(SITE, { ...OPTS, tools, get: server() })).join('\n')
  assert.match(errors, /indexit is shown at v0\.4\.2, its card is v0\.4\.3/)
  assert.match(errors, /no card of pulse v0\.1\.0; rebuild the site, or fix what the failed Documentation delivery run names/)
})

test('smokeOnce: a page of the previous deployment fails', async () => {
  const get = server({ [`${SITE}catalog/indexit/`]: { status: 200, type: 'text/html', text: '<p>v0.0.1</p>' } })
  const errors = (await smokeOnce(SITE, { ...OPTS, get })).join('\n')
  assert.match(errors, /catalog\/indexit\/: no v0\.4\.2 on it/)
})

test('smokeOnce: a site without its index.json fails', async () => {
  const get = server({ [`${SITE}index.json`]: { status: 404 } })
  assert.match((await smokeOnce(SITE, { ...OPTS, get })).join('\n'), /index\.json: HTTP 404, want the index of the site as JSON/)
})

test('smokeOnce: every file of the manifest, byte for byte', async () => {
  const manifest = {
    [SITE]: sha256('<link rel="stylesheet" href="kit/kit.css">'),
    [`${SITE}kit/kit.css`]: sha256('body {}'),
    [`${SITE}404.html`]: sha256(NOT_FOUND),
    [`${SITE}.nojekyll`]: sha256(''),
    [`${SITE}CNAME`]: sha256('skills.octolab.org'),
  }
  const get = server({ [`${SITE}404.html`]: { status: 200, text: NOT_FOUND } })
  assert.deepEqual(await smokeOnce(SITE, { ...OPTS, manifest, get }), [])
  const stale = server({ [`${SITE}404.html`]: { status: 200, text: NOT_FOUND }, [`${SITE}kit/kit.css`]: { status: 200, type: 'text/css', text: 'body { color: red }' } })
  assert.match((await smokeOnce(SITE, { ...OPTS, manifest, get: stale })).join('\n'), /kit\/kit\.css: not the file of this build/)
  const gone = (await smokeOnce(SITE, { ...OPTS, manifest, get: server() })).join('\n')
  assert.match(gone, /404\.html: HTTP 404, want the file of the build/)
  assert.match((await smokeOnce(SITE, { ...OPTS, manifest: { 'https://elsewhere.example/': 'x' }, get: server() })).join('\n'), /the manifest has no file at this address/)
})

test('smokeOnce: an unknown address answers with the 404 of the build', async () => {
  const manifest = { [`${SITE}404.html`]: sha256('<title>Not found · another build</title>') }
  const get = server({ [`${SITE}404.html`]: { status: 200, text: '<title>Not found · another build</title>' } })
  assert.match((await smokeOnce(SITE, { ...OPTS, manifest, get })).join('\n'), /smoke-missing-page\/: HTTP 404, want the site's own 404/)
})

test('smokeOnce: plain HTTP must redirect to HTTPS', async () => {
  const errors = await smokeOnce(SITE, { ...OPTS, get: server({ 'http://skills.octolab.org/': { status: 200, type: 'text/html' } }) })
  assert.equal(errors.length, 1)
  assert.match(errors[0], /Enforce HTTPS/)
})

test('smokeOnce: a stylesheet of another base path fails', async () => {
  const get = server({ [`${SITE}kit/kit.css`]: { status: 404 } })
  assert.match((await smokeOnce(SITE, { ...OPTS, get })).join('\n'), /another base path/)
})

test('smokeOnce: the default domain must redirect, keeping the path', async () => {
  const errors = await smokeOnce(SITE, { ...OPTS, get: server({ [`${FALLBACK}index.json`]: { status: 200 } }) })
  assert.match(errors.join('\n'), /want a redirect to https:\/\/skills\.octolab\.org\/index\.json/)
})

test('smokeOnce: plain HTTP may stay when HTTPS is not enforced', async () => {
  const get = server({ 'http://skills.octolab.org/': { status: 200, type: 'text/html' } })
  assert.deepEqual(await smokeOnce(SITE, { ...OPTS, https: false, get }), [])
})

test('smokeOnce: no stylesheet and a 404 that is not the site\'s own fail', async () => {
  const get = server({
    [SITE]: { status: 200, type: 'text/html', text: '<h1>skills</h1>' },
    [`${SITE}smoke-missing-page/`]: { status: 404, type: 'text/html', text: 'Not Found' },
  })
  const errors = (await smokeOnce(SITE, { ...OPTS, get })).join('\n')
  assert.match(errors, /no stylesheet linked/)
  assert.match(errors, /want the site's own 404/)
})

test('smoke: an empty site URL fails at once', async () => {
  assert.match((await smoke('', 20))[0], /want the URL of the site/)
  assert.match((await smoke(undefined, 20))[0], /want the URL of the site/)
})

test('smoke: retries until the deployment is served, and checks its input', async () => {
  let calls = 0
  const healthy = server()
  const get = async (url, init) => (url === SITE && ++calls < 3 ? { status: 503, type: '', text: '' } : healthy(url, init))
  assert.deepEqual(await smoke(SITE, 3, { ...OPTS, wait: 0, get }), [])
  assert.equal(calls, 3)
  assert.match((await smoke(SITE, -1))[0], /non-negative integer/)
})

// The command line, as the workflows run it.
const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('./pages.mjs', import.meta.url)), ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'octolab/skills' } })

test('main: built needs its folder and manifest, smoke a file after --manifest', () => {
  const usage = cli('built')
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /usage: pages\.mjs built <dir> <manifest>/)
  const smokeless = cli('smoke', 'https://skills.octolab.org/', '--manifest')
  assert.equal(smokeless.status, 1)
  assert.match(smokeless.stderr, /--manifest names a file/)
  const retries = cli('smoke', 'https://skills.octolab.org/', '--retries')
  assert.equal(retries.status, 1)
  assert.match(retries.stderr, /--retries must be a non-negative integer/)
  assert.equal(cli('unknown').status, 2)
})

test('template commands must come from the matching secondary plan', () => {
  const entry = { name: 'example', kind: 'template', version: 'v1.0.0', page: 'catalog/example/', record: 'catalog/example/index.json', install: [] }
  const index = { $schema: 'https://example.org/schema/catalog.v1.json', items: [entry] }
  const plan = { primary: { kind: 'create-project' }, ways: [], secondary: { kind: 'install-demo', ways: [{ install: 'codex plugin add example@acme' }] } }
  const record = { name: 'example', channel: 'skills', version: entry.version, plan }
  const check = (card) => catalogErrors(index, [{ tool: 'example', version: '1.0.0' }], 'site', 'acme', new Map([['example', card]]))
  assert.deepEqual(check(record), [])
  assert.ok(check(undefined).length)
  assert.ok(check({ ...record, version: 'v0.1.0' }).length)
  assert.ok(check({ ...record, plan: { ...plan, ways: plan.secondary.ways } }).length)
  plan.secondary.ways[0].install = 'wrong'
  assert.ok(check(record).length)
})
