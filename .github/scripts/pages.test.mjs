import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { actionsCheck, expectedSite, expectedTools, pagesCheck, settingsCheck, smoke, smokeOnce } from './pages.mjs'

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

// expectedTools reads the catalog as the build does (docs/hub/read.mjs): a
// published tool without a record is expected, at the version of its
// provenance.json; a plugin folder without provenance.json is not a tool.
test('expectedTools: the tools the build shows, at their versions', () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-'))
  const plugin = (tool, provenance) => {
    mkdirSync(join(root, 'plugins', tool, 'skills', tool), { recursive: true })
    writeFileSync(join(root, 'plugins', tool, 'skills', tool, 'SKILL.md'), `---\nname: ${tool}\ndescription: A skill.\nmetadata:\n  version: "0.4.2"\n  tool: ${tool}\n  tool-version-range: ">=0.4.2 <0.5.0"\n---\n`)
    if (provenance) writeFileSync(join(root, 'plugins', tool, 'provenance.json'), JSON.stringify(provenance))
  }
  plugin('indexit', { schema: 1, tool: 'indexit', version: '0.4.2', source: { repository: 'octopot/indexit', tag: 'v0.4.2', sha: 'a'.repeat(40), path: 'skills/indexit' }, digest: 'sha256:' + '0'.repeat(64), publisher: 'octomation/skills-action@v0.3.0' })
  plugin('draft')
  assert.deepEqual(expectedTools(root), [{ tool: 'indexit', version: '0.4.2' }])
})

// The site as GitHub Pages serves it: the page with a card per tool, its
// stylesheet, a page per tool, its own 404, an HTTPS redirect
// and the default domain redirecting to the custom one.
const cards = TOOLS.map((t) => `<article class="card" id="${t.tool}" data-tool="${t.tool}" data-version="${t.version}">`).join('')
function server(overrides = {}) {
  const routes = {
    [SITE]: { status: 200, type: 'text/html', text: `<link rel="stylesheet" href="site.css">${cards}` },
    [`${SITE}site.css`]: { status: 200, type: 'text/css; charset=utf-8' },
    ...Object.fromEntries(TOOLS.map((t) => [`${SITE}tools/${t.tool}/`, { status: 200, type: 'text/html', text: `<h1>${t.tool}</h1><dd>v${t.version}</dd>` }])),
    [`${SITE}smoke-missing-page/`]: { status: 404, type: 'text/html', text: '<title>Not found · OctoLab skills</title>' },
    'http://skills.octolab.org/': { status: 301, location: SITE },
    [`${FALLBACK}site.css`]: { status: 301, location: `${SITE}site.css` },
    ...overrides,
  }
  return async (url) => ({ type: '', text: '', location: null, ...(routes[url] || { status: 404 }) })
}

test('smokeOnce: a healthy site passes', async () => {
  assert.deepEqual(await smokeOnce(SITE, { fallback: FALLBACK, tools: TOOLS, get: server() }), [])
})

test('smokeOnce: a published version the page does not show fails', async () => {
  const tools = [{ tool: 'indexit', version: '0.4.3' }, { tool: 'pulse', version: '0.1.0' }]
  const errors = await smokeOnce(SITE, { fallback: FALLBACK, tools, get: server() })
  assert.match(errors[0], /no card of indexit v0\.4\.3/)
  assert.ok(errors.some((e) => /no card of pulse v0\.1\.0; rebuild the site, or fix what the failed Documentation delivery run names/.test(e)), errors.join('\n'))
  assert.ok(errors.some((e) => /tools\/pulse\/: HTTP 404/.test(e)), errors.join('\n'))
})

test('smokeOnce: a tool page of the previous deployment fails', async () => {
  const get = server({ [`${SITE}tools/indexit/`]: { status: 200, type: 'text/html', text: '<dd>v0.0.1</dd>' } })
  const errors = (await smokeOnce(SITE, { fallback: FALLBACK, tools: TOOLS, get })).join('\n')
  assert.match(errors, /tools\/indexit\/: no v0\.4\.2 on it/)
})

test('smokeOnce: the site has no /index.json any more and does not need one', async () => {
  const get = server({ [`${SITE}index.json`]: { status: 404 } })
  assert.deepEqual(await smokeOnce(SITE, { fallback: FALLBACK, tools: TOOLS, get }), [])
})

test('smokeOnce: plain HTTP must redirect to HTTPS', async () => {
  const errors = await smokeOnce(SITE, { fallback: FALLBACK, tools: TOOLS, get: server({ 'http://skills.octolab.org/': { status: 200, type: 'text/html' } }) })
  assert.equal(errors.length, 1)
  assert.match(errors[0], /Enforce HTTPS/)
})

test('smokeOnce: a stylesheet of another base path fails', async () => {
  const get = server({ [`${SITE}site.css`]: { status: 404 } })
  const errors = (await smokeOnce(SITE, { fallback: FALLBACK, get })).join('\n')
  assert.match(errors, /another base path/)
})

test('smokeOnce: the default domain must redirect, keeping the path', async () => {
  const errors = await smokeOnce(SITE, { fallback: FALLBACK, tools: TOOLS, get: server({ [`${FALLBACK}site.css`]: { status: 200 } }) })
  assert.match(errors.join('\n'), /want a redirect to https:\/\/skills\.octolab\.org\/site\.css/)
})

test('smokeOnce: plain HTTP may stay when HTTPS is not enforced', async () => {
  const get = server({ 'http://skills.octolab.org/': { status: 200, type: 'text/html' } })
  assert.deepEqual(await smokeOnce(SITE, { fallback: FALLBACK, https: false, tools: TOOLS, get }), [])
})

test('smokeOnce: no stylesheet and a 404 that is not the site\'s own fail', async () => {
  const get = server({
    [SITE]: { status: 200, type: 'text/html', text: cards },
    [`${SITE}smoke-missing-page/`]: { status: 404, type: 'text/html', text: 'Not Found' },
  })
  const errors = (await smokeOnce(SITE, { fallback: FALLBACK, get })).join('\n')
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
  assert.deepEqual(await smoke(SITE, 3, { wait: 0, fallback: FALLBACK, tools: TOOLS, get }), [])
  assert.equal(calls, 3)
  assert.match((await smoke(SITE, -1))[0], /non-negative integer/)
})
