// node --test .github/scripts/provenance.test.mjs: the provenance of every
// published tool, on a small git repository made up for each rule.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { trailers } from './hub-kit.mjs'
import { blocked, judge, lastCommit, parseMaintainers, parseVars, report, unverified } from './provenance.mjs'

const BOT = 'octolab-releaser[bot]'
const VARS = { PUB_DEMO: 'demo=octolab/demo', HUB_PROVENANCE: 'on' }
const publication = (repository = 'octolab/demo', publisher = 'octomation/skills-action@v0.3.0') =>
  ['chore(demo): publish v0.1.0', '', ...trailers({ repository, sha: 'abcdef1', publisher })].join('\n')

function repo() {
  const root = mkdtempSync(join(tmpdir(), 'provenance-'))
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q')
  let n = 0
  // commit writes path/file (or the file it names) and commits it as author
  // with message.
  const commit = (path, author, message, { file = 'file', email = 'a@example.org' } = {}) => {
    mkdirSync(join(root, path), { recursive: true })
    writeFileSync(join(root, path, file), String(n++))
    git('add', '.')
    git('-c', `user.name=${author}`, '-c', `user.email=${email}`, 'commit', '-q', '--no-gpg-sign', '-m', message)
  }
  return { root, git, commit }
}

test('a person\'s commit is the maintainer\'s own; a publication with an admitted source is verified', () => {
  const { root, commit } = repo()
  commit('plugins/demo', BOT, publication())
  commit('catalog/demo', 'Kamil Samigullin', 'docs: describe demo')
  const verdicts = judge(root, VARS)
  assert.deepEqual(verdicts.map((v) => [v.path, v.verdict]), [['catalog/demo/file', 'maintainer'], ['plugins/demo/file', 'publication']])
  assert.equal(blocked(verdicts).size, 0)
  assert.match(report(verdicts).join('\n'), /ok {3}plugins\/demo\/file \w{7} publication: published by octomation\/skills-action@v0\.3\.0 from octolab\/demo/)
})

test('a bot commit without the Publisher trailer is a bypass, whoever commits after it elsewhere', () => {
  const { root, commit } = repo()
  commit('plugins/demo', BOT, 'chore(demo): publish v0.1.0\n\nSource: octolab/demo@abcdef1 (v0.1.0)')
  commit('catalog/demo', 'Kamil Samigullin', 'docs: describe demo')
  const hidden = blocked(judge(root, VARS))
  assert.deepEqual([...hidden.keys()], ['demo'])
  assert.match(hidden.get('demo')[0], /^plugins\/demo\/file@\w{7}: bypass: demo: written by octolab-releaser\[bot\] without a Publisher trailer/)
})

test('a publication from a repository the hub does not admit is refused; so is a bypass of the record', () => {
  const { root, commit } = repo()
  commit('plugins/demo', BOT, publication('someone/else'))
  commit('catalog/demo', 'github-actions[bot]', 'chore: describe demo')
  const verdicts = judge(root, VARS)
  assert.deepEqual(verdicts.map((v) => [v.path, v.verdict]), [['catalog/demo/file', 'bypass'], ['plugins/demo/file', 'refused']])
  assert.equal(blocked(verdicts).get('demo').length, 2)
  assert.equal(judge(root, { PUB_OTHER: 'demo=someone/else' }).find((v) => v.path === 'plugins/demo/file').verdict, 'publication', 'the value decides, not the name of the variable')
})

test('the last commit of each file decides', () => {
  const { root, commit } = repo()
  commit('plugins/demo', BOT, 'Brew formula update')
  commit('plugins/demo', BOT, publication())
  assert.equal(judge(root, VARS)[0].verdict, 'publication')
  assert.equal(lastCommit('plugins/missing', root), null)
})

test('a later commit to one file does not cover a bypass of another', () => {
  const { root, commit } = repo()
  commit('plugins/demo', BOT, 'chore: rewrite the skill', { file: 'SKILL.md' })
  commit('plugins/demo', 'Kamil Samigullin', 'chore: regenerate the plugin', { file: 'plugin.json' })
  const verdicts = judge(root, VARS)
  assert.deepEqual(verdicts.map((v) => [v.path, v.verdict]).sort(), [['plugins/demo/SKILL.md', 'bypass'], ['plugins/demo/plugin.json', 'maintainer']])
  assert.match(blocked(verdicts).get('demo')[0], /^plugins\/demo\/SKILL\.md@/)
})

test('HUB_MAINTAINERS: only the listed emails are the maintainer\'s own', () => {
  const { root, commit } = repo()
  commit('plugins/demo', 'Kamil Samigullin', 'docs: by hand', { email: 'owner@example.org' })
  commit('catalog/demo', 'Someone Else', 'docs: by hand too', { email: 'someone@example.org' })
  assert.deepEqual(judge(root, VARS).map((v) => v.verdict), ['maintainer', 'maintainer'], 'unset: any person')
  const listed = judge(root, VARS, parseMaintainers(' Owner@example.org , '))
  assert.deepEqual(listed.map((v) => [v.path, v.verdict]).sort(), [['catalog/demo/file', 'bypass'], ['plugins/demo/file', 'maintainer']])
  assert.equal(parseMaintainers(''), undefined)
  assert.equal(parseMaintainers(undefined), undefined)
  assert.deepEqual([...unverified(root, { HUB_PROVENANCE: 'on', HUB_VARS: JSON.stringify(VARS), HUB_MAINTAINERS: 'owner@example.org' }).keys()], ['demo'])
})

test('a shallow clone gives no verdict', () => {
  const { root, commit } = repo()
  commit('plugins/demo', 'Kamil Samigullin', 'one')
  commit('plugins/demo', 'Kamil Samigullin', 'two')
  const clone = mkdtempSync(join(tmpdir(), 'provenance-shallow-'))
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${root}`, clone], { stdio: 'ignore' })
  assert.throws(() => judge(clone, VARS), /shallow: provenance needs the full history/)
})

test('unverified: nothing while HUB_PROVENANCE is not on; the blocked tools when it is', () => {
  const { root, commit } = repo()
  commit('plugins/demo', BOT, 'chore(demo): publish v0.1.0')
  assert.equal(unverified(root, {}).size, 0)
  assert.equal(unverified(root, { HUB_PROVENANCE: 'off', HUB_VARS: '{' }).size, 0, 'off reads nothing')
  assert.deepEqual([...unverified(root, { HUB_PROVENANCE: 'on', HUB_VARS: JSON.stringify(VARS) }).keys()], ['demo'])
  assert.throws(() => unverified(root, { HUB_PROVENANCE: 'on' }), /HUB_VARS is empty/)
})

test('parseVars: the vars context or the REST list; anything else is refused', () => {
  assert.deepEqual(parseVars('{"PUB_DEMO":"demo=octolab/demo"}'), { PUB_DEMO: 'demo=octolab/demo' })
  assert.deepEqual(parseVars('[{"name":"PUB_DEMO","value":"demo=octolab/demo"}]'), [{ name: 'PUB_DEMO', value: 'demo=octolab/demo' }])
  assert.throws(() => parseVars(''), /HUB_VARS is empty/)
  assert.throws(() => parseVars('{'), /HUB_VARS is not JSON/)
  assert.throws(() => parseVars('"x"'), /must be the vars context/)
})

test('HUB_PROVENANCE_SINCE: the baseline and its ancestors are accepted history, later commits are judged', () => {
  const { root, git, commit } = repo()
  commit('plugins/demo', BOT, 'chore(demo): publish v0.1.0\n\nSource: octolab/demo@abcdef1 (v0.1.0)', { file: 'LICENSE' })
  commit('plugins/demo', BOT, 'chore(demo): publish v0.1.0', { file: 'SKILL.md' })
  const since = git('rev-parse', 'HEAD').trim()
  commit('plugins/demo', BOT, publication(), { file: 'SKILL.md' })
  commit('catalog/demo', BOT, 'chore: describe demo')
  const unset = judge(root, VARS)
  assert.deepEqual(unset.map((v) => [v.path, v.verdict]), [['catalog/demo/file', 'bypass'], ['plugins/demo/LICENSE', 'bypass'], ['plugins/demo/SKILL.md', 'publication']], 'unset: every commit is judged')
  const based = judge(root, VARS, undefined, since)
  assert.deepEqual(based.map((v) => [v.path, v.verdict]), [['catalog/demo/file', 'bypass'], ['plugins/demo/LICENSE', 'maintainer'], ['plugins/demo/SKILL.md', 'publication']])
  assert.match(report(based).join('\n'), /plugins\/demo\/LICENSE \w{7} maintainer: accepted history/)
  assert.deepEqual(judge(root, VARS, undefined, since.slice(0, 10)).map((v) => v.verdict), based.map((v) => v.verdict), 'a short sha will do')
  assert.throws(() => judge(root, VARS, undefined, 'f'.repeat(40)), /HUB_PROVENANCE_SINCE f+: not a commit of this repository/)
  const env = { HUB_PROVENANCE: 'on', HUB_VARS: JSON.stringify(VARS) }
  assert.equal(unverified(root, { ...env, HUB_PROVENANCE_SINCE: git('rev-parse', 'HEAD').trim() }).size, 0, 'the head as baseline accepts everything up to now')
  assert.equal(unverified(root, { ...env, HUB_PROVENANCE_SINCE: ` ${since} ` }).get('demo').length, 1, 'only the later bypass of the record')
  assert.equal(unverified(root, { ...env, HUB_PROVENANCE_SINCE: '' }).get('demo').length, 2, 'empty: unset')
})
