// The build of the catalog site: a folder of static files from what the hub
// holds. cd.docs.yml runs it.
//
//   node docs/hub/build.mjs --out <dir> [--root <hub>] [--now <RFC3339>] [--file-links]
//
// --root        the hub checkout, the root of this repository by default
// --now         the time of the build, for the rotation and generated_at
// --file-links  links end in index.html, so the folder opens from disk
//
// It reads only files of the hub: no index of a neighbour, no git and no
// network (delta Д4.5, Д13.1). Writes index.html, tools/<name>/index.html,
// 404.html, site.css and the thumbs of the records; prints the warnings.
// Opens no port.

import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readCatalog } from './read.mjs'
import { render } from './render.mjs'

async function main(args) {
  const opt = (name, def) => {
    const i = args.indexOf(`--${name}`)
    return i < 0 ? def : args[i + 1]
  }
  const here = dirname(fileURLToPath(import.meta.url))
  const root = resolve(opt('root', join(here, '..', '..')))
  const out = opt('out')
  if (!out) throw new Error('--out <dir> is required')

  const cat = readCatalog({ root, now: opt('now', new Date().toISOString()) })
  const { home, pages, notFound } = render(cat, { fileLinks: args.includes('--file-links') })

  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'index.html'), home)
  writeFileSync(join(out, '404.html'), notFound)
  copyFileSync(join(here, 'site.css'), join(out, 'site.css'))
  for (const [name, html] of Object.entries(pages)) {
    mkdirSync(join(out, 'tools', name), { recursive: true })
    writeFileSync(join(out, 'tools', name, 'index.html'), html)
  }
  for (const t of cat.tools) {
    if (!t.thumb) continue
    const src = join(root, t.thumb)
    if (existsSync(src)) {
      mkdirSync(join(out, dirname(t.thumb)), { recursive: true })
      copyFileSync(src, join(out, t.thumb))
    } else cat.warnings.push(`${t.name}: the record names thumb.png, the file is not beside it`)
  }

  const shelves = cat.shelfOrder.map((k) => { const v = cat.shelves[k]; return `${k}: ${[...v.cards.map((n) => `${n}(card)`), ...v.rows.map((n) => `${n}(row)`)].join(' ')}` })
  console.log(`site ${out}`)
  console.log(`tools ${cat.tools.length} · hero ${cat.hero.join(' ') || '—'} · fresh ${cat.fresh.join(' ') || '—'}`)
  console.log(`shelves ${shelves.join(' | ') || '—'}`)
  console.log(`unsorted ${cat.unsorted.join(' ') || '—'} · earlier ${cat.earlier.join(' ') || '—'}`)
  for (const t of cat.tools) {
    const nb = Object.entries({ brew: t.neighbours.brew, install: t.neighbours.curl, vanity: t.neighbours.go.length ? 1 : null, changelog: t.changelog || null }).filter(([, v]) => v).map(([k]) => k)
    console.log(`  ${t.name}: record ${t.record ? `${t.record.form}${t.record.profile ? '/' + t.record.profile : ''}` : 'none'} · description ${t.description.why} · state ${t.state} · theme ${t.project.theme ?? '—'} · neighbours ${nb.join(' ') || '—'} · pages ${t.neighbours.pages.map((p) => p.host).join(' ') || '—'} · versions ${t.history.map((h) => h.tag).join(' ') || '—'} · listed ${t.listed_at ?? '—'} · notes ${t.notes ?? '—'}`)
  }
  // In a GitHub Actions run every warning is also an annotation of the run.
  const annotate = !!process.env.GITHUB_ACTIONS
  for (const w of cat.warnings) console.log(`${annotate ? '::warning::' : 'warning: '}${w}`)
}

if (process.argv[1] && import.meta.url === new URL(`file://${resolve(process.argv[1])}`).href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`build: ${e.message}`)
    process.exitCode = 1
  })
}
