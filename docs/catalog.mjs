// The data of the site, read at build time from the catalog itself: what
// every publication wrote (plugins/<tool>/: provenance.json, plugin.json and
// the skills), the record that describes each tool (catalog/<tool>/index.json,
// in the format of hub-kit) and the <tool>--v<version> tags. The hero and the
// texts of the tiers are site copy in tiers.mjs. A new tool or a new release
// reaches the page with no edit here (see AGENTS.md, "The site").
//
// Tolerance (hub contract §5.2): what a publisher causes, a tool without a
// record, a broken record of an action, a published skill its record does not
// describe, is a warning, and the tool shows from what is valid: under "Just
// published", from its plugin.json, when nothing describes it. What the
// maintainer writes, a record with publisher "maintainer", tiers.mjs and the
// marketplace header of catalog.json, stops the build. The registry of
// catalog.json (tools) is the gate of skills-action up to v0.2.x; the site
// does not read it.
//
// Provenance (§5.3): while the repository variable HUB_PROVENANCE is 'on', a
// tool that .github/scripts/provenance.mjs does not verify is left out.
//
// Consistency (§5.4): a command that names another hub, the install line
// `brew install --formula octolab/tap/<name>` or an install.octolab.org
// script, shows only when that hub's main already holds the artifact. The
// build reads Formula/ of octolab/homebrew-tap and dist/ of octolab/install
// through the GitHub API, read-only, with the token of the workflow
// (GH_TOKEN), as octolab/install reads the tap and this catalog; HUB_PRESENCE
// answers instead for an offline build.
//
// Zero dependencies: Node, hub-kit and, for the dates, the release history and
// the provenance, git.
//
//   node docs/catalog.mjs                                      the tiers, the hero and every warning
//   HUB_PRESENCE='{"tap":["reminders"],"install":[]}' node docs/catalog.mjs   offline

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { HUBS, MAINTAINER, RECORD_DIR, RECORD_FILE, isName, parseRecord, recordPath } from '../.github/scripts/hub-kit.mjs'
import { unverified } from '../.github/scripts/provenance.mjs'
import { HERO, TIERS } from './tiers.mjs'

// docs/ lives in the root of the catalog; the build runs from docs/.
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const CATALOG = 'octolab/skills'
// The hub of this catalog in the records: hub-kit checks their hub section
// with the fields of skills.
const HUB = 'skills'
// The sections of the page; a card's anchor is the tool's name, unless it
// would take one of these.
const ANCHORS = ['tools', 'install', 'versions']
// The tiers of the page, in their order (contract §5.5); their texts are in
// tiers.mjs.
export const TIER_IDS = ['products', 'tools', 'new', 'earlier']
const MAX_HERO = 3

// --- read like the publisher ---------------------------------------------------
// frontmatter and compareVersions follow parseFrontmatter and compareVersions
// of octomation/skills-action (scripts/lib.mjs), so a skill the publisher
// accepts is a skill the site reads. The site only reads: what the publisher
// refuses never reaches the catalog.

export function frontmatter(text) {
  const lines = text.split(/\r?\n/)
  if (lines[0] !== '---') throw new Error('SKILL.md must start with a --- frontmatter line')
  const end = lines.indexOf('---', 1)
  if (end < 0) throw new Error('SKILL.md frontmatter has no closing --- line')
  const body = lines.slice(1, end)
  const data = {}
  let i = 0
  const indent = (line) => line.length - line.trimStart().length
  const blank = (line) => line.trim() === ''
  const scalar = (raw) => {
    const v = raw.trim()
    if (v.startsWith('"')) return JSON.parse(v)
    if (v.startsWith("'")) return v.slice(1, -1).replaceAll("''", "'")
    return v
  }
  const block = (style, base) => {
    const out = []
    while (i < body.length && (blank(body[i]) || indent(body[i]) > base)) {
      out.push(blank(body[i]) ? '' : body[i].slice(base + 2))
      i++
    }
    while (out.length && out[out.length - 1] === '') out.pop()
    let joined = out.join('\n')
    if (style.startsWith('>')) {
      joined = ''
      let empty = 0
      for (const line of out) {
        if (line === '') {
          empty++
          continue
        }
        if (joined) joined += empty ? '\n'.repeat(empty) : ' '
        else if (empty) joined += '\n'.repeat(empty)
        joined += line
        empty = 0
      }
    }
    return style.endsWith('-') ? joined : joined + '\n'
  }
  const entries = (base, target) => {
    while (i < body.length) {
      const line = body[i]
      if (blank(line) || line.trimStart().startsWith('#')) {
        i++
        continue
      }
      if (indent(line) < base) return
      const m = line.slice(base).match(/^([A-Za-z0-9_.-]+):(?:[ ]+(.*))?$/)
      if (!m) throw new Error(`SKILL.md: unsupported line: ${line.trim()}`)
      const [, key, rest = ''] = m
      i++
      if (/^[>|]-?$/.test(rest)) target[key] = block(rest, base)
      else if (rest === '') {
        const map = {}
        entries(base + 2, map)
        target[key] = map
      } else target[key] = scalar(rest)
    }
  }
  entries(0, data)
  return data
}

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?$/

function parseVersion(v) {
  const m = SEMVER.exec(v)
  return m ? { core: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split('.') : [] } : null
}

export function compareVersions(a, b) {
  const x = parseVersion(a)
  const y = parseVersion(b)
  if (!x || !y) return a < b ? -1 : a > b ? 1 : 0
  for (let k = 0; k < 3; k++) if (x.core[k] !== y.core[k]) return x.core[k] < y.core[k] ? -1 : 1
  if (!x.pre.length || !y.pre.length) return Math.sign(y.pre.length - x.pre.length)
  for (let k = 0; k < Math.max(x.pre.length, y.pre.length); k++) {
    if (x.pre[k] === undefined) return -1
    if (y.pre[k] === undefined) return 1
    const [p, q] = [x.pre[k], y.pre[k]]
    if (p === q) continue
    const [np, nq] = [/^\d+$/.test(p), /^\d+$/.test(q)]
    if (np && nq) return +p < +q ? -1 : 1
    if (np !== nq) return np ? -1 : 1
    return p < q ? -1 : 1
  }
  return 0
}

// --- git ------------------------------------------------------------------------

function git(args, root) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

// A shallow clone has the files but not their history: its dates would be
// those of the shallow boundary, so it gives none.
const fullHistory = (root) => git(['rev-parse', '--is-shallow-repository'], root)?.trim() === 'false'

// Every <tool>--v<version> tag with the date of its commit, oldest first.
// Without git, tags or full history, the page shows no history.
export function releases(tool, root = ROOT) {
  if (!fullHistory(root)) return []
  const out = git(['for-each-ref', '--format=%(refname:short) %(*committerdate:iso-strict) %(committerdate:iso-strict)', `refs/tags/${tool}--v*`], root)
  if (!out) return []
  return out.split('\n').filter(Boolean).map((line) => {
    const [tag, ...dates] = line.trim().split(/\s+/)
    return { tag, version: tag.slice(tool.length + 3), date: dates.find(Boolean)?.slice(0, 10) ?? null }
  }).sort((a, b) => compareVersions(a.version, b.version))
}

// The date of the last commit that changed a file, or null.
function lastChange(path, root) {
  if (!fullHistory(root)) return null
  return git(['log', '-1', '--format=%cI', '--', path], root)?.trim().slice(0, 10) || null
}


// --- the catalog ----------------------------------------------------------------

const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'))
const folders = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [])
const isText = (v) => typeof v === 'string' && v.trim() !== ''
const isURL = (v) => {
  try {
    return isText(v) && new URL(v).protocol === 'https:'
  } catch {
    return false
  }
}

// Who answers for a record: the maintainer for publisher "maintainer", the
// publisher for any other. A file that does not say is the maintainer's,
// unless a bot committed it last: an action writes canonical JSON, so a file
// that is not JSON at all was most likely edited by hand.
function ownerOf(text, path, root) {
  try {
    const { publisher } = JSON.parse(text)
    if (typeof publisher === 'string') return publisher === MAINTAINER ? MAINTAINER : 'publisher'
  } catch {
    // decided by the history below
  }
  return /\[bot\]$/.test(git(['log', '-1', '--format=%an', '--', path], root)?.trim() ?? '') ? 'publisher' : MAINTAINER
}

// What a card of this site needs beyond what hub-kit checks: an emoji, how to
// get the binary and a summary for every skill the record lists, and only
// for those.
function checkCard(record) {
  const at = recordPath(record.name)
  const problems = []
  if (!record.emoji) problems.push(`${at}: emoji is required on this site`)
  if (!record.hub.install) problems.push(`${at}: hub.install is required on this site: how to get the binary`)
  const listed = [record.name, ...(record.hub['extra-skills'] ?? [])]
  for (const skill of Object.keys(record.hub.skills ?? {})) {
    if (!listed.includes(skill)) problems.push(`${at}: hub.skills.${skill} is neither ${record.name} nor one of its extra-skills`)
  }
  for (const skill of listed) {
    if (!isText(record.hub.skills?.[skill])) problems.push(`${at}: hub.skills.${skill} is missing: a summary for every skill the record lists`)
  }
  return problems
}

// Every record of catalog/, checked whether or not its tool has published: a
// maintainer record and the plugin it describes may land in any order. A
// record that does not parse is dropped; one with problems of its card is
// kept and shows what it has.
function readRecords(root, report) {
  const records = new Map()
  for (const name of folders(join(root, RECORD_DIR))) {
    const path = recordPath(name)
    if (!existsSync(join(root, path))) {
      report('publisher', `${RECORD_DIR}/${name}/: no ${RECORD_FILE}; the folder is ignored`)
      continue
    }
    const text = readFileSync(join(root, path), 'utf8')
    const owner = ownerOf(text, path, root)
    const { record, errors } = parseRecord(text, { hub: HUB })
    if (!record) {
      for (const e of errors) report(owner, `${path}: ${e.replace(/^catalog\/\S+\/index\.json: /, '')}`)
      continue
    }
    if (record.name !== name) {
      report(owner, `${path}: name is ${record.name}, not ${name}, the name of its folder`)
      continue
    }
    for (const p of checkCard(record)) report(owner, p)
    records.set(name, record)
  }
  return records
}

// The site copy of tiers.mjs is the maintainer's: any problem stops the build.
function checkCopy(hero, tiers, known) {
  const at = 'docs/tiers.mjs'
  const errors = []
  if (!Array.isArray(hero)) return [`${at}: HERO must be a list of names`]
  if (hero.length > MAX_HERO) errors.push(`${at}: HERO names ${hero.length} tools, at most ${MAX_HERO}`)
  if (new Set(hero).size !== hero.length) errors.push(`${at}: HERO names a tool twice`)
  for (const name of hero) {
    if (!isName(name)) errors.push(`${at}: HERO: ${JSON.stringify(name)} is not a tool name`)
    else if (!known.has(name)) errors.push(`${at}: HERO names ${name}, which has neither plugins/${name}/ nor ${RECORD_DIR}/${name}/`)
  }
  const ids = Array.isArray(tiers) ? tiers.map((t) => t?.id) : []
  if (ids.join() !== TIER_IDS.join()) errors.push(`${at}: TIERS must hold ${TIER_IDS.join(', ')}, in this order`)
  for (const tier of Array.isArray(tiers) ? tiers : []) {
    for (const key of ['eyebrow', 'lead']) if (!isText(tier?.[key])) errors.push(`${at}: TIERS ${tier?.id}: ${key} is required`)
  }
  return errors
}

// The tier of a tool comes from its record (contract §5.5).
export function tierOf(record) {
  if (!record) return 'new'
  if (record.status === 'active') return record.site ? 'products' : 'tools'
  if (record.status === 'template' || record.status === 'experimental') return 'tools'
  return 'earlier'
}

// --- the other hubs ---------------------------------------------------------------
// The other hubs a command on the page may name, the artifact a line names
// in each and how a listing of its folder on main reads.
export const OTHER_HUBS = {
  tap: {
    repository: HUBS.tap,
    dir: 'Formula',
    name: (entry) => (entry.type === 'file' && entry.name.endsWith('.rb') ? entry.name.slice(0, -'.rb'.length) : null),
    file: (name) => `Formula/${name}.rb`,
    refs: (line) => [...line.matchAll(/\boctolab\/(?:homebrew-)?tap\/([a-z0-9][a-z0-9@._+-]*)/g)].map((m) => m[1]),
  },
  install: {
    repository: HUBS.install,
    dir: 'dist',
    name: (entry) => (entry.type === 'file' ? entry.name : null),
    file: (name) => `dist/${name}`,
    refs: (line) => [...line.matchAll(/\binstall\.octolab\.org\/([a-z0-9][a-z0-9._-]*)/g)].map((m) => m[1]),
  },
}

async function getJSON(url, token) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'octolab-skills-catalog', ...(token && { authorization: `Bearer ${token}` }) }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// The answer of HUB_PRESENCE: {"tap": [names], "install": [names]}; a hub it
// does not name is not read. A malformed answer is the maintainer's: it throws.
export function presenceFrom(text) {
  let answer
  try {
    answer = JSON.parse(text)
  } catch (err) {
    throw new Error(`HUB_PRESENCE is not JSON: ${err.message}`)
  }
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) throw new Error('HUB_PRESENCE must map tap and install to lists of names')
  const out = { unreadable: {} }
  for (const key of Object.keys(OTHER_HUBS)) {
    if (Array.isArray(answer[key])) out[key] = new Set(answer[key])
    else {
      out[key] = null
      out.unreadable[key] = `${OTHER_HUBS[key].repository}: not in HUB_PRESENCE`
    }
  }
  return out
}

// What the main branches of the other hubs hold: { tap: Set, install: Set }.
// A hub that cannot be read is null, with the reason: the page then shows no
// line that names it; it does not guess.
export async function hubPresence({ get = getJSON, token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN, env = process.env } = {}) {
  if (env.HUB_PRESENCE) return presenceFrom(env.HUB_PRESENCE)
  const out = { unreadable: {} }
  for (const [key, hub] of Object.entries(OTHER_HUBS)) {
    try {
      const list = await get(`https://api.github.com/repos/${hub.repository}/contents/${hub.dir}?ref=main`, token)
      if (!Array.isArray(list)) throw new Error(`${hub.dir} is not a folder`)
      out[key] = new Set(list.map(hub.name).filter(Boolean))
    } catch (err) {
      out[key] = null
      out.unreadable[key] = `${hub.repository}: ${hub.dir}/ on main is not readable (${err.message})`
    }
  }
  return out
}

// Why a line may not be shown: every artifact it names on another hub that
// the hub's main does not hold, or cannot be read. hubs null: nothing read.
export function missingOnHubs(line, hubs) {
  const missing = []
  for (const [key, hub] of Object.entries(OTHER_HUBS)) {
    for (const name of hub.refs(line)) {
      const held = hubs?.[key]
      if (!held) missing.push(hubs?.unreadable?.[key] ?? `${hub.repository}: not read`)
      else if (!held.has(name)) missing.push(`${hub.repository} has no ${hub.file(name)} on main yet`)
    }
  }
  return missing
}

// Inside a tier, the latest release first; then by name.
export const latestFirst = (a, b) => (b.published ?? '').localeCompare(a.published ?? '') || a.tool.localeCompare(b.tool)

// The order of the skills of a tool: the main one, the extra skills as its
// record lists them, then as its provenance records them, then by name.
function skillOrder(tool, record, recorded) {
  const order = [tool, ...(record?.hub['extra-skills'] ?? []), ...Object.keys(recorded)]
  const rank = (s) => (order.includes(s) ? order.indexOf(s) : order.length)
  return (a, b) => rank(a) - rank(b) || a.localeCompare(b)
}

// hidden: the tools to leave out with the reasons, by default those that
// provenance.mjs does not verify while HUB_PROVENANCE is 'on'. hubs: the
// answer of hubPresence; without it no line that names another hub shows.
export function loadCatalog(root = ROOT, { hero = HERO, tiers = TIERS, hidden, hubs = null } = {}) {
  const errors = []
  const warnings = []
  const report = (owner, message) => (owner === MAINTAINER ? errors : warnings).push(message)

  const header = readJSON(join(root, 'catalog.json')).marketplace
  if (!isText(header?.name)) errors.push('catalog.json: marketplace.name is required')
  const records = readRecords(root, report)
  const plugins = folders(join(root, 'plugins'))
  errors.push(...checkCopy(hero, tiers, new Set([...plugins, ...records.keys()])))
  hidden ??= unverified(root)

  const tools = []
  for (const tool of plugins) {
    const base = join(root, 'plugins', tool)
    // A tool shows once its first release is published.
    if (!existsSync(join(base, 'provenance.json'))) continue
    if (hidden.has(tool)) {
      warnings.push(...hidden.get(tool).map((reason) => `${tool} is left out, its provenance is not verified: ${reason}`))
      continue
    }
    let prov
    try {
      prov = readJSON(join(base, 'provenance.json'))
    } catch (err) {
      warnings.push(`plugins/${tool}/provenance.json: ${err.message}; ${tool} is left out`)
      continue
    }
    if (!isText(prov.version) || !prov.source?.repository || !prov.source?.tag) {
      warnings.push(`plugins/${tool}/provenance.json: no version or source; ${tool} is left out`)
      continue
    }
    let plugin = {}
    try {
      plugin = readJSON(join(base, '.claude-plugin', 'plugin.json'))
    } catch (err) {
      warnings.push(`plugins/${tool}/.claude-plugin/plugin.json: ${err.message}`)
    }
    const record = records.get(tool) ?? null
    if (!record) warnings.push(`${tool}: no valid ${recordPath(tool)}; shown under "Just published", from its plugin`)
    if (ANCHORS.includes(tool)) warnings.push(`${tool}: the name of a section of the page; its card is anchored at #tool-${tool}`)

    const recorded = prov.skills || { [tool]: { path: prov.source.path, digest: prov.digest?.value } }
    const skills = folders(join(base, 'skills')).sort(skillOrder(tool, record, recorded)).map((skill) => {
      const file = join('plugins', tool, 'skills', skill, 'SKILL.md')
      let range = null
      try {
        range = frontmatter(readFileSync(join(root, file), 'utf8')).metadata?.['tool-version-range'] ?? null
      } catch (err) {
        warnings.push(`${file}: ${err.message}`)
      }
      const summary = record?.hub.skills?.[skill] ?? null
      if (record && !summary) warnings.push(`plugins/${tool}/skills/${skill}: published, but ${recordPath(tool)} has no summary for it; shown without one`)
      return { name: skill, id: `${tool}:${skill}`, summary, range, digest: recorded[skill]?.digest ?? null }
    })

    const catalogTag = `${tool}--v${prov.version}`
    // The publisher commits, then tags: a build of the publication commit may
    // run before the tag exists. The release is in the history either way,
    // dated by the last commit of its record until its tag arrives.
    const history = releases(tool, root)
    const tagged = history.find((r) => r.version === prov.version)
    const date = tagged?.date ?? lastChange(join('plugins', tool, 'provenance.json'), root)
    if (!tagged && date) history.push({ tag: catalogTag, version: prov.version, date })
    const repository = record?.repository ?? prov.source.repository
    // How to get the binary, when it names another hub: only once that
    // hub's main holds the artifact (contract §5.4).
    let install = record?.hub.install ?? null
    const missing = install ? missingOnHubs(install, hubs) : []
    if (missing.length) {
      warnings.push(`${tool}: "${install}" is not shown: ${missing.join('; ')}`)
      install = null
    }
    tools.push({
      tool,
      anchor: ANCHORS.includes(tool) ? `tool-${tool}` : tool,
      tier: tierOf(record),
      described: Boolean(record),
      emoji: record?.emoji ?? null,
      tagline: record?.tagline ?? null,
      summary: record?.summary ?? (isText(plugin.description) ? plugin.description : null),
      install,
      guide: record?.hub.guide ?? null,
      // unknown until a record says: neither claimed nor denied
      embedded: record ? record.hub.embedded === true : null,
      binary: record?.hub.binary ?? tool,
      repository,
      homepage: [record?.site, plugin.homepage].find(isURL) ?? `https://github.com/${repository}`,
      version: prov.version,
      range: skills[0]?.range ?? null,
      source: prov.source,
      sourceUrl: `https://github.com/${prov.source.repository}/tree/${prov.source.tag}/${prov.source.path}`,
      catalogTag,
      catalogUrl: `https://github.com/${CATALOG}/tree/${catalogTag}/plugins/${tool}`,
      provenanceUrl: `https://github.com/${CATALOG}/blob/${catalogTag}/plugins/${tool}/provenance.json`,
      releaseNotes: record?.changelog?.replaceAll('{version}', prov.version) ?? null,
      published: date,
      history,
      skills,
    })
  }

  if (errors.length) throw new Error(`the catalog site cannot show the catalog:\n  ${errors.join('\n  ')}`)

  const byTier = TIER_IDS.map((id) => ({ ...tiers.find((t) => t.id === id), tools: tools.filter((t) => t.tier === id).sort(latestFirst) }))
  const ordered = byTier.flatMap((t) => t.tools)
  const shown = hero.map((name) => ordered.find((t) => t.tool === name))
  hero.filter((_, i) => !shown[i]).forEach((name) => warnings.push(`docs/tiers.mjs: the hero names ${name}, which the page does not show: not published yet or left out`))
  const dates = tools.map((t) => t.published).filter(Boolean).sort()
  return {
    name: header.name,
    tools: ordered,
    hero: shown.filter(Boolean),
    tiers: byTier,
    skills: tools.reduce((n, t) => n + t.skills.length, 0),
    releases: tools.reduce((n, t) => n + t.history.length, 0),
    updated: dates.at(-1) ?? null,
    warnings,
  }
}

// The catalog of this build, once: what the other hubs hold is read first.
let cached
export const catalog = () => (cached ??= hubPresence().then((hubs) => loadCatalog(ROOT, { hubs })))

export function formatDate(iso) {
  if (!iso) return null
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// node docs/catalog.mjs: what the page will show, and every warning; in
// GitHub Actions the warnings are annotations of the run. No top-level await:
// the site bundles this module.
async function main() {
  try {
    const c = loadCatalog(ROOT, { hubs: await hubPresence() })
    for (const tier of c.tiers) if (tier.tools.length) console.log(`${tier.id}: ${tier.tools.map((t) => `${t.tool} v${t.version}`).join(', ')}`)
    console.log(`hero: ${c.hero.map((t) => t.tool).join(', ') || 'none'}`)
    for (const w of c.warnings) console.log(process.env.GITHUB_ACTIONS ? `::warning title=Catalog::${w}` : `warning: ${w}`)
  } catch (err) {
    console.error(process.env.GITHUB_ACTIONS ? `::error title=Catalog::${err.message.replaceAll('\n', '%0A')}` : err.message)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
