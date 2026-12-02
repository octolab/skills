// The data of the catalog site of the hub redesign: what the page shows,
// read at build time from the files the hub holds, and nothing else.
//
// - the artifacts of every publication: plugins/<tool>/ (provenance.json,
//   plugin.json, the skills and their SKILL.md frontmatter);
// - the record of each tool, catalog/<tool>/index.json: schema 2 of the new
//   contract (core.md + the fields of the channel), or the hub-kit schema 1
//   record of generation 1, read as the mixed case;
// - neighbors of the record: the only source of a link to another catalog
//   and of the release note of the chronology (delta Д4.5);
// - history/<tool>/<tag>.json: one file per version the hub listed, the
//   only source of the versions block and of listed_at (delta Д13).
//
// The build reads no index of a neighbour, no tag and no history of git, and
// calls no API (Р22). It never derives nor corrects a value of the record:
// the fallbacks below show what the hub already holds. The rotation (hero,
// fresh) is the catalog's own logic. Nothing here is read from a hand-kept
// list.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compareVersions, frontmatter } from './skill.mjs'

export const CATALOG = 'octolab/skills'
export const SITE = 'https://skills.octolab.org/'
const RESERVED = ['tools', 'install', 'versions']
const FRESH_DAYS = 14
const FRESH_MAX = 6
const HERO_MAX = 3

// --- small helpers -----------------------------------------------------------------

const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'))
const folders = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [])
const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null)
// #Line of record.cue: not empty, no white space at the edges, no two spaces
// in a row, no white space but U+0020, no controls.
const LINE_BAD = /^ | $|  |[\p{Cc}\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/u
const line = (v) => (typeof v === 'string' && v !== '' && !LINE_BAD.test(v) ? v : null)
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const utc = (iso) => {
  if (typeof iso !== 'string') return null
  const t = Date.parse(iso)
  return Number.isNaN(t) ? null : new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z')
}
// #URL of record.cue, and an address the URL parser takes (a port of more
// than 65535 matches the pattern, not the parser).
const URL_FORM = /^https:\/\/[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]+)?([/?#][A-Za-z0-9._~:/?#@!$&()*+,;=%-]*)?$/
const https = (v) => {
  if (typeof v !== 'string' || !URL_FORM.test(v)) return null
  try {
    return { url: v, host: new URL(v).host }
  } catch {
    return null
  }
}

// --- the neighbours, delta Д4.1 and Д4.2 ---------------------------------------------

// The neighbours this catalog shows and the fields it takes from each: its
// row of the matrix of delta Д4.1. A neighbour not named here is not shown.
export const DECLARED = {
  brew: ['url', 'install', 'service', 'service_url'],
  install: ['url', 'install', 'since', 'platforms'],
  vanity: ['url', 'install'],
  changelog: ['url', 'slogan'],
}
// The ids of the commands of core.md §6; an unknown id is skipped.
const KNOWN_IDS = ['brew', 'curl', 'go-install', 'go-get', 'claude', 'codex', 'skills', 'binary']
const FACTS = {
  // a list of { id, command }, every entry of that form (skills-action
  // CONTRACT.md §16), else the fact goes whole; an unknown id is skipped
  install: (v) =>
    Array.isArray(v) && v.every((c) => isObject(c) && typeof c.id === 'string' && line(c.command))
      ? { value: v.filter((c) => KNOWN_IDS.includes(c.id)).map((c) => ({ id: c.id, command: c.command })) }
      : { bad: true },
  service: (v) => (typeof v === 'boolean' ? { value: v } : { bad: true }),
  service_url: (v) => (line(v) ? { value: v } : { bad: true }),
  since: (v) => (line(v) && !/\s/.test(v) ? { value: v } : { bad: true }),
  platforms: (v) => (Array.isArray(v) && v.length > 0 && v.every((p) => typeof p === 'string' && /^[a-z0-9]+\/[a-z0-9_]+$/.test(p)) ? { value: v } : { bad: true }),
  slogan: (v) => (line(v) && [...v].length <= 48 ? { value: v } : { bad: true }),
}

// The neighbors of a record as this catalog takes them (delta Д4.2): an
// undeclared neighbour or field is dropped silently; a bad fact is dropped
// alone, with a warning; a link without a usable https url is dropped whole,
// with a warning. Nothing of a neighbour is never an error.
export function readNeighbors(raw, warn = () => {}, who = 'the record') {
  const out = {}
  if (raw === undefined || raw === null) return out
  if (!isObject(raw)) {
    warn(`${who}: neighbors is not an object; no neighbour is shown`)
    return out
  }
  for (const [hub, fields] of Object.entries(DECLARED)) {
    const link = raw[hub]
    if (link === undefined || link === null) continue
    const u = isObject(link) ? https(link.url) : null
    if (!u) {
      warn(`${who}: neighbors.${hub} has no valid https url; the link is left out`)
      continue
    }
    const kept = { url: u.url, host: u.host }
    for (const f of fields) {
      if (f === 'url' || link[f] === undefined) continue
      const r = FACTS[f](link[f])
      if (r.bad) warn(`${who}: neighbors.${hub}.${f} is not of its form; it is left out`)
      if (r.value !== undefined) kept[f] = r.value
    }
    out[hub] = kept
  }
  return out
}

// --- the history, delta Д13 -------------------------------------------------------------

// The files history/<tool>/<tag>.json, newest version first. A file that is
// not JSON, has no tag or names another repository is left out with a
// warning; the page shows the rest.
export function readHistory(root, tool, repositoryId, warn = () => {}) {
  const dir = join(root, 'history', tool)
  if (!existsSync(dir)) return []
  const out = []
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    let h
    try {
      h = readJSON(join(dir, f))
    } catch (e) {
      warn(`history/${tool}/${f}: not JSON (${e.message}); left out`)
      continue
    }
    if (!isObject(h) || !line(h.tag) || `${h.tag}.json` !== f) {
      warn(`history/${tool}/${f}: no tag, or a tag other than its name; left out`)
      continue
    }
    if (repositoryId != null && h.repository_id !== repositoryId) {
      warn(`history/${tool}/${f}: repository_id ${h.repository_id} is not the record's ${repositoryId}; left out`)
      continue
    }
    const version = h.tag.replace(/^v/, '')
    out.push({
      tag: h.tag,
      version,
      hubTag: `${tool}--v${version}`,
      sha: line(h.sha),
      listed_at: utc(h.listed_at),
      published_at: utc(h.published_at),
      slogan: line(h.slogan),
      release: https(h.links?.release)?.url ?? null,
      notes: https(h.notes?.url)?.url ?? null,
      profile: line(h.profile),
      skills: Array.isArray(h.skills) ? h.skills.filter(line) : [],
      range: line(h.tool_version_range),
    })
  }
  return out.sort((a, b) => compareVersions(b.version, a.version))
}

// --- the record ----------------------------------------------------------------------

// The fields of the channel of a schema 2 record. Their names are set by the
// schema of skills-action (skills/contract/); this is the one place that
// knows them.
// skills-action CONTRACT.md §2: skills[], tool_version_range, platforms,
// surface {embedded, binary, mcp}, guide.
function channelOf(rec) {
  const s = rec.surface ?? {}
  return {
    binary: text(s.binary),
    embedded: s.embedded === true,
    mcp: s.mcp === true,
    guide: text(rec.guide),
    platforms: Array.isArray(rec.platforms) ? rec.platforms : [],
  }
}

const EMPTY_PROJECT = { title: null, about: null, description: null, emoji: null, url: null, kind: null, theme: null, family: null, status: null, archived: false, fork: false, upstream: null, license: null }

// What the page reads from a record, whichever its form. A schema 2 record
// is read as it is; a hub-kit schema 1 record only by the fields that mean
// the same (the mixed case, Р8); without a record nothing describes the tool.
export function readRecord(rec, tool) {
  if (rec?.schema === 2) {
    return {
      form: 'schema 2',
      profile: rec.profile,
      repository_id: rec.repository_id,
      repository: rec.repository,
      tag: rec.tag,
      sha: rec.sha,
      published_at: rec.published_at,
      slogan: rec.slogan,
      release: rec.links?.release ?? null,
      publisher: rec.publisher,
      project: { ...EMPTY_PROJECT, ...rec.project },
      thumb: rec.thumb === 'thumb.png' ? 'thumb.png' : null,
      channel: channelOf(rec),
      summaries: Object.fromEntries((rec.skills ?? []).map((k) => [k.name, k.summary])),
      skillPlatforms: Object.fromEntries((rec.skills ?? []).map((k) => [k.name, k.platforms])),
      skillNames: (rec.skills ?? []).map((k) => k.name),
      range: rec.tool_version_range ?? null,
      neighbors: rec.neighbors,
    }
  }
  if (rec?.schema === 1) {
    const h = rec.hub ?? {}
    return {
      form: 'hub-kit schema 1',
      profile: null,
      repository_id: null,
      repository: rec.repository,
      tag: null,
      sha: null,
      published_at: null,
      slogan: null,
      release: null,
      publisher: rec.publisher,
      // hub-kit status: active, experimental, legacy as they are; archived
      // and fork become the flags (data-register §3); template is a kind;
      // personal has no counterpart and is shown as legacy, in Earlier.
      project: {
        ...EMPTY_PROJECT,
        title: text(rec.title),
        about: text(rec.tagline),
        description: text(rec.summary),
        emoji: text(rec.emoji),
        url: text(rec.site),
        kind: rec.status === 'template' ? 'template' : text(rec.kind),
        status: ['active', 'experimental', 'legacy'].includes(rec.status) ? rec.status : rec.status === 'personal' ? 'legacy' : 'active',
        archived: rec.status === 'archived',
        fork: rec.status === 'fork',
      },
      thumb: null,
      channel: { binary: text(h.binary), embedded: h.embedded === true, mcp: false, guide: text(h.guide), platforms: [] },
      summaries: h.skills ?? {},
    }
  }
  return null
}

// --- the rules of display, core.md §4 --------------------------------------------------

// Simple lowercase by code point, then letters and digits only (rule 1).
const letters = (s) => [...(s ?? '')].map((c) => c.toLowerCase()).join('').replace(/[^\p{L}\p{N}]/gu, '')

// Rules 1–3; every rule that hides the description is named.
export function shownDescription(p) {
  if (!p.description) return { text: null, why: 'none', hidden_by: [] }
  const hidden_by = []
  if (p.about != null && letters(p.description) === letters(p.about)) hidden_by.push({ rule: 1, reason: 'equal-to-about' })
  if (p.title == null && p.kind !== 'template') hidden_by.push({ rule: 2, reason: 'untouched-template-copy' })
  if (p.fork) hidden_by.push({ rule: 3, reason: 'fork' })
  return hidden_by.length ? { text: null, why: hidden_by.map((h) => h.reason).join('+'), hidden_by } : { text: p.description, why: 'shown', hidden_by }
}

export const shownState = (p) => (p.archived ? 'archived' : p.status ?? 'active')

// What's new (delta Д4.5): the slogan of the record, else the slogan of the
// release note the publisher passed (neighbors.changelog); else no block.
// The release note is shown only with neighbors.changelog; the release on
// GitHub is links.release of the record, apart from the chronology.
export const whatsNew = (slogan, changelog) =>
  slogan ? { shown: true, value: slogan, source: 'record' } : changelog?.slogan ? { shown: true, value: changelog.slogan, source: 'neighbors.changelog' } : { shown: false, value: null, source: null }

// The rules of display of core.md §4 with delta Д4.5 on one record.
export function display(rec, warn) {
  const p = { ...EMPTY_PROJECT, ...rec.project }
  const d = shownDescription(p)
  const n = readNeighbors(rec.neighbors, warn)
  return {
    repository: rec.repository,
    tag: rec.tag ?? null,
    description: { shown: !!d.text, value: d.text, hidden_by: d.hidden_by },
    state: shownState(p),
    whats_new: whatsNew(rec.slogan ?? null, n.changelog),
    notes: n.changelog?.url ?? null,
    release: https(rec.links?.release)?.url ?? null,
  }
}

// --- the tools -----------------------------------------------------------------------

function readSkills(dir, order) {
  const names = folders(join(dir, 'skills'))
  const sorted = [...order.filter((n) => names.includes(n)), ...names.filter((n) => !order.includes(n))]
  return sorted.map((name) => {
    let fm = {}
    try {
      fm = frontmatter(readFileSync(join(dir, 'skills', name, 'SKILL.md'), 'utf8'))
    } catch {}
    const m = fm.metadata ?? {}
    return {
      name,
      description: text(fm.description),
      summary: text(m.summary),
      platforms: text(m.platforms)?.split(/\s+/) ?? [],
      range: text(m['tool-version-range']),
    }
  })
}

function readTool(root, tool, ctx) {
  const dir = join(root, 'plugins', tool)
  const prov = readJSON(join(dir, 'provenance.json'))
  const plugin = existsSync(join(dir, '.claude-plugin', 'plugin.json')) ? readJSON(join(dir, '.claude-plugin', 'plugin.json')) : {}
  const recFile = join(root, 'catalog', tool, 'index.json')
  let raw = null
  if (existsSync(recFile)) {
    try {
      raw = readJSON(recFile)
    } catch {
      ctx.warn(`${tool}: catalog/${tool}/index.json is not JSON; shown without a record`)
    }
  }
  const rec = readRecord(raw, tool)
  if (!rec) ctx.warn(`${tool}: no record; shown from its plugin.json until a publication writes one`)
  else if (rec.form !== 'schema 2') ctx.warn(`${tool}: ${rec.form} record (mixed case), read by the fields that mean the same`)
  // A record behind its artifact: an old pin published a newer version. The
  // version shown is the artifact's; the words of the record stay, but what
  // belongs to its release (slogan, release link, neighbors) is not shown
  // next to another version (delta Д4.5).
  const tag = prov.source.tag
  const lagging = rec?.form === 'schema 2' && rec.tag !== tag
  if (lagging) ctx.warn(`${tool}: outdated ${rec.profile} record (${rec.tag}, the artifact is ${tag}); its next publication rewrites it`)
  const own = rec?.form === 'schema 2' && !lagging

  const order = prov.skills ? Object.keys(prov.skills) : [tool]
  // The words of a skill come from the record (schema 2: skills[] of the
  // record; schema 1: hub.skills); without a record, from SKILL.md itself.
  const skills = readSkills(dir, order).map((s) => ({
    ...s,
    summary: rec ? text(rec.summaries?.[s.name]) : s.summary,
    platforms: rec?.skillPlatforms ? rec.skillPlatforms[s.name] ?? [] : s.platforms,
  }))
  const main = skills.find((s) => s.name === tool) ?? skills[0]

  const repository = rec?.repository ?? prov.source.repository
  const project = rec?.project ?? { ...EMPTY_PROJECT }

  // The versions: the history files of the hub (delta Д13.4). The current
  // one is the file of the artifact's tag; a publication of an old pin
  // writes none, and the version is then shown without a day in the hub.
  const history = readHistory(root, tool, rec?.repository_id ?? null, ctx.warn)
  const current = history.find((h) => h.tag === tag) ?? null
  if (!current) ctx.warn(`${tool}: no history file for ${tag} (history/${tool}/${tag}.json); the version is shown without its day in the hub`)

  // The neighbours: neighbors of its own record only, at its own tag.
  const nb = own ? readNeighbors(rec.neighbors, ctx.warn, tool) : {}
  const cmd = (hub, id) => (nb[hub]?.install ?? []).filter((c) => c.id === id).map((c) => c.command)
  const neighbours = {
    brew: cmd('brew', 'brew')[0] ?? null,
    service: nb.brew?.service === true ? { service_url: nb.brew.service_url ?? null } : null,
    curl: cmd('install', 'curl')[0] ?? null,
    since: nb.install?.since ?? null,
    binaries: nb.install?.platforms ?? [],
    go: cmd('vanity', 'go-install'),
    pages: [['homebrew-tap', nb.brew], ['install', nb.install], ['vanity', nb.vanity]].filter(([, l]) => l).map(([hub, l]) => ({ hub, url: l.url, host: l.host })),
  }
  const slogan = whatsNew(own ? rec.slogan : null, nb.changelog).value
  const notes = nb.changelog?.url ?? null
  const release = own ? https(rec.release)?.url ?? null : null

  const surfaces = []
  if (neighbours.service) surfaces.push('local-service')
  if (rec?.channel.mcp) surfaces.push('mcp')
  if (rec?.channel.embedded) surfaces.push('embedded')

  return {
    name: tool,
    record: rec ? { form: rec.form, profile: rec.profile, publisher: rec.publisher } : null,
    repository_id: rec?.repository_id ?? null,
    repository,
    changelog: !!nb.changelog,
    project,
    description: shownDescription(project),
    state: shownState(project),
    title: project.title ?? tool,
    emoji: project.emoji,
    about: project.about ?? (rec ? null : text(plugin.description)),
    thumb: rec?.thumb ? `catalog/${tool}/thumb.png` : null,
    slogan,
    notes,
    release,
    published_at: own ? rec.published_at ?? null : current?.published_at ?? null,
    version: prov.version,
    tag,
    sha: prov.source.commit,
    digest: prov.digest?.value ?? null,
    range: (own ? rec.range : null) ?? main?.range ?? null,
    skills,
    channel: rec?.channel ?? { binary: null, embedded: false, mcp: false, guide: null, platforms: [] },
    guide: rec?.channel.guide ?? `https://github.com/${repository}/blob/${tag}/${prov.source.path}/SKILL.md`,
    surfaces,
    neighbours,
    listed_at: current?.listed_at ?? null,
    // every publication tags the hub <tool>--v<version>
    hubTag: `${tool}--v${prov.version}`,
    history,
  }
}

// The anchor of a tool on the home page: its name, unless it takes the name
// of a section.
export const anchor = (name) => (RESERVED.includes(name) ? `tool-${name}` : name)

// --- the catalog ---------------------------------------------------------------------

export function readCatalog({ root, now = new Date().toISOString() }) {
  const warnings = []
  const warn = (m) => warnings.push(m)
  const ctx = { warn }
  const tools = folders(join(root, 'plugins'))
    .filter((t) => existsSync(join(root, 'plugins', t, 'provenance.json')))
    .map((t) => readTool(root, t, ctx))
  for (const t of tools) {
    if (RESERVED.includes(t.name)) warn(`${t.name}: takes the name of a section, anchored at #tool-${t.name}`)
    if (!t.project.theme && t.record) warn(`${t.name}: no theme, shown under "Not sorted yet"`)
  }

  const byDate = [...tools].sort((a, b) => (b.listed_at ?? '').localeCompare(a.listed_at ?? '') || a.name.localeCompare(b.name))
  const hero = byDate.slice(0, HERO_MAX).map((t) => t.name)
  const since = new Date(Date.parse(now) - FRESH_DAYS * 864e5).toISOString()
  const fresh = byDate.filter((t) => !hero.includes(t.name) && t.listed_at && t.listed_at >= since).slice(0, FRESH_MAX).map((t) => t.name)

  // Shelves by theme; inside, a card for an active tool with words to show,
  // a row for the rest; earlier (legacy, archived, fork) and unsorted apart.
  const earlier = []
  const unsorted = []
  // no prototype: a theme is an open value, "constructor" included (Д5)
  const shelves = Object.create(null)
  for (const t of byDate) {
    if (t.state === 'legacy' || t.state === 'archived' || t.project.fork) earlier.push(t.name)
    else if (!t.project.theme) unsorted.push(t.name)
    else {
      const s = (shelves[t.project.theme] ??= { cards: [], rows: [] })
      const words = t.about || t.description.text
      ;(t.state === 'active' && words ? s.cards : s.rows).push(t.name)
    }
  }
  // The shelves: the theme of the latest publication first, ties in the order
  // of the vocabulary (structure.md §2). byDate fills them newest first.
  const THEME_ORDER = ['agents', 'dev-workflow', 'knowledge', 'productivity', 'go-toolkit', 'platform']
  const latest = (th) => byDate.find((t) => t.project.theme === th && shelves[th].cards.concat(shelves[th].rows).includes(t.name))?.listed_at ?? ''
  // A value outside the vocabulary is a theme as it is (delta Д5): after the
  // known ones on a tie, by its name.
  const rank = (th) => (THEME_ORDER.includes(th) ? THEME_ORDER.indexOf(th) : THEME_ORDER.length)
  const shelfOrder = Object.keys(shelves).sort((a, b) => latest(b).localeCompare(latest(a)) || rank(a) - rank(b) || a.localeCompare(b))
  return { catalog: CATALOG, generated_at: utc(now), tools, hero, fresh, shelves, shelfOrder, unsorted, earlier, warnings }
}

// --- the commands of this catalog ------------------------------------------------------

export function installCommands(t) {
  const out = [
    { id: 'claude', command: `claude plugin install ${t.name}@octolab` },
    { id: 'codex', command: `codex plugin add ${t.name}@octolab` },
    { id: 'skills', command: `npx skills add ${CATALOG} ${t.skills.map((s) => `--skill ${s.name}`).join(' ')}` },
  ]
  if (t.channel.embedded) out.push({ id: 'binary', command: `${t.channel.binary ?? t.name} skill install --agent claude-code` })
  return out
}
