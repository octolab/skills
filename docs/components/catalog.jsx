// The parts of the page drawn from the catalog at build time (catalog.mjs):
// the counts of the hero, the install terminal of the hero tools, the tiers
// with a card or a row for every published tool, and the channels table.
// Server components: the data never reaches the browser except as markup and
// the few fields the install commands need.
// catalog() is a promise: it reads what the other hubs hold first.
import { catalog, formatDate } from '../catalog.mjs'
import { CATALOG, CHANNELS } from './channels'
import { InstallTerminal, ToolCommand, Copy } from './install'

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// Only what the client components read. embedded is null for a tool that
// does not say.
const forClient = (t) => ({ tool: t.tool, binary: t.binary, install: t.install, embedded: t.embedded, skills: t.skills.map((s) => ({ name: s.name, id: s.id })) })

// The hero tools of docs/tiers.mjs, at most three.
export async function HeroInstall() {
  const c = await catalog()
  return <InstallTerminal tools={c.hero.map(forClient)} whole={c.hero.length === c.tools.length} />
}

export async function HeroNote() {
  const c = await catalog()
  return (
    <p className="hero-note">
      {plural(c.tools.length, 'tool')} · {plural(c.skills, 'skill')}{c.releases > 0 && <> · {plural(c.releases, 'publication')}</>}
      {c.updated && <> · updated <time dateTime={c.updated}>{formatDate(c.updated)}</time></>} · open source, MIT
    </p>
  )
}

export async function Shelf() {
  const { tools } = await catalog()
  return (
    <nav className="sk-shelf" aria-label="Tools in the catalog">
      {tools.map((t) => (
        <a key={t.tool} href={`#${t.anchor}`}><span aria-hidden="true">{t.emoji}</span><b>{t.tool}</b><span>v{t.version}</span></a>
      ))}
    </nav>
  )
}

const short = (digest) => (digest ? `${digest.slice(0, 15)}…${digest.slice(-4)}` : '—')

function History({ tool }) {
  const { history, version } = tool
  if (!history.length) return null
  const shown = history.slice(-6)
  const first = history[0]
  return (
    <div className="sk-history">
      <p className="sk-history-title">
        {plural(history.length, 'release')} in the catalog
        {first.date && <> since <time dateTime={first.date}>{formatDate(first.date)}</time></>}
      </p>
      <ol aria-label={`Releases of ${tool.tool} in the catalog`}>
        {history.length > shown.length && <li className="is-more">+{history.length - shown.length}</li>}
        {shown.map((r) => (
          <li key={r.tag} className={r.version === version ? 'is-current' : ''}>
            <a href={`https://github.com/${CATALOG}/tree/${r.tag}/plugins/${tool.tool}`} title={r.date ? `${r.tag}, ${formatDate(r.date)}` : r.tag}>v{r.version}</a>
          </li>
        ))}
      </ol>
    </div>
  )
}

function ToolCard({ tool, index }) {
  const t = tool
  return (
    <article className="sk-card" id={t.anchor} data-tool={t.tool} data-version={t.version}>
      <header className="sk-card-head">
        <span className="card-number">{String(index + 1).padStart(2, '0')} / {t.repository.toUpperCase()}</span>
        <span className="sk-stamp">v{t.version}{t.published && <> · <time dateTime={t.published}>{formatDate(t.published)}</time></>}</span>
      </header>
      <div className="sk-card-body">
        <div className="sk-card-about">
          <h3><span className="sk-card-emoji" aria-hidden="true">{t.emoji}</span><a href={t.homepage}>{t.tool}</a></h3>
          {t.tagline && <p className="sk-tagline">{t.tagline}</p>}
          {t.summary && <p className="sk-summary">{t.summary}</p>}
          <div className="sk-card-links">
            <a className="button-primary" href={t.homepage}>{new URL(t.homepage).host} <span aria-hidden="true">↗</span></a>
            {t.releaseNotes && <a className="button-text" href={t.releaseNotes}>Release notes v{t.version} <span aria-hidden="true">↗</span></a>}
            {t.guide && <a className="button-text" href={t.guide}>Agent guide <span aria-hidden="true">↗</span></a>}
          </div>
        </div>
        <div className="sk-card-skills">
          <p className="eyebrow">{plural(t.skills.length, 'SKILL', 'SKILLS')} IN THE PLUGIN</p>
          <ul>
            {t.skills.map((s, i) => (
              <li key={s.name}>
                <code>{s.id}</code>{i === 0 && <span className="sk-badge">main</span>}
                {s.summary && <p>{s.summary}</p>}
              </li>
            ))}
          </ul>
          <dl className="sk-meta">
            <div><dt>Binaries</dt><dd><code>{t.range || '—'}</code></dd></div>
            <div><dt>Source</dt><dd><a href={t.sourceUrl}>{t.source.repository}@{t.source.tag}</a></dd></div>
            <div><dt>Catalog</dt><dd><a href={t.catalogUrl}>{t.catalogTag}</a></dd></div>
            <div><dt>Digest</dt><dd><a href={t.provenanceUrl} aria-label={`provenance.json of ${t.catalogTag}${t.skills[0]?.digest ? `, digest ${t.skills[0].digest}` : ''}`}><code>{short(t.skills[0]?.digest)}</code></a></dd></div>
          </dl>
        </div>
      </div>
      <footer className="sk-card-foot">
        <ToolCommand tool={forClient(t)} />
        <History tool={t} />
      </footer>
    </article>
  )
}

// A row of a lower tier: the facts of a card in one block, with the same
// anchor and data attributes, which the smoke test of the site reads.
function ToolRow({ tool, index }) {
  const t = tool
  return (
    <article className="sk-row" id={t.anchor} data-tool={t.tool} data-version={t.version}>
      <div className="sk-row-about">
        <p className="card-number">{String(index + 1).padStart(2, '0')} / {t.repository.toUpperCase()}</p>
        <h3>
          {t.emoji && <span className="sk-card-emoji" aria-hidden="true">{t.emoji}</span>}<a href={t.homepage}>{t.tool}</a>
          {!t.described && <span className="sk-badge">just published</span>}
        </h3>
        {(t.tagline || t.summary) && <p className="sk-summary">{t.tagline && <b>{t.tagline} </b>}{t.summary}</p>}
        <p className="sk-row-skills">{t.skills.map((s) => <code key={s.name} title={s.summary ?? undefined}>{s.id}</code>)}</p>
        <p className="sk-row-links">
          <a href={t.catalogUrl}>{t.catalogTag}</a> · <a href={t.sourceUrl}>{t.source.repository}@{t.source.tag}</a>
          {t.releaseNotes && <> · <a href={t.releaseNotes}>release notes</a></>}
          {t.guide && <> · <a href={t.guide}>agent guide</a></>}
        </p>
      </div>
      <div className="sk-row-install">
        <span className="sk-stamp">v{t.version}{t.published && <> · <time dateTime={t.published}>{formatDate(t.published)}</time></>}</span>
        <ToolCommand tool={forClient(t)} />
      </div>
    </article>
  )
}

// The tiers of the page, in the order of catalog.mjs, each with its copy
// from docs/tiers.mjs: products as cards, the others as rows, the earlier
// ones collapsed. A tier without tools is not drawn.
function Tier({ tier, from }) {
  const head = <div className="sk-tier-head"><p className="eyebrow">{tier.eyebrow}</p><p>{tier.lead}</p></div>
  const body = tier.id === 'products'
    ? <div className="sk-cards">{tier.tools.map((t, i) => <ToolCard key={t.tool} tool={t} index={from + i} />)}</div>
    : <div className="sk-rows">{tier.tools.map((t, i) => <ToolRow key={t.tool} tool={t} index={from + i} />)}</div>
  if (tier.collapsed) return <details className="sk-tier" data-tier={tier.id}><summary>{head}</summary>{body}</details>
  return <div className="sk-tier" data-tier={tier.id}>{head}{body}</div>
}

export async function Tools() {
  const tiers = (await catalog()).tiers.filter((t) => t.tools.length)
  const from = (i) => tiers.slice(0, i).reduce((n, t) => n + t.tools.length, 0)
  return <>{tiers.map((tier, i) => <Tier key={tier.id} tier={tier} from={from(i)} />)}</>
}

// The channels table of the README, with real commands for one tool: the
// first hero tool that embeds its skill, so that every channel has a command.
export async function Channels() {
  const { hero, tools } = await catalog()
  const t = [...hero, ...tools].find((x) => x.embedded) || tools[0]
  if (!t) return null
  const sample = { ...forClient(t) }
  return (
    <div className="sk-channels">
      {Object.entries(CHANNELS).map(([key, c], i) => {
        const steps = [
          c.register && ['Register once', c.register],
          key === 'binary' && t.install && ['Get the tool', t.install],
          ...c.install(sample).map((cmd) => [key === 'skills' ? 'Install by skill' : 'Install', cmd]),
          c.all && ['Or every skill', c.all],
          (key !== 'binary' || t.embedded) && [c.updateLabel || 'Update', c.update(sample)],
        ].filter(Boolean)
        return (
          <section key={key} className="sk-channel" aria-label={c.label}>
            <p className="card-number">0{i + 1} / {c.label.toUpperCase()}</p>
            <h3>{c.label}</h3>
            <ol>
              {steps.map(([label, cmd]) => (
                <li key={label}><span>{label}</span><code>{cmd}</code><Copy text={cmd} label={`${label}, ${c.label}`} /></li>
              ))}
            </ol>
            <p className="sk-channel-note">{c.note}</p>
          </section>
        )
      })}
    </div>
  )
}

// Pinning, with the tag of the latest publication in the catalog.
const latest = (tools) => [...tools].sort((a, b) => (a.published || '').localeCompare(b.published || '')).at(-1)

export async function Pin() {
  const t = latest((await catalog()).tools)
  if (!t) return null
  const code = [
    '# one skill at a release',
    `npx skills add '${CATALOG}#${t.catalogTag}' --skill ${t.tool}`,
    '',
    '# the whole catalog at a tag, every tool included',
    `claude plugin marketplace add '${CATALOG}#${t.catalogTag}'`,
    '# Codex keeps the ref it registered: remove the catalog first',
    'codex plugin marketplace remove octolab',
    `codex plugin marketplace add ${CATALOG} --ref ${t.catalogTag}`,
  ].join('\n')
  return (
    <>
      <p className="sk-code-title">pin a release · {t.catalogTag}</p>
      <pre><code>{code}</code></pre>
    </>
  )
}
