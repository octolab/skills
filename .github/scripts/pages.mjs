#!/usr/bin/env node
// The catalog site on GitHub Pages: what cd.docs.yml and doctor.yml check.
// The site is the folder docs/hub/build.mjs writes: a home page with a card
// or a row per tool, a page per tool with its versions, site.css and its own
// 404. The smoke test expects every tool the build
// shows, at its version, read with docs/hub/read.mjs as the build reads it.
// Zero dependencies: Node, git and, for doctor, gh.
//
//   pages.mjs pages <base-url>                  the Pages URL matches settings.json pages
//   pages.mjs smoke <site-url> [--retries <n>]  the deployed site serves its pages and every tool at its version
//   pages.mjs doctor                            the Pages configuration and the actions policy on GitHub match settings.json

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { SITE, readCatalog } from '../../docs/hub/read.mjs'

export const SETTINGS = '.github/settings.json'

export function settings(file = SETTINGS) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

// Every tool the page must show: the tools of the catalog as
// docs/hub/read.mjs reads them for the build, the version of each from its
// artifact (provenance.json).
export function expectedTools(root = '.') {
  return readCatalog({ root }).tools.map(({ name, version }) => ({ tool: name, version }))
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

async function probe(url, init = {}) {
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000), ...init })
    return { status: res.status, type: res.headers.get('content-type') || '', location: res.headers.get('location'), text: init.method === 'HEAD' ? '' : await res.text() }
  } catch (e) {
    return { status: 0, type: '', location: null, text: '', error: e.cause?.code || e.message }
  }
}

export async function smokeOnce(site, { fallback = null, https = true, tools = [], get = probe } = {}) {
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

  // The card or row of a tool carries its version (docs/hub/render.mjs): a
  // publication that the page does not show yet means a stale deployment
  // or a build that failed.
  for (const { tool, version } of tools) {
    expect(home.text.includes(`data-tool="${tool}" data-version="${version}"`),
      `${site}: no card of ${tool} v${version}; rebuild the site, or fix what the failed cd.docs build names`)
    const page = await get(new URL(`tools/${tool}/`, site).href)
    expect(page.status === 200 && page.text.includes(`v${version}`), `${site}tools/${tool}/: ${page.status === 200 ? `no v${version} on it` : show(page)}, want the page of the tool at its version`)
  }

  const missing = await get(new URL('smoke-missing-page/', site).href)
  expect(missing.status === 404 && missing.text.includes('Not found · OctoLab skills'), `${site}smoke-missing-page/: ${show(missing)}, want the site's own 404`)

  // With HTTPS enforced, plain HTTP only redirects; so does the default
  // domain with a custom one.
  if (https && site.startsWith('https://')) {
    const http = await get(site.replace(/^https:/, 'http:'))
    expect([301, 302, 307, 308].includes(http.status) && http.location?.startsWith(site),
      `${site.replace(/^https:/, 'http:')}: ${show(http)} to ${http.location}, want a redirect to HTTPS; turn on Enforce HTTPS`)
  }
  // site.css stands for any path: the redirect must keep it.
  if (fallback && fallback !== site) {
    const r = await get(new URL('site.css', fallback).href)
    expect([301, 302, 308].includes(r.status) && r.location === new URL('site.css', site).href,
      `${fallback}site.css: ${show(r)} to ${r.location}, want a redirect to ${site}site.css`)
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
  if (pages.build_type === (want.build_type || 'workflow')) ok(`Pages publishes ${pages.html_url} from GitHub Actions`)
  else fail(`Pages builds from a branch; set Settings → Pages → Source: GitHub Actions (${where})`)
  if ((pages.cname || null) === (want.cname || null)) ok(`Pages domain ${pages.cname || 'default'} matches ${SETTINGS}`)
  else fail(`Pages domain is ${pages.cname || 'default'}, ${SETTINGS} says ${want.cname || 'default'}; align them (${where}), then rebuild the docs: gh workflow run cd.docs.yml`)
  if (want.https_enforced !== undefined) {
    if (pages.https_enforced === want.https_enforced) ok(`Pages HTTPS enforcement is ${pages.https_enforced ? 'on' : 'off'}`)
    else fail(`Pages HTTPS enforcement is ${pages.https_enforced ? 'on' : 'off'}, ${SETTINGS} wants ${want.https_enforced ? 'on' : 'off'}; toggle Enforce HTTPS (${where})`)
  }
  if (pages.protected_domain_state && pages.protected_domain_state !== 'verified' && want.cname) {
    fail(`the domain ${want.cname} is ${pages.protected_domain_state}; verify it for the organization`)
  }
  // a publication minutes before the run may still be deploying: retry 8×15s
  const errors = await smoke(pages.html_url, 8, { fallback: expectedSite(null, slug), https: want.https_enforced !== false, tools: expectedTools() })
  if (errors.length) errors.forEach((e) => fail(`site: ${e}`))
  else ok(`site ${pages.html_url} serves its pages and every published tool`)
  return report
}

async function main([mode, ...rest]) {
  const retries = rest.includes('--retries') ? Number(rest[rest.indexOf('--retries') + 1]) : 20
  switch (mode) {
    case 'pages': {
      const errors = pagesCheck(rest[0], settings().pages, repoSlug())
      // the build writes SITE into the og:image of the pages
      const expected = expectedSite(settings().pages, repoSlug())
      if (expected && SITE !== expected) errors.push(`docs/hub/read.mjs SITE is ${SITE}, ${SETTINGS} expects ${expected}; change SITE with pages.cname`)
      errors.forEach((e) => console.error(`pages: ${e}`))
      return errors.length ? 1 : 0
    }
    case 'smoke': {
      const errors = await smoke(rest[0], retries, { fallback: expectedSite(null, repoSlug()), https: settings().pages?.https_enforced !== false, tools: expectedTools() })
      errors.forEach((e) => console.error(`smoke: ${e}`))
      if (!errors.length) console.log(`smoke: ${slash(rest[0])} serves its pages and every published tool`)
      return errors.length ? 1 : 0
    }
    case 'doctor': {
      const report = await doctor()
      for (const [status, msg] of report) console.log(`${status.padEnd(5)} ${msg}`)
      return report.some(([s]) => s === 'fail') ? 1 : 0
    }
    default:
      console.error('usage: pages.mjs pages <base-url> | smoke <site-url> [--retries <n>] | doctor')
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
