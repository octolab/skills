// Run from the catalog root. The workflow supplies the CLI and, for older
// tags, the checker from the revision of the workflow that requested the test.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const json = path => JSON.parse(readFileSync(path, 'utf8'))
const native = '.antigravity-plugin/plugin.json'
const listing = 'no version: the plugin marketplace in Antigravity doesn\'t list a plugin without one. Add a "version", such as "1.0.0"'
export const oldTag = 'hugs-it--v0.3.1'

export function checkReport(report, { name, bundle, skills }) {
  assert.equal(report.manifest, native)
  assert.equal(report.name, name)
  assert.equal(report.components.skills, skills.length)
  const findings = report.findings.filter(f => f.severity !== 'note')
  assert.deepEqual(findings, bundle ? [{ severity: 'warning', file: native, message: listing }] : [], name)
}

// Validate the same directory the user selects. A legacy tag is converted
// by the installer. It cannot pass native validation, even after the tool
// has republished the same release with a native manifest on main.
export function plugin(name, ref, root = '.') {
  assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  const dir = resolve(root, 'plugins', name)
  const manifest = json(join(dir, '.claude-plugin/plugin.json'))
  const bundle = existsSync(join(dir, 'bundle.json'))
  const record = json(join(dir, bundle ? 'bundle.json' : 'provenance.json'))
  const skills = bundle ? [name, ...Object.keys(record.skills)] : Object.keys(record.skills ?? { [name]: true })
  assert.equal(manifest.name, name)
  assert.equal(manifest.version, bundle ? undefined : record.version)
  if (ref !== 'main') assert.equal(ref, `${name}--v${manifest.version}`)
  assert.deepEqual(readdirSync(join(dir, 'skills')).sort(), skills.sort(), name)

  const dual = readdirSync(dir).includes('.antigravity-plugin')
  if (dual) assert.deepEqual(json(join(dir, native)), manifest, `${dir}/${native}`)
  if (ref === oldTag) assert.equal(dual, false, `${ref} must stay immutable`)
  if (!dual && bundle) assert.match(record.builder, /^octolab\/hugs@v0\.[0-3]\.\d+$/, `${dir}/${native} missing`)
  if (!dual && !bundle) {
    // A new tag must not silently fall back to Claude conversion. The
    // shared reader also checks the card's writer for a republication.
    // The earliest indexit tags predate the standalone publisher.
    const legacy = /^(?:octomation\/skills-action@v0\.[0-6]\.\d+|octolab\/skills\/\.github\/actions\/publish@[a-f0-9]{40})$/
    assert.match(record.publisher, legacy, `${dir}/${native} missing`)
  }
  return { name, dir, bundle, skills, version: manifest.version, source: dual ? 'antigravity' : 'claude-code' }
}

export function checkInstalled(list, plugins) {
  assert.deepEqual(list.map(p => p.name).sort(), plugins.map(p => p.name).sort())
  for (const { name, version, source, dir, skills } of plugins) {
    const entry = list.find(p => p.name === name)
    assert.equal(entry.enabled, true, name)
    assert.equal(entry.version, version, name)
    assert.equal(entry.source, source, name)
    assert.deepEqual([...entry.skills].sort(), skills, name)
    execFileSync('diff', ['-r', join(dir, 'skills'), join(entry.path, 'skills')], { stdio: 'inherit' })
  }
}

function run(check, tag) {
  const repository = (process.env.GITHUB_REPOSITORY ?? 'octolab/skills').toLowerCase()
  const ref = check === 'tag' ? tag : 'main'
  const url = name => `https://github.com/${repository}/tree/${ref}/plugins/${name}`
  let names
  switch (check) {
    case 'local': names = readdirSync('plugins'); break
    case 'tag': names = [tag.split('--')[0]]; break
    case 'bundles': names = Object.keys(json('hugs.json').bundles ?? {}); break
    case 'cards': {
      const cards = json('_site/index.json').items
      names = cards.map(card => card.name)
      assert.deepEqual([...names].sort(), readdirSync('catalog').sort())
      // v0.3.1 is still pinned until the reader understands both manifests.
      const legacy = /uses: octolab\/hugs@[a-f0-9]{40} # v0\.3\.1$/m.test(readFileSync('.github/workflows/ci.install.yml', 'utf8'))
      if (!legacy) for (const { name, install } of cards) {
        assert.equal(install[0].id, 'antigravity', name)
        assert.equal(install[0].command, `agy plugin install ${url(name)}`, name)
      }
      break
    }
    default: throw new Error('expected local, cards, bundles or tag')
  }

  // agy 1.6.5 clones a branch or tag and cannot check out a raw SHA.
  if (check === 'cards' || check === 'bundles') {
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
    const head = git('ls-remote', '--exit-code', `https://github.com/${repository}.git`, 'refs/heads/main').split(/\s/)[0]
    if (git('rev-parse', 'HEAD') !== head) {
      console.log(`::notice::Antigravity installs only the current main (${head}). This checkout differs and has its own local check.`)
      return
    }
  }

  // Keep all cards installed together so same-name skills must survive
  // (e.g. maintainer:cli and reminders:cli). Each run starts from nothing.
  const home = mkdtempSync(join(tmpdir(), 'agy-'))
  try {
    const agy = (...args) => execFileSync('agy', ['plugin', ...args], {
      env: { PATH: process.env.PATH, HOME: home, BROWSER: '/bin/false', GIT_TERMINAL_PROMPT: '0', AGY_CLI_DISABLE_AUTO_UPDATE: 'true' },
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
    })
    const list = () => JSON.parse(agy('list', '--json'))
    const plugins = names.map(name => plugin(name, ref))
    assert.deepEqual(list(), [])
    for (const p of plugins) {
      if (p.source === 'antigravity') {
        const flags = p.bundle ? ['--json'] : ['--strict', '--json']
        checkReport(JSON.parse(agy('validate', p.dir, ...flags)), p)
      }
      const target = check === 'local' ? join(home, p.name) : url(p.name)
      console.log(`Installing ${target} (${p.source})`)
      if (check === 'local') cpSync(p.dir, target, { recursive: true })
      agy('install', target)
    }
    checkInstalled(list(), plugins)
    if (check === 'local' || check === 'cards') {
      for (const p of plugins) {
        if (check === 'local') {
          // Reinstall from the same path after an actual source change.
          const target = join(home, p.name)
          writeFileSync(join(target, 'skills', p.skills[0], 'reinstalled.txt'), 'second install\n', { flag: 'wx' })
          agy('install', target)
          p.dir = target
        } else {
          agy('install', url(p.name))
        }
      }
      checkInstalled(list(), plugins)
    }
    for (const p of plugins) agy('uninstall', p.name)
    assert.deepEqual(list(), [])
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run(...process.argv.slice(2))
