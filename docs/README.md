# The catalog site

One English page at <https://skills.octolab.org/>: what the catalog holds, a
card per tool linked to the tool's own site, the four ways to install a skill
and how versions work. Nextra 4 on Next.js, the stack shared with
octopot/indexit, octomation/maintainer, octopot/sushi, octomation/pulse and
octomation/skills-action. The site has its own npm dependencies; the catalog
itself has none.

The page is built from the catalog: a new tool or a new release reaches it
with no edit here. What a person reads about a tool arrives with its
publication in `catalog/<tool>/index.json`, or the maintainer keeps it there
by hand; only the hero and the texts of the tiers are site copy, in
`tiers.mjs`. [AGENTS.md](../AGENTS.md#the-site) describes the rules.

## Run locally

Use Node 24 (the CI version). From `docs/`:

```sh
npm ci
npm run dev
```

Open the local URL printed by Next.js, normally <http://localhost:3000>.

## Build

For GitHub Pages:

```sh
TARGET=static SITE_URL=https://skills.octolab.org/ npm run build
```

Static output is written to `docs/dist/`. `SITE_URL` is required; add
`BASE_PATH=/skills` only when hosting under a path, as on the default
`octolab.github.io/skills/`. The [Pages workflow](../.github/workflows/cd.docs.yml)
supplies both: from the Pages configuration on main, from
[`.github/settings.json`](../.github/settings.json) for pull requests.

Tests of the data, of hub-kit, of the provenance check and of the Pages
checks, from the root of the repository, and what the page will show, with
every warning:

```sh
node --test .github/scripts/*.test.mjs docs/catalog.test.mjs
node docs/catalog.mjs
```

`next.config.mjs` sets the Turbopack root to the repository: `catalog.mjs`
imports `hub-kit.mjs` and `provenance.mjs` from `.github/scripts/`, outside
`docs/`.

The build reads `Formula/` of octolab/homebrew-tap and `dist/` of
octolab/install on main through the GitHub API, with `GH_TOKEN` when it is
set: an install line that names one of them shows only once it holds the
artifact. Offline, answer for them, e.g.
`HUB_PRESENCE='{"tap":["indexit","maintainer","reminders"],"install":[]}'`;
a hub the answer leaves out, or that cannot be read, shows no line that
names it. On a tool's first release the site builds in parallel with its
brew job, so its brew line may appear only at the next build.

`fixtures/migration/` freezes the catalog of 2026-12-01, when the cards of
`products.mjs` became maintainer records: the records, and per plugin its
provenance, `plugin.json` and skill ranges (no `SKILL.md`: the skills CLI
would find it; the test writes them into a copy). The expectations of the
migration, every tool described, every skill summarized, no warning, are
checked there; the live catalog only has to have no maintainer error and
warn in the documented ways, so the first publication of a tool without a
record does not fail a deployment.

## Where the page comes from

| Location | Purpose |
| --- | --- |
| `catalog.mjs` | Reads the catalog at build time: `plugins/<tool>/` (`provenance.json`, `plugin.json`, every `SKILL.md` with the frontmatter rules of skills-action), the records `catalog/<tool>/index.json` with hub-kit, the `<tool>--v*` tags and the marketplace header of `catalog.json`; sorts the tools into tiers; warns on what a publisher got wrong and stops the build on what the maintainer got wrong; leaves out what the provenance check does not verify |
| `tiers.mjs` | Site copy by hand: the hero, at most three tools, and the texts of the tiers |
| `catalog.test.mjs` | The rules of `catalog.mjs`, on made-up catalogs, on the frozen migration and, loosely, on the live catalog |
| `fixtures/migration/` | The catalog of 2026-12-01, frozen for the test of the migration |
| `content/index.mdx` | The page: hero, cards, channels, versions, the publisher |
| `content/_meta.js` | The navbar: anchors into the page |
| `components/catalog.jsx` | Server components drawn from the catalog: counts, the tiers with their cards and rows, release history, channels, the pinning example |
| `components/install.jsx` | The agent switch, the install terminal and the command of each card; one choice for the whole page, kept in `localStorage` |
| `components/channels.js` | The four channels and their commands, as the README lists them; the binary channel calls the binary the record names |
| `components/reveal.jsx` | Fades a block in when it scrolls into view; without scripts the page is whole |
| `app/globals.css` | Shared layouts, kept byte-identical to octopot/indexit |
| `app/brand.css` | The tokens of the catalog: card cream, plum ink, the violet of a date stamp |
| `app/landing.css` | The page: the aubergine terminal, the cards, the channels and the feature rows |
| `app/layout.jsx` | Site identity and Nextra theme |
| `app/[[...mdxPath]]/page.jsx` | Title and social metadata |
| `public/icon.svg` | The favicon: 📚 from Noto Emoji, Apache-2.0 |
| `public/og.png`, `scripts/og.html`, `scripts/og.mjs` | The social preview, its source and its renderer |

What a card shows and where it comes from:

| On the card | Source |
| --- | --- |
| Version, source tag and commit, digest | `plugins/<tool>/provenance.json` |
| Skills, in the order main then extra | the folders of `plugins/<tool>/skills/`, ordered by the record's `extra-skills` |
| Supported binaries | `metadata.tool-version-range` of the main `SKILL.md` |
| Publication date | the commit of the `<tool>--v<version>` tag, or the last commit of `provenance.json` while the tag is not there yet |
| Release history | the `<tool>--v*` tags with their commit dates |
| Repository, site, emoji, tagline, summary, release notes | the record `catalog/<tool>/index.json` |
| Install, agent guide, binary, embedded skill, skill summaries | the `hub` section of the record; an install line that names the tap or install.octolab.org only once that hub's main holds the formula or the script |
| Tier | the record's `status` and `site`: products are `active` with a site; tools and libraries `active` without one, `template`, `experimental`; earlier `legacy`, `fork`, `archived`, `personal` |

A published tool without a valid record shows under "Just published" as a
row, with the description and homepage of its `plugin.json` and its skills
without summaries; the build warns. Inside a tier the latest release comes
first.

The cd workflow checks out the full history, so the dates and the history are
there; a shallow clone builds the page without dates and history rather than
with the dates of its shallow boundary.

## Social preview image

`public/og.png`, 1733×908, is the social preview. It is rendered from
`scripts/og.html`: the 📚 wordmark, the slogan, the three channels, the domain
and, on the right, a drawer of blank catalog cards with one stamped. It names
no tool and no version, so a release or a new tool leaves it as it is. To
render it, point `PLAYWRIGHT_CORE` at an installed `playwright-core` with a
Chromium of its own and run:

```sh
PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core/index.mjs node scripts/og.mjs
```

Check `width`, `height` and `alt` in `app/[[...mdxPath]]/page.jsx` when the
image or its text changes.

## Change the domain

The site is served from the custom domain `skills.octolab.org`, with HTTPS
enforced; `octolab.github.io/skills/` redirects to it, keeping the path. The
build bakes the domain into asset paths and metadata, and changing it in
Settings → Pages triggers no rebuild. To change it:

1. Update `pages.cname` in [`.github/settings.json`](../.github/settings.json)
   (remove it for the default domain) and push.
2. Change Settings → Pages → Custom domain to match, and turn Enforce HTTPS on
   again once the certificate is issued.
3. Rebuild: `gh workflow run cd.docs.yml -f reason="domain change"`.

The build stops while the two disagree, the deployment is smoke-tested, and
the daily [doctor](../.github/workflows/doctor.yml) reports a domain, HTTPS
enforcement or source that differs from the settings, a stale site, or a
published tool whose card the site does not show at its version. The smoke
test and doctor expect the tools the build shows, read with `catalog.mjs`
with its checks and filters: a plugin the build leaves out, for a broken
`provenance.json` or a provenance the check does not verify, is not
expected; doctor fails on the provenance instead.

## Keep it accurate

The catalog is the source of truth: the commands of `components/channels.js`
follow the [README](../README.md#-installation), and both change together.
Say on the page only what the catalog does; the tools' own sites describe the
tools.

`package.json` pins Zod to `4.1.12` under `nextra-theme-docs` to avoid [a
validation regression](https://github.com/shuding/nextra/issues/5036), and
overrides the xmldom of `speech-rule-engine@4.1.4`, as the sibling sites do;
see the [maintainer docs](https://github.com/octomation/maintainer/blob/main/docs/README.md#keep-the-release-accurate)
for when to drop them. Search is disabled: one page needs none.

No file of the site may be named `SKILL.md`: the skills CLI would discover it
as a skill of the catalog, and `ci` fails on the discovery check.
