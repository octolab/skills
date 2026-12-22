#!/usr/bin/env node
// The catalog site on GitHub Pages: what cd.docs.yml and doctor.yml check.
// Hugs (octolab/hugs) builds the site from hugs.json, the cards
// catalog/<tool>/index.json and the files of versions history/<tool>/<tag>.json:
// an index with its twins (index.json lists every card), a page per card at
// catalog/<tool>/ and its own 404. `build --manifest` writes the SHA-256 of
// every file it wrote, by its address on the site: the checks of a build and
// of a deployment read it. Zero dependencies: Node, git and, for settings and
// doctor, gh.
//
//   pages.mjs pages <base-url>                  the Pages URL matches settings.json pages and the site of hugs.json
//   pages.mjs settings                          the Pages source, domain and HTTPS on GitHub match settings.json
//   pages.mjs built <dir> <manifest>            the folder Hugs built is the one of its manifest and shows every card at its version
//   pages.mjs smoke <site-url> [--retries <n>] [--manifest <file>]
//                                               the deployed site serves every card at its version, and every file of the manifest
//   pages.mjs doctor                            the Pages configuration and the actions policy on GitHub match settings.json

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SETTINGS = '.github/settings.json'
export const HUGS = 'hugs.json'

export function settings(file = SETTINGS) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

// The showcase as hugs.json declares it to Hugs: the site the build bakes
// into every page, and the marketplace its commands name.
export function showcase(root = '.') {
  const file = join(root, HUGS)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

// Every tool the site must show: the cards of catalog/, each at the version
// of its tag (vet holds the card to its plugin), or with no version when the
// card has no tag.
export function expectedTools(root = '.') {
  const dir = join(root, 'catalog')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'index.json')))
    .map((e) => e.name)
    .sort()
    .map((tool) => {
      const { tag } = JSON.parse(readFileSync(join(dir, tool, 'index.json'), 'utf8'))
      return { tool, version: tag ? tag.replace(/^v/, '') : null }
    })
}

// The published plugins without a card: in the marketplace, but not on the
// site, which Hugs draws from the cards alone. vet in the mode of the
// transition accepts them with a warning; so does the check of a build.
export function uncarded(root = '.') {
  const dir = join(root, 'plugins')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'provenance.json')) && !existsSync(join(root, 'catalog', e.name, 'index.json')))
    .map((e) => e.name)
    .sort()
}

// owner/name from GITHUB_REPOSITORY or the origin remote.
export function repoSlug(env = process.env) {
  if (env.GITHUB_REPOSITORY) return env.GITHUB_REPOSITORY
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return url.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1] ?? null
  } catch {
    return null
  }
}

// The URL the site must be built for: the custom domain, or the default one.
export function expectedSite(pages, slug) {
  if (pages?.cname) return `https://${pages.cname}/`
  if (!slug) return null
  const [owner, name] = slug.toLowerCase().split('/')
  return name === `${owner}.github.io` ? `https://${name}/` : `https://${owner}.github.io/${name}/`
}

export const slash = (url) => url.replace(/\/*$/, '/')

// The build bakes the base path and the origin in; a domain changed in Settings
// but not in settings.json (or the reverse) must stop the build, not ship it.
export function pagesCheck(baseUrl, pages, slug) {
  const expected = expectedSite(pages, slug)
  if (!baseUrl) return ['no Pages base URL; is actions/configure-pages set up?']
  if (!expected) return ['cannot resolve the repository; set GITHUB_REPOSITORY or the origin remote']
  if (slash(baseUrl) === expected) return []
  if (slash(baseUrl).replace(/^http:/, 'https:') === expected) {
    return [`Pages serves ${slash(baseUrl)} over plain HTTP, ${SETTINGS} expects ${expected}; turn on Settings → Pages → Enforce HTTPS`]
  }
  return [`Pages serves ${slash(baseUrl)}, ${SETTINGS} expects ${expected}; ` +
    'update pages.cname there or Settings → Pages → Custom domain so they agree']
}

// Hugs bakes the site of hugs.json into every page: it must be the one the
// Pages serve.
export function siteCheck(site, expected) {
  if (!expected) return ['cannot resolve the repository; set GITHUB_REPOSITORY or the origin remote']
  if (site && slash(site) === expected) return []
  return [`${HUGS} gives the site ${site ?? 'none'}, ${SETTINGS} expects ${expected}; change site of ${HUGS} with pages.cname`]
}

export const sha256 = (data) => createHash('sha256').update(data).digest('hex')

// New template cards reserve the primary action for creating a project.
// Read the actual command from the same-site record, never a URL supplied by the card.
const templates = (index) => (index?.items ?? []).filter((entry) =>
  entry.kind === 'template' && index.$schema && /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(entry.name)
  && entry.record === `catalog/${entry.name}/index.json`)

function installs(index, entry, records) {
  if (!index.$schema || entry.kind !== 'template') return entry.install ?? []
  const doc = records.get(entry.name)
  if (entry.install?.length !== 0 || doc?.name !== entry.name || doc.channel !== 'skills' || doc.version !== entry.version
    || doc.plan?.primary?.kind !== 'create-project' || doc.plan.ways?.length !== 0 || doc.plan.secondary?.kind !== 'install-demo') return []
  return doc.plan.secondary.ways.map((way) => ({ command: way.install }))
}

// The index of the site (index.json, the twin of the page) against the
// cards: every tool listed at the version of its card, with its page and a
// command that installs it from the marketplace of hugs.json. A site built
// before the last publication fails here.
export function catalogErrors(index, tools, site, marketplace, records = new Map()) {
  const errors = []
  const listed = new Map((index?.items ?? []).map((entry) => [entry.name, entry]))
  for (const { tool, version } of tools) {
    const entry = listed.get(tool)
    if (!entry) {
      errors.push(`${site}: no card of ${tool}${version ? ` v${version}` : ''}; rebuild the site, or fix what the failed Documentation delivery run names`)
      continue
    }
    if (!entry.page) errors.push(`${site}: ${tool} has no page`)
    if (version && entry.version !== `v${version}`) errors.push(`${site}: ${tool} is shown at ${entry.version ?? 'no version'}, its card is v${version}; the site is older than the catalog, rebuild it`)
    if (marketplace && !installs(index, entry, records).some((way) => (way.command ?? '').split(/\s+/).includes(`${tool}@${marketplace}`))) {
      errors.push(`${site}: ${tool} has no command that installs ${tool}@${marketplace}`)
    }
  }
  return errors
}

function filesOf(dir) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) out.push(relative(dir, join(entry.parentPath ?? entry.path, entry.name)).split(sep).join('/'))
  }
  return out.sort()
}

// The site Hugs built into `dir`, before it is deployed: the manifest names
// every file of the folder and nothing else, by its address under the
// expected origin and with its SHA-256, and the index shows every card at
// its version, each with its page written.
export function builtErrors(dir, manifest, tools, expected, marketplace) {
  const errors = []
  const origin = slash(expected)
  const want = new Map(Object.entries(manifest))
  for (const address of want.keys()) {
    if (!address.startsWith(origin)) errors.push(`manifest: ${address} is outside ${origin}`)
  }
  const have = filesOf(dir)
  for (const file of have) {
    const address = origin + file
    if (!want.has(address)) errors.push(`${file}: written, but not in the manifest`)
    else if (want.get(address) !== sha256(readFileSync(join(dir, file)))) errors.push(`${file}: its SHA-256 is not the one of the manifest`)
  }
  const written = new Set(have.map((file) => origin + file))
  for (const address of want.keys()) if (address.startsWith(origin) && !written.has(address)) errors.push(`${address}: in the manifest, but not written`)
  const indexFile = join(dir, 'index.json')
  if (!existsSync(indexFile)) return [...errors, `${dir}: no index.json`]
  const index = JSON.parse(readFileSync(indexFile, 'utf8'))
  const records = new Map()
  for (const entry of templates(index)) {
    const path = join(dir, entry.record)
    if (existsSync(path)) records.set(entry.name, JSON.parse(readFileSync(path, 'utf8')))
  }
  errors.push(...catalogErrors(index, tools, origin, marketplace, records))
  for (const { tool, version } of tools) {
    const entry = index.items?.find((e) => e.name === tool)
    if (!entry?.page) continue
    const page = join(dir, entry.page, 'index.html')
    if (!written.has(`${origin}${entry.page}index.html`) || !existsSync(page)) errors.push(`${origin}${entry.page}: the page of ${tool} is not written`)
    else if (version && !readFileSync(page, 'utf8').includes(`v${version}`)) errors.push(`${origin}${entry.page}: no v${version} on the page of ${tool}`)
  }
  return errors
}

// The manifest of a build: a file of at least one address, so that a lost
// job output fails with a reason instead of passing.
export function readManifest(file) {
  const text = existsSync(file) ? readFileSync(file, 'utf8').trim() : ''
  if (!text) throw new Error(`${file}: the manifest of the build is empty or missing; did the build job pass it on?`)
  const manifest = JSON.parse(text)
  if (!manifest || typeof manifest !== 'object' || !Object.keys(manifest).length) throw new Error(`${file}: the manifest names no file`)
  return manifest
}

// The files of the manifest a deployment serves as they are: a dotfile and
// CNAME are left out, as upload-pages-artifact does not pack dotfiles and
// Pages takes its domain from the settings, not from CNAME.
const served = (address, origin) => {
  const path = address.slice(origin.length)
  return !path.split('/').some((part) => part.startsWith('.')) && path !== 'CNAME'
}

async function probe(url, init = {}) {
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000), ...init })
    const body = init.method === 'HEAD' ? Buffer.alloc(0) : Buffer.from(await res.arrayBuffer())
    return { status: res.status, type: res.headers.get('content-type') || '', location: res.headers.get('location'), text: body.toString('utf8'), body }
  } catch (e) {
    return { status: 0, type: '', location: null, text: '', error: e.cause?.code || e.message }
  }
}

const bodyOf = (r) => r.body ?? Buffer.from(r.text ?? '')

// The deployment is this build: every file it wrote, byte for byte.
async function manifestErrors(site, manifest, get) {
  const errors = []
  const queue = Object.entries(manifest).filter(([address]) => address.startsWith(site) && served(address, site))
  if (!queue.length) return [`${site}: the manifest has no file at this address; the build was for another site`]
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [address, hash] = next
      const r = await get(address)
      if (r.status !== 200) errors.push(`${address}: ${r.error || `HTTP ${r.status}`}, want the file of the build`)
      else if (sha256(bodyOf(r)) !== hash) errors.push(`${address}: not the file of this build; the previous deployment is still served`)
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  return errors.sort()
}

export async function smokeOnce(site, { fallback = null, https = true, tools = [], marketplace = null, manifest = null, get = probe } = {}) {
  const errors = []
  const expect = (cond, msg) => { if (!cond) errors.push(msg) }
  const show = (r) => r.error || `HTTP ${r.status}`

  const home = await get(site)
  expect(home.status === 200 && home.type.includes('text/html'), `${site}: ${show(home)}, want an HTML page`)
  if (home.status !== 200) return errors

  // A stale base path is exactly this: the page loads, its stylesheet does not.
  const css = home.text.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1]
  if (css) {
    const url = new URL(css, site).href
    const r = await get(url, { method: 'HEAD' })
    expect(r.status === 200 && r.type.includes('text/css'), `${url}: ${show(r)}, want the stylesheet; the site was built for another base path, rebuild it`)
  } else errors.push(`${site}: no stylesheet linked`)

  // The index lists every card at its version; a publication that the site
  // does not show yet means a stale deployment or a build that failed.
  const twin = await get(new URL('index.json', site).href)
  let index = null
  try { index = JSON.parse(twin.text) } catch { /* reported below */ }
  expect(twin.status === 200 && index, `${site}index.json: ${show(twin)}, want the index of the site as JSON`)
  if (index) {
    const records = new Map()
    for (const entry of templates(index)) {
      const result = await get(new URL(entry.record, site).href)
      if (result.status === 200) {
        try { records.set(entry.name, JSON.parse(result.text)) } catch { /* missing command below */ }
      }
    }
    errors.push(...catalogErrors(index, tools, site, marketplace, records))
    for (const { tool, version } of tools) {
      const entry = index.items?.find((e) => e.name === tool)
      if (!entry?.page) continue
      const url = new URL(entry.page, site).href
      const page = await get(url)
      expect(page.status === 200 && (!version || page.text.includes(`v${version}`)), `${url}: ${page.status === 200 ? `no v${version} on it` : show(page)}, want the page of ${tool} at its version`)
    }
  }

  if (manifest) errors.push(...await manifestErrors(site, manifest, get))

  // An unknown address answers with the 404.html of the build.
  const missing = await get(new URL('smoke-missing-page/', site).href)
  const own = manifest?.[`${site}404.html`]
  expect(missing.status === 404 && (own ? sha256(bodyOf(missing)) === own : missing.text.includes('<title>Not found ·')),
    `${site}smoke-missing-page/: ${show(missing)}, want the site's own 404`)

  // With HTTPS enforced, plain HTTP only redirects; so does the default
  // domain with a custom one.
  if (https && site.startsWith('https://')) {
    const http = await get(site.replace(/^https:/, 'http:'))
    expect([301, 302, 307, 308].includes(http.status) && http.location?.startsWith(site),
      `${site.replace(/^https:/, 'http:')}: ${show(http)} to ${http.location}, want a redirect to HTTPS; turn on Enforce HTTPS`)
  }
  // index.json stands for any path: the redirect must keep it.
  if (fallback && fallback !== site) {
    const r = await get(new URL('index.json', fallback).href)
    expect([301, 302, 308].includes(r.status) && r.location === new URL('index.json', site).href,
      `${fallback}index.json: ${show(r)} to ${r.location}, want a redirect to ${site}index.json`)
  }
  return errors
}

// Pages may serve the previous deployment for a while after deploy-pages returns.
export async function smoke(site, retries, { wait = 15000, ...opts } = {}) {
  if (!Number.isInteger(retries) || retries < 0) return [`--retries must be a non-negative integer, got ${retries}`]
  if (!/^https?:\/\/[^/]/.test(site || '')) return [`want the URL of the site, got ${JSON.stringify(site ?? '')}`]
  let errors = []
  for (let i = 0; i <= retries; i++) {
    errors = await smokeOnce(slash(site), opts)
    if (!errors.length || i === retries) break
    await new Promise((r) => setTimeout(r, wait))
  }
  return errors
}

// Settings → Actions against settings.json actions.sha_pinning_required.
// `actual` is GET repos/<slug>/actions/permissions, or the error of reading
// it: that endpoint needs the administration permission, which the built-in
// github.token (GITHUB_TOKEN) never has, so there the check is a note, not a failure; run
// doctor locally with gh signed in as an admin to check it.
export function actionsCheck(actual, policy, slug) {
  const want = policy?.sha_pinning_required
  if (want === undefined) return null
  if (actual instanceof Error) {
    const why = (actual.stderr || actual.message || '').trim()
    if (/HTTP 403|not accessible by integration/i.test(why)) {
      return ['note', `actions permissions are not readable with this token (403; github.token has no administration); with gh signed in as an admin, run node .github/scripts/pages.mjs doctor`]
    }
    return ['fail', `actions permissions are not readable (${why})`]
  }
  if (Boolean(actual.sha_pinning_required) === want) return ['ok', `actions ${want ? 'must' : 'need not'} be pinned by SHA, as ${SETTINGS} declares`]
  return ['fail', `sha_pinning_required is ${Boolean(actual.sha_pinning_required)}, ${SETTINGS} wants ${want}; run: gh api -X PUT repos/${slug}/actions/permissions -F enabled=true -f allowed_actions=${actual.allowed_actions || 'all'} -F sha_pinning_required=${want}`]
}

function gh(...args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

// The Pages configuration on GitHub against settings.json: the source, the
// custom domain, Enforce HTTPS and the verification of the domain. `actual`
// is the answer of GET repos/<slug>/pages; one error per setting that differs.
export function settingsCheck(actual, want, slug) {
  const errors = []
  if (!want) return errors
  const where = `https://github.com/${slug}/settings/pages`
  if (actual.build_type !== (want.build_type || 'workflow')) errors.push(`Pages builds from a branch; set Settings → Pages → Source: GitHub Actions (${where})`)
  if ((actual.cname || null) !== (want.cname || null)) errors.push(`Pages domain is ${actual.cname || 'default'}, ${SETTINGS} says ${want.cname || 'default'}; align them (${where}), then rebuild the docs: gh workflow run cd.docs.yml`)
  if (want.https_enforced !== undefined && Boolean(actual.https_enforced) !== want.https_enforced) {
    errors.push(`Pages HTTPS enforcement is ${actual.https_enforced ? 'on' : 'off'}, ${SETTINGS} wants ${want.https_enforced ? 'on' : 'off'}; toggle Enforce HTTPS (${where})`)
  }
  if (actual.protected_domain_state && actual.protected_domain_state !== 'verified' && want.cname) {
    errors.push(`the domain ${want.cname} is ${actual.protected_domain_state}; verify it for the organization`)
  }
  return errors
}

// What smoke expects of the catalog in this checkout.
const catalog = () => ({ tools: expectedTools(), marketplace: showcase().marketplace ?? null })

// Settings → Actions and Settings → Pages against settings.json; neither
// change triggers a build.
async function doctor() {
  const report = []
  const ok = (m) => report.push(['ok', m])
  const fail = (m) => report.push(['fail', m])
  const { pages: want, actions: policy } = settings()
  if (!want && policy?.sha_pinning_required === undefined) return [['ok', `${SETTINGS} declares no Pages site and no actions policy`]]
  const slug = repoSlug()
  if (!slug) return [['fail', 'cannot resolve the repository; set GITHUB_REPOSITORY or the origin remote']]
  if (policy?.sha_pinning_required !== undefined) {
    let permissions
    try {
      permissions = JSON.parse(gh('api', `repos/${slug}/actions/permissions`))
    } catch (e) {
      permissions = e
    }
    report.push(actionsCheck(permissions, policy, slug))
  }
  if (!want) return [...report, ['ok', `${SETTINGS} declares no Pages site`]]
  const where = `https://github.com/${slug}/settings/pages`
  let pages
  try {
    pages = JSON.parse(gh('api', `repos/${slug}/pages`))
  } catch (e) {
    fail(`Pages is not enabled or not readable, but ${SETTINGS} declares it; check ${where} (${(e.stderr || e.message).trim()})`)
    return report
  }
  const mismatches = settingsCheck(pages, want, slug)
  mismatches.forEach(fail)
  if (!mismatches.length) ok(`Pages publishes ${pages.html_url} from GitHub Actions at ${pages.cname || 'the default domain'}${pages.https_enforced ? ', HTTPS enforced' : ''}, as ${SETTINGS} declares`)
  // a publication minutes before the run may still be deploying: retry 8×15s
  const errors = await smoke(pages.html_url, 8, { fallback: expectedSite(null, slug), https: want.https_enforced !== false, ...catalog() })
  if (errors.length) errors.forEach((e) => fail(`site: ${e}`))
  else ok(`site ${pages.html_url} serves its pages and every published tool`)
  return report
}

async function main([mode, ...rest]) {
  const option = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined)
  const args = rest.filter((arg, i) => !arg.startsWith('--') && !rest[i - 1]?.startsWith('--'))
  switch (mode) {
    case 'pages': {
      const expected = expectedSite(settings().pages, repoSlug())
      const errors = [...pagesCheck(rest[0], settings().pages, repoSlug()), ...(expected ? siteCheck(showcase().site, expected) : [])]
      errors.forEach((e) => console.error(`pages: ${e}`))
      return errors.length ? 1 : 0
    }
    case 'settings': {
      const slug = repoSlug()
      if (!slug) {
        console.error('settings: cannot resolve the repository; set GITHUB_REPOSITORY or the origin remote')
        return 1
      }
      const errors = settingsCheck(JSON.parse(gh('api', `repos/${slug}/pages`)), settings().pages, slug)
      errors.forEach((e) => console.error(`settings: ${e}`))
      if (!errors.length) console.log(`settings: Pages of ${slug} match ${SETTINGS}`)
      return errors.length ? 1 : 0
    }
    case 'built': {
      const [dir, file] = args
      if (!dir || !file) {
        console.error('usage: pages.mjs built <dir> <manifest>')
        return 2
      }
      // the origin the build must have, on every event, pull requests too
      const expected = expectedSite(settings().pages, repoSlug())
      const { tools, marketplace } = catalog()
      const errors = siteCheck(showcase().site, expected)
      if (!errors.length) errors.push(...builtErrors(dir, readManifest(file), tools, expected, marketplace))
      for (const tool of uncarded()) console.log(`::warning::plugins/${tool} has no card catalog/${tool}/index.json: it is in the marketplace, but not on the site`)
      errors.forEach((e) => console.error(`built: ${e}`))
      if (!errors.length) console.log(`built: ${dir} is the build of its manifest and shows the ${tools.length} cards of the catalog`)
      return errors.length ? 1 : 0
    }
    case 'smoke': {
      const retries = rest.includes('--retries') ? Number(option('--retries')) : 20
      const file = option('--manifest')
      if (rest.includes('--manifest') && !file) throw new Error('--manifest names a file')
      const manifest = file ? readManifest(file) : null
      const errors = await smoke(args[0], retries, { fallback: expectedSite(null, repoSlug()), https: settings().pages?.https_enforced !== false, manifest, ...catalog() })
      errors.forEach((e) => console.error(`smoke: ${e}`))
      if (!errors.length) console.log(`smoke: ${slash(args[0])} serves its pages and every published tool${manifest ? ', and every file of the build' : ''}`)
      return errors.length ? 1 : 0
    }
    case 'doctor': {
      const report = await doctor()
      for (const [status, msg] of report) console.log(`${status.padEnd(5)} ${msg}`)
      return report.some(([s]) => s === 'fail') ? 1 : 0
    }
    default:
      console.error('usage: pages.mjs pages <base-url> | settings | built <dir> <manifest> | smoke <site-url> [--retries <n>] [--manifest <file>] | doctor')
      return 2
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await main(process.argv.slice(2))
  } catch (e) {
    console.error(`pages: ${e.message}`)
    process.exitCode = 1
  }
}
