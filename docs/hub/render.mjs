// The pages of the catalog site: the home page with the hero, "just
// published", the shelves by theme, "not sorted yet", "earlier and forks",
// the channels and the versions; a page per tool at /tools/<name>/ with its
// versions. Plain HTML: the page is whole without scripts, the
// facets only filter it.

import { SITE, anchor, commandOf } from './read.mjs'

// Site copy: the words of the themes and families.
export const THEMES = {
  agents: { label: 'Agents', glyph: '🤖', lead: 'Tools that run or set up agents themselves.' },
  'dev-workflow': { label: 'Developer workflow', glyph: '🛠️', lead: 'Repositories, releases, CI, running and checking commands.' },
  knowledge: { label: 'Knowledge', glyph: '🗂️', lead: 'Notes, archives and conversations.' },
  productivity: { label: 'Productivity', glyph: '⏱️', lead: 'Tasks and deadlines.' },
  'go-toolkit': { label: 'Go toolkit', glyph: '🐹', lead: 'Libraries and templates for Go.' },
  platform: { label: 'Platform', glyph: '🏗️', lead: 'Services of the common platform.' },
}
const FAMILIES = { octolab: 'OctoLab', tact: 'Tact', sparkle: 'Sparkle', hugs: 'Hugs', lifeos: 'LifeOS' }
const UNSORTED = '📦'
// A theme outside the vocabulary is shown as it is: its raw value
// as the title of its shelf, the glyph of the unsorted.
export const themeOf = (th) => (Object.hasOwn(THEMES, th) ? THEMES[th] : { label: th, glyph: UNSORTED, lead: '' })
const familyOf = (f) => (Object.hasOwn(FAMILIES, f) ? FAMILIES[f] : f)

// The commands with && run in these shells; a second run of a line is
// idempotent from Claude Code 2.1.68.
const SHELLS = 'The lines with &amp;&amp; run in PowerShell 7 or later, cmd, bash or zsh. Running one again changes nothing from Claude Code 2.1.68; on an older version run the part after &amp;&amp;.'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const day = (iso) => (iso ? iso.slice(0, 10) : '—')

export function render(cat, { fileLinks = false } = {}) {
  const T = Object.fromEntries(cat.tools.map((t) => [t.name, t]))
  const idx = fileLinks ? 'index.html' : ''
  const home = (depth) => '../'.repeat(depth) + idx
  const page = (t, depth) => `${'../'.repeat(depth)}tools/${t.name}/${idx}`
  const glyph = (t) => t.emoji ?? (t.project.theme ? themeOf(t.project.theme).glyph : UNSORTED)

  const badges = (t) => {
    const b = []
    if (t.project.kind) b.push(`<span class="badge">${esc(t.project.kind)}</span>`)
    if (t.state !== 'active') b.push(`<span class="badge">${esc(t.state)}</span>`)
    if (t.project.fork) b.push(`<span class="badge">fork${t.project.upstream ? ` of ${esc(t.project.upstream)}` : ''}</span>`)
    if (t.project.family) b.push(`<span class="badge">${esc(familyOf(t.project.family))}</span>`)
    for (const s of t.surfaces) b.push(`<span class="badge surf">${s}</span>`)
    for (const p of t.channel.platforms) b.push(`<span class="badge">${esc(p)}</span>`)
    if (t.neighbours.brew) b.push('<span class="badge nb">brew</span>')
    if (t.neighbours.curl) b.push('<span class="badge nb">install</span>')
    if (t.neighbours.go.length) b.push('<span class="badge nb">go</span>')
    if (t.changelog) b.push('<span class="badge nb">changelog</span>')
    return b.length ? `<div class="badges">${b.join('')}</div>` : ''
  }
  // data-tool and data-version: what the smoke test of the deployed site
  // looks for, one card or row per tool at the version the build shows.
  const facetAttrs = (t) => `data-tool="${esc(t.name)}" data-version="${esc(t.version)}" data-surf="${t.surfaces.join(' ')}" data-family="${t.project.family ?? ''}" data-plat="${[...new Set(t.skills.flatMap((s) => s.platforms))].join(' ')}"`
  const whatsNew = (t) => (t.slogan ? `<div class="new"><b>What's new in v${esc(t.version)}:</b> ${esc(t.slogan)}</div>` : '')
  // Two blocks: the release note, only from neighbors.changelog;
  // the release on GitHub, from links.release of the record.
  const notesLink = (t) => `${t.notes ? `<a href="${esc(t.notes)}">Release notes v${esc(t.version)}</a>` : ''}${t.release ? `<a href="${esc(t.release)}">Release on GitHub</a>` : ''}`

  const card = (t) => `
<article class="card" id="${anchor(t.name)}" ${facetAttrs(t)}>
  <div class="card-head"><span>${esc(t.repository)}</span><span>listed ${day(t.listed_at)}</span></div>
  <div class="card-body">
    <div class="about">
      ${t.thumb ? `<img class="cover" src="${t.thumb}" alt="">` : ''}
      <h4><span>${glyph(t)}</span><a href="${page(t, 0)}">${esc(t.title)}</a></h4>
      ${t.about ? `<p class="slogan">${esc(t.about)}</p>` : ''}
      ${t.description.text ? `<p class="desc">${esc(t.description.text)}</p>` : ''}
      ${badges(t)}
      ${whatsNew(t)}
      <div class="links">${t.project.url ? `<a class="btn" href="${esc(t.project.url)}">Site</a>` : `<a class="btn" href="https://github.com/${esc(t.repository)}">Repository</a>`}<a href="${esc(t.guide)}">Agent guide</a>${notesLink(t)}<a href="${page(t, 0)}">All versions</a></div>
    </div>
    <div class="side">
      <p class="eyebrow">${t.skills.length} skill${t.skills.length > 1 ? 's' : ''}</p>
      <ul class="skills">${t.skills.map((s) => `<li><code>${esc(s.name)}</code>${s.platforms.map((p) => ` <span class="pill">${esc(p)}</span>`).join('')}${s.summary ? `<p>${esc(s.summary)}</p>` : ''}</li>`).join('')}</ul>
      ${t.install.map((c) => `<div class="cmd"><span class="lbl">${c.id}$</span> ${esc(c.command)}</div>`).join('')}
      ${t.neighbours.brew ? `<div class="cmd"><span class="lbl">tool$</span> ${esc(t.neighbours.brew)}</div>` : ''}
      ${t.neighbours.curl ? `<div class="cmd"><span class="lbl">tool$</span> ${esc(t.neighbours.curl)}</div>` : ''}
      <dl class="meta"><dt>Binaries</dt><dd><code>${esc(t.range ?? '—')}</code></dd><dt>Source</dt><dd>${esc(t.repository)}@${esc(t.tag)} (<code>${esc(t.sha.slice(0, 7))}</code>)</dd><dt>Catalog</dt><dd><code>${esc(t.hubTag)}</code></dd>${t.digest ? `<dt>Digest</dt><dd><code>${esc(t.digest)}</code></dd>` : ''}</dl>
      ${t.history.length ? `<div class="history">Recent versions<ol>${t.history.slice(0, 6).map((h) => `<li>${h.notes || h.release ? `<a href="${esc(h.notes ?? h.release)}">${esc(h.tag)}</a>` : esc(h.tag)}</li>`).join('')}</ol></div>` : ''}
    </div>
  </div>
</article>`

  const row = (t, depth = 0) => `
<div class="row" id="${anchor(t.name)}" ${facetAttrs(t)}><span class="e">${glyph(t)}</span><div><b><a href="${page(t, depth)}">${esc(t.title)}</a></b> ${t.about ? `<span class="s">— ${esc(t.about)}</span>` : ''}${badges(t)}<div class="s">${t.skills.map((s) => `<code${s.summary ? ` title="${esc(s.summary)}"` : ''}>${esc(t.name)}:${esc(s.name)}</code>`).join(' ')}</div></div><div class="meta">${esc(t.hubTag)} · ${day(t.listed_at)}<br>${esc(t.repository)}${t.project.url ? `<br><a href="${esc(t.project.url)}">site</a>` : ''}${t.notes ? ` · <a href="${esc(t.notes)}">release notes</a>` : ''}${t.release ? ` · <a href="${esc(t.release)}">release</a>` : ''}</div></div>`

  // The hero: the three latest publications; the terminal shows Claude Code.
  const hero = cat.hero.map((n) => T[n])
  const skillsCount = cat.tools.reduce((n, t) => n + t.skills.length, 0)
  const pubs = cat.tools.reduce((n, t) => n + t.history.length, 0)
  // The terminal of the hero, one view per agent: the commands of the
  // cards of the three latest publications, as the cards hold them. Without
  // scripts Claude Code shows; the switch picks another.
  const $ = (c) => `<span class="p">$</span> ${esc(c)}`
  const AGENTS = [
    ['claude-code', 'Claude Code', 'claude'],
    ['codex', 'Codex', 'codex'],
    ['skills', 'skills CLI', 'skills'],
    ['binary', 'The binary', 'binary'],
  ]
  const views = AGENTS.map(([id, label, cid]) => {
    const lines = hero.map((t) => commandOf(t.install, cid)).filter(Boolean)
    const body = !hero.length
      ? '<span class="c"># the catalog is empty: the first publication fills it</span>'
      : lines.length
        ? lines.map($).join('\n')
        : cid === 'binary'
          ? '<span class="c"># none of these tools installs its skill from its binary</span>'
          : '<span class="c"># none of these tools has a card with its commands yet</span>'
    return { id, label, body }
  })
  const term = views.map((v, i) => `<pre class="term" data-agent="${v.id}"${i ? ' hidden' : ''}>${v.body}</pre>`).join('')
  const agentSwitch = `<div class="switch-agent">${views.map((v, i) => `<button type="button" data-agent="${v.id}" aria-pressed="${i ? 'false' : 'true'}">${v.label}</button>`).join('')}</div>`

  // Facets: a value shared by every tool filters nothing and is left out.
  const facetGroup = (label, key, values) => {
    const all = cat.tools.length
    const vals = [...values.entries()].filter(([, n]) => n < all)
    return vals.length ? `<span class="grp">${label}: ${vals.map(([v]) => `<button type="button" class="chip" data-key="${key}" data-val="${esc(v)}" aria-pressed="false">${esc(key === 'family' ? familyOf(v) : v)}</button>`).join('')}</span>` : ''
  }
  const count = (f) => cat.tools.reduce((m, t) => (f(t).forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)), m), new Map())
  const facets = [
    facetGroup('agent surface', 'surf', count((t) => t.surfaces)),
    facetGroup('family', 'family', count((t) => (t.project.family ? [t.project.family] : []))),
    facetGroup('skill platform', 'plat', count((t) => [...new Set(t.skills.flatMap((s) => s.platforms))])),
  ].join('')

  const shelves = cat.shelfOrder.map((th) => {
    const s = cat.shelves[th]
    const w = themeOf(th)
    return `<div class="shelf" data-theme="${esc(th)}"><div class="shelf-head"><h3>${w.glyph} ${esc(w.label)}</h3><span class="count">${s.cards.length + s.rows.length}</span>${w.lead ? `<p>${w.lead}</p>` : ''}</div><div class="cards">${s.cards.map((n) => card(T[n])).join('')}</div>${s.rows.length ? `<div class="rows">${s.rows.map((n) => row(T[n])).join('')}</div>` : ''}</div>`
  }).join('')
  const unsorted = cat.unsorted.length ? `<div class="shelf"><div class="shelf-head"><h3>${UNSORTED} Not sorted yet</h3><span class="count">${cat.unsorted.length}</span><p>Tools whose publisher has not named a theme yet.</p></div><div class="rows">${cat.unsorted.map((n) => row(T[n])).join('')}</div></div>` : ''
  const earlier = cat.earlier.length ? `<details class="earlier"><summary>Earlier and forks (${cat.earlier.length})</summary><div class="inner">${[...new Set(cat.earlier.map((n) => T[n].project.theme ?? null))].map((th) => `<h4>${th ? `${themeOf(th).glyph} ${esc(themeOf(th).label)}` : `${UNSORTED} Not sorted yet`}</h4>${cat.earlier.filter((n) => (T[n].project.theme ?? null) === th).map((n) => row(T[n])).join('')}`).join('')}</div></details>` : ''
  const fresh = cat.fresh.length ? `<section class="block" id="fresh-block"><div class="heading"><div><p class="eyebrow">JUST PUBLISHED</p><h2>Fresh in the last two weeks.</h2></div></div><div class="strip">${cat.fresh.map((n) => T[n]).map((t) => `<a href="${page(t, 0)}"><small>${day(t.listed_at)} · v${esc(t.version)}</small><b>${glyph(t)} ${esc(t.title)}</b>${t.slogan ? `<i>${esc(t.slogan)}</i>` : ''}</a>`).join('')}</div></section>` : ''

  // The channels, each with the command of a card that has one, the
  // latest publication first, named as an example: the commands are the
  // cards', the page writes none of its own.
  const example = (id) => [...hero, ...cat.tools].find((t) => commandOf(t.install, id))
  const channel = (label, id, none) => {
    const t = example(id)
    return `<div><b>${label}</b>${t ? `<p>For example, ${esc(t.name)}:</p><div class="cmd">${esc(commandOf(t.install, id))}</div>` : `<p>${none}</p>`}</div>`
  }
  const channels = `<div class="channels">
${channel('Claude Code', 'claude', 'No card carries its command yet.')}
${channel('Codex', 'codex', 'No card carries its command yet.')}
${channel('skills CLI', 'skills', 'No card carries its command yet.')}
${channel('The binary', 'binary', 'Tools whose binary embeds the skill install it themselves.')}
</div>`
  // To stay on a version: the command of its history file.
  const pinOf = (h) => commandOf(h.install, 'claude')
  const heroPin = hero[0] ? pinOf(hero[0].history.find((h) => h.tag === hero[0].tag) ?? { install: [] }) : null

  const head = (title, depth, og) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>${og ? `<meta property="og:image" content="${esc(og)}">` : ''}<link rel="stylesheet" href="${'../'.repeat(depth)}site.css"></head><body><div class="wrap"><header class="nav"><b><a href="${home(depth)}">📚 OctoLab skills</a></b><nav><a href="${home(depth)}#tools">Tools</a><a href="${home(depth)}#install">Install</a><a href="${home(depth)}#versions">Versions</a></nav></header>`
  const foot = `<footer>Built ${esc(cat.generated_at)} from the catalog octolab/skills: plugins/, the cards catalog/&lt;tool&gt;/index.json with their commands and what their publishers passed about the other catalogs, and the history of versions history/&lt;tool&gt;/ with the commands of each.</footer></div></body></html>\n`

  const filter = `<script>
document.querySelectorAll('.switch-agent button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.switch-agent button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
  document.querySelectorAll('pre.term').forEach((p) => p.toggleAttribute('hidden', p.dataset.agent !== b.dataset.agent))
  document.getElementById('term-agent').textContent = b.textContent
}))
document.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
  b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true')
  const on = [...document.querySelectorAll('.chip[aria-pressed=true]')].map((c) => [c.dataset.key, c.dataset.val])
  document.querySelectorAll('[data-surf]').forEach((el) => {
    const ok = on.every(([k, v]) => (el.dataset[k] || '').split(' ').includes(v))
    el.toggleAttribute('data-hide', !ok)
  })
}))
</script>`

  const homeHTML = `${head('OctoLab skills · agent skills for OctoLab tools', 0)}
<section class="hero"><div><p class="eyebrow">AGENT SKILLS FOR OCTOLAB TOOLS</p><h1>Teach your agent<br>every <em>OctoLab tool.</em></h1><p class="hero-lead">Each OctoLab tool ships a skill with its release. The catalog brings them together, so Claude Code, Codex and the agents of the skills CLI install them by name.</p>
<p class="hero-note" id="counts">${cat.tools.length} tools · ${skillsCount} skills · ${pubs} publications${cat.tools.length ? ` · updated ${day(cat.tools.map((t) => t.listed_at).sort().pop())}` : ''}</p></div>
<div>${agentSwitch}<div class="terminal"><div class="tt"><span>~/project</span><span id="term-agent">Claude Code</span></div>${term}<div class="shows" id="shows">${hero.map((t) => `<span>${glyph(t)}</span>${esc(t.name)} v${esc(t.version)} `).join('  ')}</div></div></div></section>
${fresh}
<section class="block" id="tools"><div class="heading"><div><p class="eyebrow">THE CATALOG</p><h2>Shelves by what the tool is for.</h2></div><p class="lead">Every shelf is a theme of the tools; inside it, active tools with a description get a card, the rest a line.</p></div>
${facets ? `<div class="facets" id="facets">${facets}</div>` : ''}
<div id="shelves">${cat.tools.length ? shelves + unsorted + earlier : '<div class="empty">The catalog is empty. Its first publication brings a tool, its skills and its record.</div>'}</div></section>
<section class="block" id="install"><div class="heading"><div><p class="eyebrow">FOUR CHANNELS</p><h2>Pick one channel per agent.</h2></div></div>${channels}<p class="lead">${SHELLS}</p></section>
<section class="block" id="versions"><p class="eyebrow">VERSIONS AND COMPATIBILITY</p><h2>The skill is as old as the binary.</h2><p class="lead">A skill states which binaries it supports, up to the next breaking release. Every publication is tagged, so you can stay on one.</p>${heroPin ? `<div class="cmd" style="margin-top:14px;max-width:640px">${esc(heroPin)}</div>` : ''}</section>
${filter}${foot}`

  const pages = Object.fromEntries(cat.tools.map((t) => [t.name, toolPage(t)]))
  function toolPage(t) {
    const n = t.neighbours
    return `${head(`${t.title} · OctoLab skills`, 2, t.thumb ? `${SITE}${t.thumb}` : null)}
<div class="page-grid"><div>
<p class="eyebrow">${esc(t.repository)}</p>
<h1>${glyph(t)} ${esc(t.title)}</h1>
${t.about ? `<p class="slogan">${esc(t.about)}</p>` : ''}
${t.description.text ? `<p class="desc">${esc(t.description.text)}</p>` : ''}
${badges(t)}
${t.thumb ? `<img class="cover page-cover" src="../../${t.thumb}" alt="">` : ''}
${whatsNew(t)}
<div class="links">${t.project.url ? `<a class="btn" href="${esc(t.project.url)}">Site</a>` : ''}<a href="https://github.com/${esc(t.repository)}">Repository</a><a href="${esc(t.guide)}">Agent guide</a>${notesLink(t)}</div>
<h2 style="margin-top:36px">Skills</h2>
<ul class="skills">${t.skills.map((s) => `<li><code>${esc(s.name)}</code>${s.platforms.map((p) => ` <span class="pill">${esc(p)}</span>`).join('')}${s.summary ? `<p>${esc(s.summary)}</p>` : ''}</li>`).join('')}</ul>
<h2 style="margin-top:36px" id="versions">Versions</h2>
${t.history.length ? `<p class="lead">Every version this catalog listed. To stay on one, add the catalog at its tag. That pins the whole catalog <code>octolab</code>, not one tool: tools it did not hold at that tag are not found, and the commands of the card and of other versions are refused (“source doesn't match”) until <code>claude plugin marketplace remove octolab</code> or <code>codex plugin marketplace remove octolab</code>.</p>
<table class="hist"><thead><tr><th>Version</th><th>Listed</th><th>What's new</th><th></th><th>Stay on it</th></tr></thead><tbody>${t.history.map((h) => `<tr${h.tag === t.tag ? ' class="current"' : ''}><td><code>${esc(h.tag)}</code></td><td>${day(h.listed_at)}</td><td>${h.slogan ? esc(h.slogan) : ''}</td><td>${h.notes ? `<a href="${esc(h.notes)}">notes</a>` : h.release ? `<a href="${esc(h.release)}">release</a>` : ''}</td><td>${pinOf(h) ? `<code class="pin">${esc(pinOf(h))}</code>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="lead">The catalog keeps no history of this tool yet: its next publication starts it.</p>'}
</div><div class="side">
${t.install.length ? `<p class="eyebrow">Install the skills</p>
${t.install.map((c) => `<div class="cmd"><span class="lbl">${c.id}$</span> ${esc(c.command)}</div>`).join('')}<p class="nb-pages">${SHELLS}</p>` : ''}
${n.brew || n.curl || n.go.length ? `<p class="eyebrow" style="margin-top:20px">Get the tool</p>${n.brew ? `<div class="cmd">${esc(n.brew)}</div>` : ''}${n.curl ? `<div class="cmd">${esc(n.curl)}</div>` : ''}${n.go.map((g) => `<div class="cmd">${esc(g)}</div>`).join('')}` : ''}
${n.pages?.length ? `<p class="nb-pages">In other catalogs: ${n.pages.map((p) => `<a href="${esc(p.url)}">${esc(p.host)}</a>`).join(' · ')}</p>` : ''}
<dl class="meta">
<dt>Version</dt><dd>v${esc(t.version)}</dd>
<dt>Supports</dt><dd>${esc(t.range ?? '—')}</dd>
<dt>Source</dt><dd><code>${esc(t.tag)}</code> · <code>${esc(t.sha)}</code></dd>
<dt>Digest</dt><dd><code>${esc(t.digest ?? '—')}</code></dd>
${t.published_at ? `<dt>Released</dt><dd>${day(t.published_at)}</dd>` : ''}
<dt>Listed</dt><dd>${day(t.listed_at)} · <code>${esc(t.hubTag)}</code></dd>
<dt>License</dt><dd>${esc(t.project.license ?? '—')}</dd>
${n.service ? `<dt>Local service</dt><dd><code>${esc(n.service.service_url ?? '—')}</code></dd>` : ''}
${n.since ? `<dt>Earlier versions</dt><dd>install.octolab.org installs ${n.since === t.tag ? esc(t.tag) : `${esc(n.since)} … ${esc(t.tag)}`}</dd>` : ''}
${n.binaries.length ? `<dt>Binaries for</dt><dd>${n.binaries.map(esc).join(', ')}</dd>` : ''}
${t.project.upstream ? `<dt>Fork of</dt><dd>${esc(t.project.upstream)}</dd>` : ''}
<dt>Card</dt><dd>${t.record ? `${esc(t.record.form)}${t.record.profile ? ` · ${esc(t.record.profile)}` : ''}${t.record.profile === 'derived' ? ' · described by the hub' : ''}` : 'none yet'}</dd>
</dl>
</div></div>
${foot}`
  }

  // The page GitHub Pages serves for a path the site does not have: links
  // from the root, since it answers at any depth.
  const notFound = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found · OctoLab skills</title><link rel="stylesheet" href="/site.css"></head><body><div class="wrap"><header class="nav"><b><a href="/">📚 OctoLab skills</a></b></header><section class="block"><h2>Not found</h2><p class="lead">The catalog has no such page. <a href="/#tools">See every tool</a>.</p></section></div></body></html>\n`

  return { home: homeHTML, pages, notFound }
}
