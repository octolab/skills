#!/usr/bin/env node
// The provenance of the catalog (hub contract §5.3): for every file of each
// published tool, in its plugin plugins/<tool>/ and its record
// catalog/<tool>/, the last commit that changed it goes through provenance()
// of hub-kit with the organization variables this repository sees. File by
// file, so a later commit to one file does not cover an earlier one to
// another. A commit without the Publisher trailer of an octomation action
// went around the action: a bypass. A publication from a repository the
// catalog does not admit is refused. A maintainer's commit passes: by
// default any author that is not a bot; with HUB_MAINTAINERS, a
// comma-separated list of commit emails, only those. With
// HUB_PROVENANCE_SINCE, the sha of main when the check was switched on, that
// commit and its ancestors are accepted history: a file a publication has
// not changed since keeps its old commit, which carries no trailer.
//
// cd.docs.yml runs it as the job "Check provenance" and doctor.yml as a step,
// both only while the repository variable HUB_PROVENANCE is 'on'; then the
// build of the site (docs/catalog.mjs) and its smoke test (pages.mjs) leave
// out every tool it does not verify. Zero dependencies: Node and git with the
// full history.
//
//   HUB_VARS='{"PUB_REMINDERS":"reminders=tact-app/reminders"}' HUB_MAINTAINERS=you@example.org \
//   HUB_PROVENANCE_SINCE=<sha> node .github/scripts/provenance.mjs
//
// HUB_VARS is toJSON(vars) of a workflow, which holds only the variables
// shared with this repository, or the list of
// gh api repos/octolab/skills/actions/organization-variables -q .variables

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { RECORD_DIR, provenance } from './hub-kit.mjs'

export const PLUGINS = 'plugins'
const VERIFIED = ['maintainer', 'publication']

function git(args, root) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

// The author, the email and the message of the last commit that changed a
// path, or null when no commit did (a file that is not committed yet).
export function lastCommit(path, root) {
  const out = git(['log', '-1', '--format=%H%x00%an%x00%ae%x00%B', '--', path], root)
  if (!out.trim()) return null
  const [sha, author, email, message] = out.split('\0')
  return { sha, author, email, message }
}

// The last commits of every tracked file under the paths, each with the files
// it was the last to change.
export function lastCommits(paths, root) {
  const files = git(['ls-files', '-z', '--', ...paths], root).split('\0').filter(Boolean)
  const commits = new Map()
  for (const file of files) {
    const commit = lastCommit(file, root)
    if (!commit) continue
    if (!commits.has(commit.sha)) commits.set(commit.sha, { ...commit, files: [] })
    commits.get(commit.sha).files.push(file)
  }
  return [...commits.values()]
}

// Every published tool: a folder of plugins/.
export function tools(root) {
  const dir = join(root, PLUGINS)
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()
}

// Whether a commit is the baseline or one of its ancestors.
function accepted(sha, since, root) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', sha, since], { cwd: root, stdio: 'ignore' })
    return true
  } catch (err) {
    if (err.status === 1) return false
    throw new Error(`HUB_PROVENANCE_SINCE ${since}: not a commit of this repository`)
  }
}

// One verdict per tool and commit that was the last to change some of its
// files. A commit the baseline since accepts is the maintainer's history;
// the others go through provenance(). A shallow clone would date every file
// to its boundary commit, so it gives no verdict at all.
export function judge(root, variables, maintainers, since) {
  if (git(['rev-parse', '--is-shallow-repository'], root).trim() !== 'false') {
    throw new Error('the checkout is shallow: provenance needs the full history (actions/checkout with fetch-depth: 0)')
  }
  if (since) {
    try {
      since = git(['rev-parse', '--verify', '--quiet', `${since}^{commit}`], root).trim()
    } catch {
      throw new Error(`HUB_PROVENANCE_SINCE ${since}: not a commit of this repository`)
    }
  }
  const verdicts = []
  for (const tool of tools(root)) {
    for (const c of lastCommits([`${PLUGINS}/${tool}`, `${RECORD_DIR}/${tool}`], root)) {
      const v = since && accepted(c.sha, since, root)
        ? { verdict: 'maintainer', accepted: true }
        : provenance({ author: c.author, email: c.email, message: c.message, name: tool, variables, maintainers })
      const path = c.files.length === 1 ? c.files[0] : `${c.files[0]} and ${c.files.length - 1} more`
      verdicts.push({ tool, path, files: c.files, sha: c.sha, author: c.author, email: c.email, ...v })
    }
  }
  return verdicts
}

export const verified = (v) => VERIFIED.includes(v.verdict)

// The tools the site must not show, with the reasons: each has a bypass or a
// refusal in its plugin or its record.
export function blocked(verdicts) {
  const out = new Map()
  for (const v of verdicts.filter((x) => !verified(x))) out.set(v.tool, [...(out.get(v.tool) ?? []), `${v.path}@${v.sha.slice(0, 7)}: ${v.verdict}: ${v.reason}`])
  return out
}

// The vars context of a workflow ({NAME: value}) or the REST list of
// variables ([{name, value}]), as admittedIn of hub-kit reads both.
export function parseVars(text) {
  if (!text || !text.trim()) throw new Error('HUB_VARS is empty: pass the vars context, HUB_VARS: ${{ toJSON(vars) }}')
  let vars
  try {
    vars = JSON.parse(text)
  } catch (err) {
    throw new Error(`HUB_VARS is not JSON: ${err.message}`)
  }
  if (!vars || typeof vars !== 'object') throw new Error('HUB_VARS must be the vars context or a list of variables')
  return vars
}

// HUB_MAINTAINERS, the repository variable: the commit emails of the
// maintainers, comma-separated; unset, any author that is not a bot.
export const parseMaintainers = (text) => {
  const list = (text ?? '').split(',').map((e) => e.trim()).filter(Boolean)
  return list.length ? list : undefined
}

// What the site leaves out: nothing while HUB_PROVENANCE is not 'on'.
export function unverified(root, env = process.env) {
  if (env.HUB_PROVENANCE !== 'on') return new Map()
  return blocked(judge(root, parseVars(env.HUB_VARS), parseMaintainers(env.HUB_MAINTAINERS), env.HUB_PROVENANCE_SINCE?.trim() || undefined))
}

export function report(verdicts) {
  const lines = verdicts.map((v) => {
    const what = v.verdict === 'publication' ? `published by ${v.publisher} from ${v.repository ?? 'an unnamed source'}`
      : v.verdict === 'maintainer' ? `${v.accepted ? 'accepted history, ' : ''}committed by ${v.author} <${v.email}>` : v.reason
    return `${verified(v) ? 'ok  ' : 'FAIL'} ${v.path} ${v.sha.slice(0, 7)} ${v.verdict}: ${what}`
  })
  return lines
}

function main() {
  const root = process.cwd()
  const verdicts = judge(root, parseVars(process.env.HUB_VARS), parseMaintainers(process.env.HUB_MAINTAINERS), process.env.HUB_PROVENANCE_SINCE?.trim() || undefined)
  for (const line of report(verdicts)) console.log(line)
  const bad = verdicts.filter((v) => !verified(v))
  if (!bad.length) {
    console.log(`provenance: ${tools(root).length} tool(s) verified`)
    return 0
  }
  for (const v of bad) {
    const text = `${v.path}: ${v.verdict}: ${v.reason}. The site leaves ${v.tool} out; see AGENTS.md, "A red provenance check".`
    console.error(process.env.GITHUB_ACTIONS ? `::error title=Check provenance::${text}` : `provenance: ${text}`)
  }
  return 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = main()
  } catch (err) {
    console.error(`provenance: ${err.message}`)
    process.exitCode = 1
  }
}
