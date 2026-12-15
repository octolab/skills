#!/usr/bin/env node
// The commit of the bundles cd.bundles.yml built. Its job build runs Hugs
// (`command: bundle`) with a read-only token and leaves the plan of a commit:
// { base, builder, bundles, additions: [{ path, contents }], deletions: [{ path }] },
// the contents in base64. This script, in the job commit, is the only code of
// the repository that runs with the right to write: it reads the plan as
// data, holds its paths to what the bundles may touch at the commit the plan
// was built on, and commits it with createCommitOnBranch (a commit GitHub
// signs) only while main is still that commit. Zero dependencies: Node and git.
//
//   commit.mjs <plan.json>
//
// The checkout is the base commit of the plan. Environment: GITHUB_TOKEN,
// GITHUB_REPOSITORY, ATTEMPT (the input attempt of cd.bundles.yml, 1 by
// default); GITHUB_API_URL, GITHUB_GRAPHQL_URL and GITHUB_OUTPUT as Actions
// sets them.
//
// What the plan may touch: plugins/<bundle>/ of a bundle that hugs.json of
// the base declares, unless the base holds something else there (a tool, its
// provenance.json, or a folder without bundle.json); deletions also in a
// folder the base holds as a bundle (bundle.json and no provenance.json),
// one hugs.json no longer declares; and .claude-plugin/marketplace.json,
// which is never deleted and must be the one of the base with the entries of
// the bundles alone changed, as Hugs writes them: every other entry and the
// header as they were, the entries of the declared bundles after them, those
// of the removed bundles gone. When main has moved on, the run dispatches
// cd.bundles.yml again with the next attempt, which builds on the new head;
// after ATTEMPTS it refuses. A commit dispatches ci.yml and ci.install.yml
// with it: a commit of the token of the workflow starts no push workflow.

import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

export const MARKETPLACE = '.claude-plugin/marketplace.json'
export const ATTEMPTS = 5
export const BRANCH = 'main'
export const WORKFLOW = 'cd.bundles.yml'

// a bundle is named as a skill: a-z0-9 and single hyphens, not digits alone
const NAME = /^(?=[a-z0-9-]*[a-z])[a-z0-9]+(?:-[a-z0-9]+)*$/
export const isName = (name) => typeof name === 'string' && name.length <= 64 && NAME.test(name)
const BUILDER = /^octolab\/hugs@v\d+\.\d+\.\d+$/
const OID = /^[0-9a-f]{40}$/

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 30 })

// The base commit as the whitelist reads it: its oid, the bundles its
// hugs.json declares (in its order) with their descriptions, the paths of its
// files under plugins/ and its marketplace.json.
export function baseOf(cwd = '.') {
  const head = git(cwd, ['rev-parse', 'HEAD']).trim()
  const hugs = JSON.parse(git(cwd, ['cat-file', 'blob', 'HEAD:hugs.json']))
  const bundles = hugs?.bundles && typeof hugs.bundles === 'object' && !Array.isArray(hugs.bundles) ? hugs.bundles : {}
  const declared = Object.keys(bundles)
  const descriptions = Object.fromEntries(declared.map((name) => [name, bundles[name]?.description]))
  const files = git(cwd, ['ls-tree', '-r', '-z', '--name-only', '--full-tree', 'HEAD', '--', 'plugins/']).split('\0').filter(Boolean)
  const marketplace = JSON.parse(git(cwd, ['cat-file', 'blob', `HEAD:${MARKETPLACE}`]))
  return { head, declared, descriptions, files, marketplace }
}

// The folders of the base a plan may write into (write) and delete from (remove).
export function scopeOf({ declared, files }) {
  const has = new Set(files)
  const folders = new Set(files.map((path) => path.split('/')[1]).filter(Boolean))
  const tool = (name) => has.has(`plugins/${name}/provenance.json`)
  const bundle = (name) => has.has(`plugins/${name}/bundle.json`) && !tool(name)
  const write = new Set(declared.filter((name) => isName(name) && (!folders.has(name) || bundle(name))))
  const remove = new Set([...write, ...[...folders].filter((name) => isName(name) && bundle(name))])
  return { write, remove, files: has }
}

// The marketplace the plan must commit: the one of the base without the
// entries of its bundles, declared or removed, then an entry per declared
// bundle in the order of hugs.json, as Hugs writes it.
export function marketplaceOf(base, scope = scopeOf(base)) {
  const market = base.marketplace
  if (!market || typeof market !== 'object' || Array.isArray(market) || !Array.isArray(market.plugins)) return null
  const built = base.declared.filter((name) => scope.write.has(name))
  const ours = new Set([...base.declared, ...scope.remove])
  const plugins = [
    ...market.plugins.filter((entry) => !(ours.has(entry?.name) && entry?.source === `./plugins/${entry.name}`)),
    ...built.map((name) => ({ name, description: base.descriptions?.[name], source: `./plugins/${name}` })),
  ]
  return { ...market, plugins }
}

// plugins/<name>/<rest> of plain segments, or null
export function bundleOf(path) {
  if (typeof path !== 'string' || /[\0\\]/.test(path)) return null
  const parts = path.split('/')
  if (parts.length < 3 || parts[0] !== 'plugins') return null
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return null
  return parts[1]
}

const base64 = (text) => typeof text === 'string' && Buffer.from(text, 'base64').toString('base64') === text

// Every reason to refuse the plan, empty when it may be committed.
export function check(plan, base, scope = scopeOf(base)) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return ['the plan is not a JSON object']
  const errors = []
  const keys = Object.keys(plan).sort().join(' ')
  if (keys !== 'additions base builder bundles deletions') errors.push(`the plan has the keys ${keys}, not additions, base, builder, bundles and deletions`)
  if (!OID.test(plan.base ?? '')) errors.push(`base ${JSON.stringify(plan.base)} is not a commit`)
  else if (plan.base !== base.head) errors.push(`the plan is built on ${plan.base}, the checkout is ${base.head}`)
  if (!BUILDER.test(plan.builder ?? '')) errors.push(`builder ${JSON.stringify(plan.builder)} is not octolab/hugs@vX.Y.Z`)
  if (!Array.isArray(plan.bundles) || !plan.bundles.every(isName)) errors.push('bundles is not a list of bundle names')
  if (!Array.isArray(plan.additions) || !Array.isArray(plan.deletions)) return [...errors, 'additions and deletions are not lists']
  const seen = new Set()
  const touched = new Set()
  const market = marketplaceOf(base, scope)
  if (!market) errors.push(`${MARKETPLACE}: has no list plugins at ${base.head.slice(0, 12)}`)
  let marketAdded = false
  const once = (path) => {
    if (seen.has(path)) errors.push(`${path}: twice in the plan`)
    seen.add(path)
  }
  for (const entry of plan.additions) {
    const path = entry?.path
    if (!entry || typeof entry !== 'object' || Object.keys(entry).sort().join(' ') !== 'contents path') { errors.push(`an addition ${JSON.stringify(path ?? null)} is not { path, contents }`); continue }
    once(path)
    if (!base64(entry.contents)) errors.push(`${path}: the contents are not base64`)
    if (path === MARKETPLACE) {
      marketAdded = true
      let got
      try { got = JSON.parse(Buffer.from(entry.contents, 'base64').toString('utf8')) } catch { errors.push(`${path}: not JSON`); continue }
      if (market && !isDeepStrictEqual(got, market)) errors.push(`${path}: not the marketplace of ${base.head.slice(0, 12)} with the entries of the bundles of its hugs.json`)
      continue
    }
    const name = bundleOf(path)
    if (name === null) errors.push(`${path}: not a path of a bundle or the marketplace`)
    else if (!scope.write.has(name)) errors.push(`${path}: plugins/${name}/ is not a bundle hugs.json declares at ${base.head.slice(0, 12)}`)
    else touched.add(name)
  }
  for (const entry of plan.deletions) {
    const path = entry?.path
    if (!entry || typeof entry !== 'object' || Object.keys(entry).join(' ') !== 'path') { errors.push(`a deletion ${JSON.stringify(path ?? null)} is not { path }`); continue }
    once(path)
    const name = bundleOf(path)
    if (name === null) errors.push(`${path}: a deletion outside the folder of a bundle`)
    else if (!scope.remove.has(name)) errors.push(`${path}: plugins/${name}/ is not a bundle at ${base.head.slice(0, 12)}`)
    else if (!scope.files.has(path)) errors.push(`${path}: not a file at ${base.head.slice(0, 12)}`)
    else touched.add(name)
  }
  if (market && !marketAdded && !isDeepStrictEqual(base.marketplace, market)) errors.push(`${MARKETPLACE}: the plan leaves it as it is, and the entries of the bundles of hugs.json at ${base.head.slice(0, 12)} differ`)
  if (Array.isArray(plan.bundles)) {
    const want = [...touched].sort().join(' ')
    if ([...plan.bundles].sort().join(' ') !== want) errors.push(`bundles names ${plan.bundles.join(' ') || 'none'}, the paths touch ${want || 'none'}`)
  }
  return errors
}

// chore(<bundles>): build with octolab/hugs@vX.Y.Z, or of its own words when
// the plan only removes bundles or orders the entries of the marketplace.
export function messageOf(plan, scope) {
  const built = plan.bundles.filter((name) => scope.write.has(name))
  const removed = plan.bundles.filter((name) => !scope.write.has(name))
  const gone = `${removed.join(', ')}, no longer declared in hugs.json`
  let headline
  const body = []
  if (built.length) {
    headline = `chore(${built.join(',')}): build with ${plan.builder}`
    if (removed.length) body.push(`Removes the bundles ${gone}.`, '')
  } else if (removed.length) headline = `chore(bundles): remove ${gone}`
  else headline = 'chore(bundles): put the entries of the bundles after those of the tools'
  body.push(`Built-by: ${plan.builder}`)
  return { headline, body: body.join('\n') }
}

export function isStale(err) {
  return (err?.graphql || []).some((e) => e?.type === 'STALE_DATA' || /expected branch to point/i.test(e?.message || ''))
}

export const CREATE_COMMIT = `
mutation ($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) {
    commit { oid url }
  }
}`

export function client({ token, api = 'https://api.github.com', graphql = `${api}/graphql`, fetch = globalThis.fetch }) {
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'octolab-skills-bundles',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  return {
    async graphql(query, variables) {
      const res = await fetch(graphql, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || json.errors) {
        const err = new Error(`graphql: ${res.status} ${JSON.stringify(json.errors || json)}`)
        err.graphql = json.errors || []
        throw err
      }
      return json.data
    },
    async dispatch(repository, workflow, ref, inputs) {
      const res = await fetch(`${api}/repos/${repository}/actions/workflows/${workflow}/dispatches`, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ ref, inputs }),
      })
      if (!res.ok) throw new Error(`dispatch ${workflow}: ${res.status} ${await res.text().catch(() => '')}`)
    },
  }
}

// Commits the checked plan: { status: 'committed', oid } | { status: 'stale', next } | { status: 'empty' }.
export async function run({ plan, scope, repository, attempt, gh, log = console.log }) {
  if (!plan.additions.length && !plan.deletions.length) {
    log('the plan changes nothing: nothing to commit')
    return { status: 'empty' }
  }
  const message = messageOf(plan, scope)
  let data
  try {
    data = await gh.graphql(CREATE_COMMIT, {
      input: {
        branch: { repositoryNameWithOwner: repository, branchName: BRANCH },
        expectedHeadOid: plan.base,
        message,
        fileChanges: { additions: plan.additions, deletions: plan.deletions },
      },
    })
  } catch (err) {
    if (!isStale(err)) throw err
    if (attempt >= ATTEMPTS) throw new Error(`${BRANCH} moved past the build ${attempt} times, the last time past ${plan.base}: run ${WORKFLOW} by hand once the pushes stop`)
    await gh.dispatch(repository, WORKFLOW, BRANCH, { attempt: String(attempt + 1) })
    log(`::notice::${BRANCH} moved past ${plan.base}: ${WORKFLOW} builds again, attempt ${attempt + 1} of ${ATTEMPTS}`)
    return { status: 'stale', next: attempt + 1 }
  }
  const { oid, url } = data.createCommitOnBranch.commit
  log(`committed ${message.headline}: ${url ?? oid}`)
  await gh.dispatch(repository, 'ci.yml', BRANCH, { reason: `the bundles of ${oid}`, ref: oid })
  await gh.dispatch(repository, 'ci.install.yml', BRANCH, { only: 'bundles', ref: oid })
  return { status: 'committed', oid }
}

export function attemptOf(value) {
  const text = String(value ?? '').trim() || '1'
  if (!/^[1-9]\d*$/.test(text)) throw new Error(`ATTEMPT ${JSON.stringify(value)} is not a positive whole number`)
  return Number(text)
}

async function main([file], env = process.env) {
  if (!file) throw new Error('usage: commit.mjs <plan.json>')
  for (const name of ['GITHUB_TOKEN', 'GITHUB_REPOSITORY']) if (!env[name]) throw new Error(`${name} is not set`)
  const attempt = attemptOf(env.ATTEMPT)
  const plan = JSON.parse(readFileSync(file, 'utf8'))
  const base = baseOf('.')
  const scope = scopeOf(base)
  const errors = check(plan, base, scope)
  if (errors.length) {
    for (const line of errors) console.error(`::error::${line}`)
    process.exit(1)
  }
  const gh = client({ token: env.GITHUB_TOKEN, api: env.GITHUB_API_URL || undefined, graphql: env.GITHUB_GRAPHQL_URL || undefined })
  const done = await run({ plan, scope, repository: env.GITHUB_REPOSITORY, attempt, gh })
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `status=${done.status}\noid=${done.oid ?? ''}\n`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`::error::${err.message}`)
    process.exit(1)
  })
}
