# The catalog site

<https://skills.octolab.org/>: a home page with every tool of the catalog and
a page per tool with its versions. `docs/hub/` builds it into a folder of
static files with Node and nothing else: no npm dependencies, no server, no
network, no git.

The site is built from the files the hub holds. Nothing in it is a hand-kept
list of tools: a new tool or a new release reaches it with no edit here, and
what a person reads about a tool comes from the tool's record, which
skills-action writes from the tool's repository. What a page says about the
other catalogs is the record's `neighbors`, what the publisher passed; the
build reads no other hub. The site shows the record; it never derives or
corrects a value of it. [AGENTS.md](../AGENTS.md#what-the-hub-does-itself)
describes when it is built.

## Build locally

```sh
node docs/hub/build.mjs --out /tmp/skills-site --file-links
```

Open `/tmp/skills-site/index.html` from disk; `--file-links` makes the links
end in `index.html`. No port is opened and nothing is fetched.
`--now <RFC3339>` fixes the time of the build, for the rotation of the hero
and "Just published"; `--root <dir>` builds another checkout. The build prints
the shelves, the record, neighbours and versions of each tool, and every
warning.

The tests: `node --test --test-concurrency=1 .github/scripts/*.test.mjs
docs/hub/*.test.mjs`.

## Where the page comes from

| Location | Purpose |
| --- | --- |
| `hub/read.mjs` | Reads the catalog: `plugins/<tool>/` (`provenance.json`, `plugin.json`, the frontmatter of every `SKILL.md`), the record `catalog/<tool>/index.json` with its `neighbors`, the history `history/<tool>/<tag>.json`; the hero, "Just published" and the shelves |
| `hub/skill.mjs` | The frontmatter of `SKILL.md` and the order of versions |
| `hub/render.mjs` | The HTML of the home page, of a page per tool and of the 404; the words of the themes and families |
| `hub/site.css` | The look of the site |
| `hub/build.mjs` | The build: reads, renders, writes the folder |
| `hub/*.test.mjs` | The tests of the reader and of the pages |

What the page shows and where it comes from:

| On the page | Source |
| --- | --- |
| The shelves, one per theme | `project.theme` of the record; a theme outside the words of the site gets a shelf of its own under its raw value; a tool without one under "Not sorted yet"; `legacy`, archived and forks under "Earlier and forks" |
| Title, emoji, the line "what it is", description, site, license, picture | the record (`project.*`, `thumb`); without `project.title`, the name of the tool; without a record, also the line "what it is" from `plugin.json` |
| Badges | kind (`project.kind`), state, fork, family, each as it is; surface (`surface` of the record, `neighbors.brew.service`); platforms (`platforms` of the record); `brew`, `install`, `go`, `changelog` when the record has that neighbour |
| Version, source tag and commit, digest | `plugins/<tool>/provenance.json` |
| Skills and their order | the folders of `plugins/<tool>/skills/`, in the order of `provenance.json` |
| Summaries and platforms of the skills | the record (`skills[]`); without one, the frontmatter of each `SKILL.md` |
| Install commands of the skills, the hero's terminal, the channels | `link.install` of the card, as it is; a tool without a card, or with a card behind its artifact, shows none: the page derives no command |
| Agent guide | `guide` of the record; without it, the `SKILL.md` at the source tag and path of `provenance.json` |
| Released | `published_at` of the record; for a record behind its artifact, of the history file of the artifact's tag |
| Supported binaries | `tool_version_range` of the record; without it, or for a record behind its artifact, `metadata.tool-version-range` of the main `SKILL.md` |
| Listed, the hero, "Just published" | `listed_at` of the history file of the artifact's tag; without that file, no day (a warning) |
| Versions of a tool, the recent ones on a card | `history/<tool>/*.json`, newest first: tag, day in the hub, slogan, release note or release, and the `claude` command of its `install`, which adds the catalog at `<tool>--<tag>` |
| What's new | `slogan` of the record, else `neighbors.changelog.slogan` |
| Release notes | `neighbors.changelog.url` only |
| Release on GitHub | `links.release` of the record |
| `brew install`, a local service, the installer, earlier versions through it, its platforms, `go install`, the links "In other catalogs" | `neighbors` of the record: `brew` (`install`, `service`, `service_url`, `url`), `install` (`install`, `since`, `platforms`, `url`), `vanity` (`install`, `url`) |

A record behind its artifact (an old pin published a newer version) shows
the artifact's version without the record's slogan, release, commands and
`neighbors`: they belong to another version. A file of
`catalog/<tool>/index.json` that is not a card of schema 1 with its `link`,
such as the schema 2 of skills-action v0.3.0 to v0.3.3, is no record.

What this catalog takes from each neighbour, and how: the fields of the table
above and nothing else. An unknown neighbour or field is dropped silently; a
fact not of its form is dropped alone, a link without an https `url` whole,
each with a warning; an unknown id of a command is skipped. No link, no
block: never an error.

## Change the domain

The domain is `pages.cname` of `.github/settings.json`; the build of
Documentation delivery (`cd.docs.yml`) refuses a Pages domain or Pages settings
that differ from it, and Repository doctor (`doctor.yml`) compares Settings
with it daily. Change together: Settings → Pages → Custom domain,
`pages.cname` and `SITE` in `hub/read.mjs` (the address of `og:image`); "Check
the Pages domain" refuses a `SITE` that differs from `pages.cname`. Then
rebuild with `gh workflow run cd.docs.yml -f reason="domain"`. The other
catalogs learn the new address of a tool's card from its `link`: the rule
of addresses lives in skills-action (`schema/address.mjs`), so a new
address takes a release of skills-action, then `octolab-skills rewrite` of
this hub or the next publication of each tool.
