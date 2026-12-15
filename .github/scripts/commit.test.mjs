import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { ATTEMPTS, CREATE_COMMIT, MARKETPLACE, attemptOf, baseOf, bundleOf, check, client, isStale, marketplaceOf, messageOf, run, scopeOf } from './commit.mjs'

const HEAD = 'a'.repeat(40)
const NEW = 'b'.repeat(40)
const b64 = (text) => Buffer.from(text).toString('base64')

// the base: a tool maintainer, the bundle hugs declared and built, the bundle
// old built and no longer declared, a folder odd that is neither
const TOOLS = [
  { name: 'maintainer', description: 'Keep checkouts', source: './plugins/maintainer' },
  { name: 'indexit', description: 'Export Telegram', source: './plugins/indexit', version: '0.4.2' },
]
const HEADER = { name: 'octolab', description: 'Skills to use OctoLab products', owner: { name: 'OctoLab', url: 'https://www.octolab.org/' } }
const BASE = {
  head: HEAD,
  declared: ['hugs', 'crew'],
  descriptions: { hugs: 'The family in one plugin', crew: 'The crew' },
  marketplace: { ...HEADER, plugins: [TOOLS[0], { name: 'hugs', description: 'an older text', source: './plugins/hugs' }, TOOLS[1], { name: 'old', description: 'Old', source: './plugins/old' }] },
  files: [
    'plugins/maintainer/provenance.json',
    'plugins/maintainer/skills/maintainer/SKILL.md',
    'plugins/hugs/bundle.json',
    'plugins/hugs/skills/it/SKILL.md',
    'plugins/hugs/skills/gone/SKILL.md',
    'plugins/old/bundle.json',
    'plugins/old/skills/x/SKILL.md',
    'plugins/odd/README.md',
  ],
}

// what the plan must commit: the tools as they were, then hugs and crew
const EXPECTED = {
  ...HEADER,
  plugins: [...TOOLS, { name: 'hugs', description: 'The family in one plugin', source: './plugins/hugs' }, { name: 'crew', description: 'The crew', source: './plugins/crew' }],
}
const json = (value) => b64(`${JSON.stringify(value, null, 2)}\n`)
const MARKET = { path: MARKETPLACE, contents: json(EXPECTED) }

const plan = (over = {}) => ({
  base: HEAD,
  builder: 'octolab/hugs@v0.2.2',
  bundles: ['hugs'],
  additions: [
    MARKET,
    { path: 'plugins/hugs/skills/it/SKILL.md', contents: b64('---\nname: "it"\n---\n') },
  ],
  deletions: [{ path: 'plugins/hugs/skills/gone/SKILL.md' }],
  ...over,
})

test('bundleOf: plugins/<name>/<rest> of plain segments only', () => {
  assert.equal(bundleOf('plugins/hugs/bundle.json'), 'hugs')
  assert.equal(bundleOf('plugins/hugs/skills/it/SKILL.md'), 'hugs')
  for (const path of ['plugins/hugs', 'plugins//x', 'plugins/../x/y', 'plugins/hugs/../maintainer/x', 'plugins/hugs/./x', '/plugins/hugs/x', 'plugins\\hugs\\x', 'catalog/hugs/index.json', 'plugins/hugs/x\0', null, 1]) {
    assert.equal(bundleOf(path), null, String(path))
  }
})

test('scopeOf: writes into declared bundles, removes bundles of the base', () => {
  const scope = scopeOf(BASE)
  assert.deepEqual([...scope.write].sort(), ['crew', 'hugs'])
  assert.deepEqual([...scope.remove].sort(), ['crew', 'hugs', 'old'])
  // a declared name the base holds as a tool or as some other folder is not written
  const taken = scopeOf({ ...BASE, declared: ['maintainer', 'odd', 'Bad', '123'] })
  assert.deepEqual([...taken.write], [])
  assert.deepEqual([...taken.remove].sort(), ['hugs', 'old'])
})

test('check: the plan of a declared bundle passes', () => {
  assert.deepEqual(check(plan(), BASE), [])
  // a new bundle, its folder free at the base
  assert.deepEqual(check(plan({ bundles: ['crew'], additions: [MARKET, { path: 'plugins/crew/bundle.json', contents: b64('{}') }], deletions: [] }), BASE), [])
  // the removal of a bundle no longer declared
  assert.deepEqual(check(plan({ bundles: ['old'], additions: [MARKET], deletions: [{ path: 'plugins/old/bundle.json' }, { path: 'plugins/old/skills/x/SKILL.md' }] }), BASE), [])
  // only the marketplace, its keys in another order
  const shuffled = { plugins: EXPECTED.plugins.map(({ source, ...rest }) => ({ source, ...rest })), owner: HEADER.owner, description: HEADER.description, name: HEADER.name }
  assert.deepEqual(check(plan({ bundles: [], additions: [{ path: MARKETPLACE, contents: json(shuffled) }], deletions: [] }), BASE), [])
  // a base whose marketplace is right already needs none
  const right = { ...BASE, marketplace: EXPECTED }
  assert.deepEqual(check(plan({ additions: plan().additions.slice(1) }), right), [])
})

test('marketplaceOf: the base with the entries of its bundles as Hugs writes them', () => {
  assert.deepEqual(marketplaceOf(BASE), EXPECTED)
  assert.equal(marketplaceOf({ ...BASE, marketplace: { name: 'octolab' } }), null)
  // an entry named as a bundle but of another source is not the bundle's
  const foreign = { name: 'old', description: 'x', source: 'https://example.com/old.git' }
  assert.deepEqual(marketplaceOf({ ...BASE, marketplace: { ...HEADER, plugins: [...TOOLS, foreign] } }).plugins.map((e) => e.name), ['maintainer', 'indexit', 'old', 'hugs', 'crew'])
})

test('check: refuses any marketplace but the expected one', () => {
  const refused = (value, why) => {
    const errors = check(plan({ additions: [{ path: MARKETPLACE, contents: json(value) }, ...plan().additions.slice(1)] }), BASE)
    assert.match(errors.join('\n'), /not the marketplace of a{12} with the entries of the bundles/, why)
  }
  refused({}, 'empty')
  refused({ ...EXPECTED, name: 'other' }, 'a changed header')
  refused({ ...EXPECTED, owner: { name: 'Someone' } }, 'a changed owner')
  refused({ ...EXPECTED, plugins: [{ ...TOOLS[0], description: 'changed' }, ...EXPECTED.plugins.slice(1)] }, 'a changed tool entry')
  refused({ ...EXPECTED, plugins: EXPECTED.plugins.slice(1) }, 'a removed tool entry')
  refused({ ...EXPECTED, plugins: [TOOLS[1], TOOLS[0], ...EXPECTED.plugins.slice(2)] }, 'reordered tools')
  refused({ ...EXPECTED, plugins: [...TOOLS, EXPECTED.plugins[3], EXPECTED.plugins[2]] }, 'reordered bundles')
  refused({ ...EXPECTED, plugins: [...EXPECTED.plugins, { name: 'old', description: 'Old', source: './plugins/old' }] }, 'a removed bundle kept')
  refused({ ...EXPECTED, plugins: [...EXPECTED.plugins.slice(0, 2), { ...EXPECTED.plugins[2], version: '1' }, EXPECTED.plugins[3]] }, 'a bundle with a version')
  assert.match(check(plan({ additions: [{ path: MARKETPLACE, contents: b64('not json') }, ...plan().additions.slice(1)] }), BASE).join('\n'), /not JSON/)
  // leaving it as the base has it, when the entries of the bundles differ
  assert.match(check(plan({ additions: plan().additions.slice(1) }), BASE).join('\n'), /the plan leaves it as it is/)
})

test('check: refuses paths outside the bundles and the marketplace', () => {
  const add = (path) => check(plan({ additions: [{ path, contents: b64('x') }], deletions: [], bundles: [bundleOf(path)].filter(Boolean) }), BASE)
  assert.match(add('plugins/maintainer/skills/maintainer/SKILL.md').join('\n'), /not a bundle hugs\.json declares/)
  assert.match(add('plugins/odd/README.md').join('\n'), /not a bundle hugs\.json declares/)
  assert.match(add('plugins/old/bundle.json').join('\n'), /not a bundle hugs\.json declares/)
  assert.match(add('hugs.json').join('\n'), /not a path of a bundle or the marketplace/)
  assert.match(add('.github/workflows/ci.yml').join('\n'), /not a path of a bundle or the marketplace/)
  assert.match(add('plugins/hugs/../maintainer/x').join('\n'), /not a path of a bundle/)
  const del = (path) => check(plan({ additions: [], deletions: [{ path }], bundles: [bundleOf(path)].filter(Boolean) }), BASE)
  assert.match(del(MARKETPLACE).join('\n'), /a deletion outside the folder of a bundle/)
  assert.match(del('plugins/maintainer/provenance.json').join('\n'), /not a bundle at/)
  assert.match(del('plugins/odd/README.md').join('\n'), /not a bundle at/)
  assert.match(del('plugins/hugs/skills/never/SKILL.md').join('\n'), /not a file at/)
})

test('check: refuses a plan of another commit, of another form or that misnames its bundles', () => {
  assert.match(check(plan({ base: NEW }), BASE).join('\n'), /built on b+, the checkout is a+/)
  assert.match(check(plan({ base: 'main' }), BASE).join('\n'), /is not a commit/)
  assert.match(check(plan({ builder: 'someone/else@v1.0.0' }), BASE).join('\n'), /builder/)
  assert.match(check(plan({ bundles: ['hugs', 'old'] }), BASE).join('\n'), /bundles names hugs old, the paths touch hugs/)
  assert.match(check(plan({ bundles: [] }), BASE).join('\n'), /the paths touch hugs/)
  assert.match(check(plan({ extra: 1 }), BASE).join('\n'), /the plan has the keys/)
  assert.match(check(plan({ additions: [{ path: MARKETPLACE, contents: 'not base64!' }], deletions: [], bundles: [] }), BASE).join('\n'), /not base64/)
  assert.match(check(plan({ additions: [{ ...MARKET, mode: '100755' }], deletions: [], bundles: [] }), BASE).join('\n'), /is not \{ path, contents \}/)
  assert.match(check(plan({ deletions: [{ path: 'plugins/hugs/skills/it/SKILL.md' }] }), BASE).join('\n'), /twice in the plan/)
  assert.deepEqual(check(null, BASE), ['the plan is not a JSON object'])
  assert.match(check(plan({ additions: 'x' }), BASE).join('\n'), /not lists/)
})

test('messageOf: the bundles and the builder of the plan', () => {
  const scope = scopeOf(BASE)
  assert.deepEqual(messageOf(plan(), scope), { headline: 'chore(hugs): build with octolab/hugs@v0.2.2', body: 'Built-by: octolab/hugs@v0.2.2' })
  assert.equal(messageOf(plan({ bundles: ['crew', 'hugs'] }), scope).headline, 'chore(crew,hugs): build with octolab/hugs@v0.2.2')
  assert.deepEqual(messageOf(plan({ bundles: ['hugs', 'old'] }), scope), {
    headline: 'chore(hugs): build with octolab/hugs@v0.2.2',
    body: 'Removes the bundles old, no longer declared in hugs.json.\n\nBuilt-by: octolab/hugs@v0.2.2',
  })
  assert.equal(messageOf(plan({ bundles: ['old'] }), scope).headline, 'chore(bundles): remove old, no longer declared in hugs.json')
  assert.equal(messageOf(plan({ bundles: [] }), scope).headline, 'chore(bundles): put the entries of the bundles after those of the tools')
})

test('isStale: the refusals of a head that moved', () => {
  assert.equal(isStale({ graphql: [{ type: 'STALE_DATA', message: 'x' }] }), true)
  assert.equal(isStale({ graphql: [{ message: 'Expected branch to point to "aaa" but it did not' }] }), true)
  assert.equal(isStale({ graphql: [{ type: 'FORBIDDEN', message: 'no' }] }), false)
  assert.equal(isStale(new Error('network')), false)
})

test('attemptOf: 1 by default, a positive whole number else', () => {
  assert.equal(attemptOf(undefined), 1)
  assert.equal(attemptOf(''), 1)
  assert.equal(attemptOf('3'), 3)
  assert.throws(() => attemptOf('0'), /positive whole number/)
  assert.throws(() => attemptOf('1; rm'), /positive whole number/)
})

// a fetch that answers by the URL and records every call
function mock(answer) {
  const calls = []
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ url, body, headers: init.headers })
    const [status, json] = answer(url, body)
    return { ok: status >= 200 && status < 300, status, json: async () => json, text: async () => JSON.stringify(json) }
  }
  return { calls, gh: client({ token: 't0k', api: 'https://api.example', fetch }) }
}
const quiet = () => {}

test('run: commits on the base and dispatches ci.yml and ci.install.yml with the commit', async () => {
  const { calls, gh } = mock((url) => url.endsWith('/graphql')
    ? [200, { data: { createCommitOnBranch: { commit: { oid: NEW, url: `https://github.com/o/r/commit/${NEW}` } } } }]
    : [204, {}])
  const done = await run({ plan: plan(), scope: scopeOf(BASE), repository: 'octolab/skills', attempt: 1, gh, log: quiet })
  assert.deepEqual(done, { status: 'committed', oid: NEW })
  assert.equal(calls.length, 3)
  const [commit, ci, install] = calls
  assert.equal(commit.url, 'https://api.example/graphql')
  assert.equal(commit.headers.Authorization, 'Bearer t0k')
  assert.equal(commit.body.query, CREATE_COMMIT)
  assert.deepEqual(commit.body.variables.input, {
    branch: { repositoryNameWithOwner: 'octolab/skills', branchName: 'main' },
    expectedHeadOid: HEAD,
    message: { headline: 'chore(hugs): build with octolab/hugs@v0.2.2', body: 'Built-by: octolab/hugs@v0.2.2' },
    fileChanges: { additions: plan().additions, deletions: plan().deletions },
  })
  assert.equal(ci.url, 'https://api.example/repos/octolab/skills/actions/workflows/ci.yml/dispatches')
  assert.deepEqual(ci.body, { ref: 'main', inputs: { reason: `the bundles of ${NEW}`, ref: NEW } })
  assert.equal(install.url, 'https://api.example/repos/octolab/skills/actions/workflows/ci.install.yml/dispatches')
  assert.deepEqual(install.body, { ref: 'main', inputs: { only: 'bundles', ref: NEW } })
})

test('run: a head that moved dispatches cd.bundles.yml with the next attempt', async () => {
  for (const error of [{ type: 'STALE_DATA', message: 'stale' }, { message: 'Expected branch to point to "aaaa" but it did not. Pull and try again.' }]) {
    const { calls, gh } = mock((url) => url.endsWith('/graphql') ? [200, { errors: [error] }] : [204, {}])
    const done = await run({ plan: plan(), scope: scopeOf(BASE), repository: 'octolab/skills', attempt: 2, gh, log: quiet })
    assert.deepEqual(done, { status: 'stale', next: 3 })
    assert.equal(calls.length, 2)
    assert.equal(calls[1].url, 'https://api.example/repos/octolab/skills/actions/workflows/cd.bundles.yml/dispatches')
    assert.deepEqual(calls[1].body, { ref: 'main', inputs: { attempt: '3' } })
  }
})

test('run: refuses after the last attempt, and on any other error, without a dispatch', async () => {
  const stale = mock((url) => url.endsWith('/graphql') ? [200, { errors: [{ type: 'STALE_DATA' }] }] : [204, {}])
  await assert.rejects(run({ plan: plan(), scope: scopeOf(BASE), repository: 'octolab/skills', attempt: ATTEMPTS, gh: stale.gh, log: quiet }), /moved past the build 5 times/)
  assert.equal(stale.calls.length, 1)
  const forbidden = mock(() => [403, { message: 'Resource not accessible by integration' }])
  await assert.rejects(run({ plan: plan(), scope: scopeOf(BASE), repository: 'octolab/skills', attempt: 1, gh: forbidden.gh, log: quiet }), /graphql: 403/)
  assert.equal(forbidden.calls.length, 1)
  const dispatch = mock((url) => url.endsWith('/graphql') ? [200, { data: { createCommitOnBranch: { commit: { oid: NEW } } } }] : [422, { message: 'no' }])
  await assert.rejects(run({ plan: plan(), scope: scopeOf(BASE), repository: 'octolab/skills', attempt: 1, gh: dispatch.gh, log: quiet }), /dispatch ci\.yml: 422/)
})

test('run: a plan without changes commits nothing', async () => {
  const { calls, gh } = mock(() => [500, {}])
  assert.deepEqual(await run({ plan: plan({ bundles: [], additions: [], deletions: [] }), scope: scopeOf(BASE), repository: 'o/r', attempt: 1, gh, log: quiet }), { status: 'empty' })
  assert.equal(calls.length, 0)
})

test('baseOf: reads the commit, not the working tree', () => {
  const dir = mkdtempSync(join(tmpdir(), 'commit-'))
  try {
    const sh = (...args) => {
      const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' })
      assert.equal(r.status, 0, r.stderr)
      return r.stdout.trim()
    }
    const put = (path, text) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), text)
    }
    sh('init', '-q', '-b', 'main')
    put('hugs.json', JSON.stringify({ schema: 1, type: 'skills', bundles: { hugs: { description: 'x', skills: {} } } }))
    put('plugins/hugs/bundle.json', '{}')
    put('plugins/maintainer/provenance.json', '{}')
    put('catalog/maintainer/index.json', '{}')
    put(MARKETPLACE, JSON.stringify({ name: 'octolab', plugins: [{ name: 'maintainer', source: './plugins/maintainer' }] }))
    sh('add', '.')
    sh('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'base')
    // the working tree says otherwise: baseOf does not listen
    put('hugs.json', JSON.stringify({ schema: 1, type: 'skills', bundles: { evil: { description: 'x', skills: {} } } }))
    put('plugins/evil/bundle.json', '{}')
    const base = baseOf(dir)
    assert.equal(base.head, sh('rev-parse', 'HEAD'))
    assert.deepEqual(base.declared, ['hugs'])
    assert.deepEqual(base.descriptions, { hugs: 'x' })
    assert.deepEqual(base.marketplace, { name: 'octolab', plugins: [{ name: 'maintainer', source: './plugins/maintainer' }] })
    assert.deepEqual(base.files, ['plugins/hugs/bundle.json', 'plugins/maintainer/provenance.json'])
    // without bundles
    put('hugs.json', JSON.stringify({ schema: 1, type: 'skills' }))
    sh('add', 'hugs.json')
    sh('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'none')
    assert.deepEqual(baseOf(dir).declared, [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
