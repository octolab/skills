# Agent guide

This repository is a catalog of agent skills for OctoLab tools. The tools'
release workflows fill it through
[octomation/skills-action](https://github.com/octomation/skills-action), and
each publication rebuilds its site, <https://skills.octolab.org/>. It holds
data, the history of versions, the site build and its own workflows; the
publisher, the checks of the records and `describe` live in the action. It is
one of the four OctoLab hubs, next to octolab/homebrew-tap, octolab/install
and octolab/vanity. It reads none of them: what a page says about another
catalog is what the tool's publisher passed in the record. Read this before
changing anything.

## What is generated and what is not

| Path | Written by | Edit by hand |
| --- | --- | --- |
| `plugins/<tool>/` | `publish` of the tool's release | never, except [removing a tool](#removing-a-tool); a published skill is frozen |
| `catalog/<tool>/index.json`, `catalog/<tool>/thumb.png` | `publish`, or once `describe` of the initial filling | never, except [removing a tool](#removing-a-tool) |
| `history/<tool>/<tag>.json` | `publish`, or once the initial filling | never, except [removing a tool](#removing-a-tool) |
| `plugins/<tool>/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` | `publish` (`describe` does not write them) | never, except [removing a tool](#removing-a-tool) |
| `catalog.json` | maintainers | only the `marketplace` header and, until the transition ends, `tools` (below) |
| `docs/hub/` | maintainers | yes: the site build, see [docs/README.md](docs/README.md) |
| `README.md`, `AGENTS.md`, `.github/` | maintainers | yes |

What a person reads about a tool, its title, description, theme, site and
picture, comes from the tool's repository: its description, topics, homepage,
the README and `docs/public/thumb.png`, as the block `hub:presentation` of the
tool's AGENTS.md describes them. The catalog shows what the record holds and
never derives or corrects it.

`tools` of `catalog.json` is the gate of skills-action up to v0.2.x: a
publisher still pinned to v0.2.x needs its tool listed there. It leaves, with
its last reader, when three things hold: no publisher pins v0.2.x; every tool
whose entry of `marketplace.json` or `plugin.json` the last old publication
left off the rule has published again with the new action (`vet` in the
mode of the transition names them in its warnings); `vet --mode strict`
passes. The
site does not read it; `vet` in the mode of the transition reads only
`tools[*].description`, to warn while an entry of `marketplace.json` still
carries the description of `catalog.json`; `vet --mode strict` does not read
it.

## Promises and trade-offs

1. The catalog does not follow the tools' repositories to bring its records
   up to date itself: a new description, topics, site, an archived
   repository, a rename or an edited release text do not reach it by
   themselves. A tool brings them by publishing again: its next release, or
   the `Hubs` workflow (`cd.hub.yml`) of its repository run by hand, which
   publishes the latest stable tag again without a new release.
2. What a record says about the other catalogs (a brew line, an install
   script, `go install`, the release note) is what the publisher passed when
   it published. It may differ from the other catalog: a publication there
   failed while this one passed, or the tool was revoked there. That is
   allowed; a publication again fixes it.
3. No link to a catalog, no block of it on the page. A missing link is never
   an error: not of the record, not of the build, not of the publication.
4. A revoked tool leaves the catalog; what was already installed is revoked
   by the means of its channel (see [Removing a tool](#removing-a-tool)).
5. The token of the App in the publishing step of a tool is issued without
   `permission-*` and gets every right of the App's installation: it needs
   them to read `PUB_SKILLS`. The owner accepted the risk: everything is in
   the owner's own perimeter.

## Layout

```text
hub.json                            the declaration of the hub: repository, site, marketplace (#Hub of skills-action)
catalog.json                        the marketplace header; tools: the gate of skills-action up to v0.2.x
catalog/<tool>/index.json           the card of a tool, schema 1, with its digest and link: published by its release or derived by describe
catalog/<tool>/thumb.png            the picture of a published record
history/<tool>/<tag>.json           one small file per version the hub listed: day, slogan, release note, skills, the commands of that version
.claude-plugin/marketplace.json     catalog "octolab" for Claude Code, Codex and the skills CLI
plugins/<tool>/
  .claude-plugin/plugin.json        version = the tool release
  provenance.json                   source repository, tag, commit, digest of every skill
  skills/<tool>/                    exact copy of the tool's main skill at the release tag
  skills/<name>/                    exact copy of each extra skill the release published
docs/hub/                           the site build: read, render, build
.github/workflows/
  ci.yml                            Continuous integration: the pins, vet, discovery, claude plugin validate, install with Claude Code and Codex
  ci.install.yml                    Continuous integration (install): install a published tag through every channel
  cd.docs.yml                       Documentation delivery: vet, build, the Pages checks, deploy, smoke test, notify
  doctor.yml                        Repository doctor, daily: Pages against settings.json, smoke test
  cleanup.runs.yml                  Workflow runs cleanup, monthly
.github/actions/notify/             the Slack notification of a run
.github/scripts/
  pages.mjs                         the Pages checks and the smoke test of the deployed site
```

A tool has one main skill, named after the tool, and may publish extra skills
next to it. Agents show plugin skills as `<plugin>:<skill>`, e.g.
`maintainer:review`; the skills CLI installs them by bare name, so a skill name
is unique across the catalog. The admission keeps it so: one name, one
repository.

Claude Code and Codex read the same `.claude-plugin/` manifests. The skills CLI
follows the catalog's local `./plugins/<tool>` entries; keep every entry
local. Don't add a `bin/` or `CLAUDE.md` to a plugin root, or `SKILL.md` files
anywhere outside `plugins/`, the site build included: the skills CLI would
discover them.

## Contracts

The contract of the records, `provenance.json`, `plugin.json`, the entries of
`marketplace.json`, the admission and the commands is the action's: its
`schema/record.cue` and the documentation of skills-action
(https://skills-action.octolab.org/) at the version the workflows pin. What
a maintainer of this hub relies on:

- **Skill.** `SKILL.md` uses only Agent Skills fields; `metadata` has
  `version` (the tool release without `v`), `tool`, `tool-version-range`
  (space-separated comparators that include `version`, up to the next
  breaking release), and since v0.3.0 `summary` and `platforms`.
- **Digest.** `octolab-skill-sha256-v1`: for every file of the skill folder, in
  bytewise order of its UTF-8 POSIX relative path, sha256 takes the path, NUL,
  the decimal byte length, NUL and the bytes. `vet` hashes every folder
  against `provenance.json`.
- **Record.** `catalog/<tool>/index.json`, the card, `schema: 1`, the number
  of the card of every OctoLab hub; it carries `digest`, the digest of the
  main skill in `provenance.json`, and `link`, `{ url, install }`: its page
  on the site and the commands that install its current version, each
  whole (`claude plugin marketplace add octolab/skills && claude plugin
  install <tool>@octolab`, the same for Codex, the skills CLI with every
  skill, and the binary when the tool embeds its skills). The site shows
  these commands as they are and derives none. Profile `published`:
  written by `publish` of the tool's release, `tag` and `sha` equal to
  `provenance.json`. Profile `derived`: written whole by `describe` for a tool
  once, at the initial filling of the hub, for a tool whose release did not
  write one, from the repository of its artifact. A publication replaces it
  with a `published` one. Both may carry `neighbors`: for each catalog this
  one shows (`brew`, `install`, `vanity`, `changelog`), the link the
  publisher passed, cut to the fields this catalog takes (docs/README.md).
- **History.** `history/<tool>/<tag>.json`, one per version the hub listed:
  its day in the hub (`listed_at`), release, slogan, release note, skills,
  the range of the binary and `install`, the commands that install exactly
  that version from its tag `<tool>--vX.Y.Z` (the binary has none: it
  installs the skills of its own version). `publish` writes the file of its version in
  the commit of the record; a publication of an older tag writes or fixes
  only that file. The page of a tool lists its versions from these files.
- **Tags.** `<tool>--v<version>` points at the commit that published that
  version. Tags are never moved or deleted: the action never does it, and the
  ruleset "release tags" refuses it to everyone, admins included.

## Publishing

A tool's release workflow calls skills-action after its GitHub release
exists; the action's skill
[`skills/skills-action`](https://github.com/octomation/skills-action/tree/v0.3.4/skills/skills-action)
connects a tool, and the action's README describes the inputs. Each
publication is one commit `chore(<tool>): publish vX.Y.Z` with the trailer
`Published-by: octomation/skills-action@vX.Y.Z`, writing `plugins/<tool>/`,
the record and its picture, `plugin.json` and the tool's entry of
`marketplace.json`, and the tag `<tool>--vX.Y.Z` on it.

Who may publish: the organization variable `PUB_SKILLS` of octolab, open to
this repository, a JSON object `{"<skill name>": <repository_id>}`, one key
per main and extra skill. `publish` refuses a repository whose id it does not
find under every name it publishes, and names the command that admits it.
The owner of the organization sets the variable and adds each new name; an
agent prints the command and runs it only with the owner's OK.

## What the hub does itself

- **Build the site.** Documentation delivery (`cd.docs.yml`) builds on a
  publication (a push to `main` under `plugins/`, `catalog/` or `history/`;
  skills-action commits with the token of the App, and that push starts
  workflows) and by hand. First `vet` of skills-action checks what the hub
  holds; a refusal stops the run and the site keeps its last good
  deployment. The build reads only the files of the hub: no index of
  another hub, no git tag, no API. On `main` it checks the Pages domain and
  settings against `.github/settings.json`, deploys the site, smoke-tests it
  and notifies. Nothing runs on a schedule but Repository doctor, the checks
  and the cleanup of old runs; nothing refreshes the records between
  publications.
- **The initial filling, once.** `describe` of skills-action is not a
  workflow of this hub. It runs once, locally, when the hub is prepared: it
  writes a `derived` record and the history of every tool that has none,
  with the links files of the other hubs for `neighbors`, and the result is
  committed as an ordinary change of the hub. How to run it: the page
  "Describe a hub, once" of the documentation of skills-action
  (https://skills-action.octolab.org/describe/).

## Adding a tool

Until the transition ends (step 2 of [the transition](#the-transition-to-skills-action-v030)), no new tool is connected: a
publisher still on v0.2.x rewrites `marketplace.json` from `tools` of
`catalog.json` and admits only the tools listed there, so a new tool would
drop out of the marketplace with its next publication, or the old publication
would be refused. After that, nothing in this repository changes for a
new tool: its first publication brings its plugin and its record, and the
site shows it.

1. The owner admits the tool's names in `PUB_SKILLS` (the command comes with
   the refusal of `publish`, or from the action's skill).
2. In the tool's repository, the action's skill sets up the release workflow
   and the block `hub:presentation`.
3. Release the tool; check that Continuous integration, Continuous
   integration (install) and Documentation delivery pass and that the tool
   is on <https://skills.octolab.org/>.

A tool whose repository adds an extra skill: the owner adds its name to
`PUB_SKILLS` before the release that ships it.

## Removing a tool

Only the owner removes a tool; no publication brings it, and no workflow does it. The
owner asks an agent to run `revoke` of the action's skill with the tool and
the reason, under the owner's `gh` (it needs the right to write the
variables of the organization). It first takes the tool's names, main and
extra, out of `PUB_SKILLS`, so no new publication passes; then one commit
here removes `plugins/<tool>/`, `catalog/<tool>/`, `history/<tool>/`, the
tool's entry of `.claude-plugin/marketplace.json` and its key in `tools` of
`catalog.json` while that exists, checks the working copy with `vet` and
names what was revoked and why. Run again, it finishes an interrupted run.
Its `<tool>--v*` tags stay, so an agent pinned to a tag still installs it;
an installed plugin stays until its user removes it. What the other catalogs
say about the tool stays until their next publication.

## The transition to skills-action v0.3.0

The commit of the transition puts the result of the initial filling in place
(three `derived` records with their `neighbors` and the history of every
version the hub listed), the site build of `docs/hub/` and `vet` instead of
`check`. It removes the checks of generation 1: hub-kit and its records kept
by hand, `provenance()` with `HUB_PROVENANCE`, `HUB_PROVENANCE_SINCE` and
`HUB_MAINTAINERS`, the admission `PUB_<TOOL>`, and the Nextra site with
`docs/tiers.mjs`. What follows, in order:

1. indexit, maintainer and reminders publish with v0.3.0, with their
   presentation (the block `hub:presentation`); their records become
   `published`. Until then their `plugin.json` and entries of
   `marketplace.json` stay as the last old publication left them: the
   initial filling does not touch them, only a publication with v0.3.0
   brings them to the rule;
2. when [the three conditions](#what-is-generated-and-what-is-not) hold,
   remove `tools` from `catalog.json`, switch `ci.yml` to `mode: strict`, and
   from then on new tools may be connected;
3. the owner removes the variables of generation 1: `HUB_PROVENANCE*` and
   `HUB_MAINTAINERS` of this repository (nothing here reads them since the
   commit of the transition), `PUB_<NAME>` of the organization once every
   hub has moved on.

## Checks

Continuous integration (`ci.yml`) runs on every push and pull request:

- `vet` of skills-action in the mode of the transition: the records,
  `provenance.json`, the digest of every skill folder, the `<tool>--v*` tags,
  the history, `plugin.json` and `marketplace.json`; Documentation delivery
  runs the same `vet` before it builds;
- `discovery` of skills-action on the list the skills CLI builds for this
  checkout (`resolveSource` of the pinned skills CLI): every published skill
  found where the hub publishes it, and nothing else;
- `claude plugin validate` of the marketplace and of every plugin;
- installing every plugin from the working tree with Claude Code and Codex;
- that every `uses:` of the workflows and of `.github/actions` is pinned as
  `@<sha> # vX.Y.Z`, and that the workflows pin exactly one version of
  skills-action. Dependabot moves the pins, with their version comments;
- that `repository` of `hub.json` is this repository, and the host of
  `site` is `pages.cname` of `.github/settings.json`, the domain the
  Pages serve: the hub declares its site in one file, and its settings
  apply it to GitHub.

Locally, the same check of the records: `npx --yes
github:octomation/skills-action#<the sha ci.yml pins> vet . --mode
transition` (needs `cue` v0.18 in `PATH`). The tests of the site build and the Pages checks: `node --test
--test-concurrency=1 .github/scripts/*.test.mjs docs/hub/*.test.mjs`.

Continuous integration (install) (`ci.install.yml`) installs a published
tag from GitHub through every channel and compares every skill that
`inspect` reads from the tag with the tool's release: each new tag, weekly
and on a change of the workflow.

Repository doctor (`doctor.yml`) runs daily: it compares the Pages settings
with `.github/settings.json`, and Settings → Actions with its
`actions.sha_pinning_required`, printing the `gh api` command that aligns
them; the built-in `github.token` cannot read that setting, so the daily run
notes it and `node .github/scripts/pages.mjs doctor` checks it locally with
gh signed in as an admin. It smoke-tests the live site for a card and a page
of every tool at its version. GitHub silences it after 60 days without
activity in the repository; a manual `gh workflow run doctor.yml` shows the
silence. A red doctor the morning after a release means the site did not
deploy it: read the failed Documentation delivery run.

Workflow runs cleanup (`cleanup.runs.yml`) deletes the completed runs of
every workflow monthly, or of one workflow by hand. Documentation delivery
and the cleanup notify Slack through `.github/actions/notify` when the
secret `SLACK_WEBHOOK` is set.

Not covered automatically: upgrading an installed plugin from one release to
the next. Codex accepts only git hosts for upgradable catalogs, so this needs
two real releases. It was checked by hand with maintainer releases up to
v0.6.2; check it again when a channel changes how it upgrades plugins.

## Repository settings

`.github/settings.yml` describes the repository and is applied by the settings
app. Configure by hand:

- no required reviews on `main`, so a publication can commit;
- Settings → Actions → require actions to be pinned to a full-length commit
  SHA, as `actions.sha_pinning_required` in `.github/settings.json`
  declares; turn it on once the pinned workflows are on `main`;
- Settings → Pages: Source **GitHub Actions**, custom domain
  `skills.octolab.org` with Enforce HTTPS, as `pages` in
  `.github/settings.json` declares; the `github-pages` environment deploys
  from `main` only. Until the domain in Settings matches and Enforce HTTPS is
  on, Documentation delivery on main stops at "Check the Pages domain" or
  "Check the Pages settings";
- the tag ruleset "release tags" for `refs/tags/*--v*`: active, rules
  "Restrict updates" and "Restrict deletions", no bypass, so creation stays
  open to the publications;
- the organization variable `PUB_SKILLS` of octolab, open to this repository:
  the admission (see [Publishing](#publishing)); no workflow of this hub
  reads it.
