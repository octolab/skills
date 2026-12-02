# Agent guide

This repository is a catalog of agent skills for OctoLab tools. It is filled by
the tools' release workflows, like `octolab/homebrew-tap`, and holds only data
and the site that shows it at <https://skills.octolab.org/>. The publisher, the
checks and the generator live in
[octomation/skills-action](https://github.com/octomation/skills-action). It is
one of the four OctoLab hubs that follow one contract, implemented by
`.github/scripts/hub-kit.mjs`: who may publish is decided by organization
variables in GitHub, what a person reads about a tool arrives with its
publication, and a new tool never turns the hub red. Read this before changing
anything.

## What is generated and what is not

| Path | Owner | Edit by hand |
| --- | --- | --- |
| `catalog.json` | maintainers | yes: the `marketplace` header; `tools` registers tools and their extra skills for skills-action up to v0.2.x and leaves last |
| `catalog/<tool>/` | the tool's publication, or maintainers | only a record with `"publisher": "maintainer"` |
| `plugins/<tool>/` | the tool's release workflow | never |
| `.claude-plugin/marketplace.json` | `octolab-skills generate` | never; regenerate |
| `plugins/<tool>/.claude-plugin/plugin.json` | `octolab-skills generate` | never; regenerate |
| `.github/scripts/hub-kit.mjs`, `.github/scripts/fixtures/hub-kit/` | the hub contract | never; copy the master byte for byte |
| `README.md`, `AGENTS.md`, `.github/` other than hub-kit | maintainers | yes |
| `docs/tiers.mjs` | maintainers | yes: the hero and the texts of the tiers of the site |
| `docs/` other than `tiers.mjs` | maintainers | yes: the site, see [docs/README.md](docs/README.md) |

After changing a tool's description, homepage or keywords in `catalog.json`,
run `npx --yes github:octomation/skills-action#vX.Y.Z generate` with the version
`ci.yml` pins, and commit the result. The plugin `version`
doesn't change, so Claude Code users see the new text with the tool's next
release. While the tool is in the registry, `catalog.json` wins: keep
`hub.description` and `hub.keywords` of its record equal to it.

`hub-kit.mjs` and its fixtures are identical in every hub and every action
that publishes into one; its test differs only in its paths. A bug in it is
fixed in the master copy of the hub contract and copied to every hub and
action, never patched here alone.

A published skill is frozen. A wrong skill is fixed in the tool's repository
and ships with its next release; never patch `plugins/<tool>/` here.

## Layout

```text
catalog.json                        the marketplace header; tools: the registry of skills-action up to v0.2.x
catalog/<tool>/index.json           the record of a tool: what a person reads about it (hub contract §2)
docs/                               the catalog site, built from the files below
  tiers.mjs                         the hero and the texts of the tiers, by hand
.claude-plugin/marketplace.json     catalog "octolab" for Claude Code, Codex, skills CLI
plugins/<tool>/
  .claude-plugin/plugin.json        generated; version = the tool release
  provenance.json                   source repository, tag, commit, digest of every skill
  skills/<tool>/                    exact copy of the tool's main skill at the release tag
  skills/<name>/                    exact copy of each extra skill the release published
.github/scripts/
  hub-kit.mjs                       the hub contract: records, the gate, trailers, provenance
  provenance.mjs                    the provenance check of every published tool
```

A tool has one main skill, named after the tool, and may register extra skills
in `catalog.json` under `extra-skills`, and in its record under
`hub.extra-skills`, a list of names:

```json
"maintainer": {
  "repository": "octomation/maintainer",
  "skill": "skills/maintainer",
  "extra-skills": ["review"]
}
```

An extra skill lives in the tool's repository next to the main one, in
`skills/review/` for `skill: skills/maintainer`. Agents show plugin skills as
`<plugin>:<skill>`, e.g. `maintainer:review`; the skills CLI installs them by
bare name, so a skill name is unique across the catalog: an extra skill can't
be named after a tool or another tool's extra skill. A registered skill that a
published version lacks is valid; a release fails to publish if a registered
skill is missing at its tag, so register a skill once the release that ships
it is near.

Claude Code and Codex read the same `.claude-plugin/` manifests. The skills CLI
follows the catalog's local `./plugins/<tool>` entries. Keep every entry local:
remote sources are invisible to the skills CLI.

Don't add a `bin/` or `CLAUDE.md` to a plugin root, or SKILL.md files anywhere
outside `plugins/`, the site in `docs/` included: the skills CLI would discover
them.

## Contracts

**Skill.** `SKILL.md` uses only Agent Skills fields. The supported YAML subset is
scalars, folded and literal blocks, and one level of nested string maps;
the action rejects anything else. `metadata` must contain:

- `version`: the tool release without `v`;
- `tool`: the tool name, equal to `name` and the directory for the main
  skill; an extra skill has `name` equal to its directory and `tool` the tool;
- `tool-version-range`: space-separated comparators (`=`, `>=`, `>`, `<=`, `<`)
  that must include `version`.

The default range covers binaries up to the next breaking release:
`1.4.2` → `>=1.4.2 <2.0.0`, `0.4.2` → `>=0.4.2 <0.5.0`, `0.0.2` and prereleases
→ exact. Patch compatibility within `0.Y.*` is an OctoLab commitment, not a
semver guarantee. A tool may declare a narrower range, never a wider one: it
always starts at the release itself and ends no later than the default.
Versions are strict semver without build metadata; a prerelease matches only a
range that names a prerelease of the same version.

**Digest.** `octolab-skill-sha256-v1`: for every file of the skill directory, in
bytewise order of its UTF-8 POSIX relative path, sha256 takes the path, NUL, the
decimal byte length, NUL and the bytes. Symlinks and dotfiles are not allowed.
Tools that embed their skill compute the same value in `<tool> skill info`;
the action's `tests/lib.test.mjs` holds the shared test vector.

**Provenance.** `source.path` and `digest` describe the main skill. A
publication with extra skills adds `skills`: a map from each published skill,
the main one first, to its `path` in the tool's repository and its digest. A
record without `skills`, as every single-skill tool and every publication
before skills-action v0.2.0 writes, holds the main skill only.

**Record.** `catalog/<tool>/index.json` describes a tool in the format of the
hub contract: `schema`, `name`, `repository`, `title`, `emoji`, `tagline`,
`summary`, `site`, `changelog` (with `{version}`), `kind`, `status`, `icon`,
`og`, `hub` and `publisher`, in this order. `hub` holds the fields of this
hub: `description`, `keywords`, `skill` and `extra-skills`, as `catalog.json`
registers them; `binary`, the command that has `skill install` (`remindersctl`
for reminders); `embedded`, true when it does; `install`, how to get the
binary; `guide`, the tool's page about agents; and `skills`, a one-line
summary per skill, main first. `publisher` is `octomation/skills-action@vX.Y.Z`
when a publication wrote it, in the same commit as `plugins/<tool>/`, and
`maintainer` for a record kept by hand. The bytes are those of `canonical()`
of hub-kit; anything else is refused. After editing a maintainer record, write
it back in that form:

```sh
node --input-type=module -e "
import { readFileSync, writeFileSync } from 'node:fs'
import { canonical } from './.github/scripts/hub-kit.mjs'
const file = 'catalog/<tool>/index.json'
writeFileSync(file, canonical(JSON.parse(readFileSync(file, 'utf8'))))"
```

**Tags.** `<tool>--v<version>` points at the commit that published that version.
Tags are never moved or deleted: the action never does it, and the
ruleset "release tags" refuses it to everyone, admins included.

## Publishing

A tool's release workflow calls
[octomation/skills-action](https://github.com/octomation/skills-action) after
GoReleaser has created the GitHub release; its README describes the inputs,
the checks and what a repeated run does. The token comes from the GitHub App
"OctoLab Releaser" (`OCTOLAB_RELEASER_CLIENT_ID`, `OCTOLAB_RELEASER_KEY`),
which also writes to the Homebrew tap: mint a separate token for this
repository, the tap token is scoped to the tap.

Each publication is one commit `chore(<tool>): publish vX.Y.Z`, signed by the
App, that writes `plugins/<tool>/` with every published skill and regenerates
`marketplace.json`, and the tag `<tool>--vX.Y.Z` on it. Tags created with the
App token trigger `ci.install.yml`.

Who may publish: up to skills-action v0.2.x, the `tools` registry of
`catalog.json`. From v0.3.0, the organization variable `PUB_<TOOL>` of octolab,
with the value `<tool>=<owner>/<repo>` and access for selected repositories,
octolab/skills among them; the action reads it with the token it holds and
refuses before it writes anything, naming the variable and the commands that
admit the tool. A v0.3.0 publication also writes `catalog/<tool>/index.json`
from the tool's `.github/card.json` (its section `hubs.skills`) and carries the
trailers `Source: <owner>/<repo>@<sha>` and
`Publisher: octomation/skills-action@vX.Y.Z`, by which the provenance check
tells it from a bypass.

## Adding a tool

Nothing in `docs/` or `README.md` changes for a new tool: its publication
brings its plugin and its record, and the site shows it.

1. The owner admits the tool: the organization variable `PUB_<TOOL>` (the
   name upper-cased, each run of other characters `_`: `PUB_GO_TOOL` for
   go-tool) with the value `<tool>=<owner>/<repo>`, open to octolab/skills. An agent prints the
   commands and runs them only with the owner's OK:

   ```sh
   gh api -X POST orgs/octolab/actions/variables -f name=PUB_<TOOL> -f value=<tool>=<owner>/<repo> -f visibility=selected
   gh api -X PUT orgs/octolab/actions/variables/PUB_<TOOL>/repositories/$(gh api repos/octolab/skills -q .id)
   ```

   The first creates the variable, if it does not exist; the second opens it
   to this repository and changes nothing else. A 404 while another edit of
   the same variable runs: wait and repeat.
2. Until `ci` and the tool's release use skills-action v0.3.0, also register
   the tool in `catalog.json`, with its extra skills under `extra-skills`:
   v0.2.x reads its gate and the text of the plugin there, and `check`
   refuses a plugin the registry does not list.
3. In the tool's repository, describe it in `.github/card.json`: the common
   fields of the record and the section `hubs.skills` (`description`,
   `keywords`, `skill`, `extra-skills`, `binary`, `embedded`, `guide`,
   `install`, `skills`). Take the words from the tool's own site and README,
   not from its SKILL.md: a skill's description is written for an agent to
   choose it, a card for a person. Without a manifest, or with skills-action
   up to v0.2.x, the tool shows under "Just published" from its
   `plugin.json`; the maintainer may keep a record by hand instead (see
   [The site](#the-site)).
4. Add the token and publish steps from the action's README to the tool's
   release workflow; the action reads the tool with the workflow's own
   `github.token`.
5. Release the tool; check that `ci`, `ci.install` and `cd.docs` pass and
   that the tool is on <https://skills.octolab.org/>, in its tier.

## The site

`docs/` builds <https://skills.octolab.org/>, one page that shows what the
catalog holds and links each tool to its own site. Everything that changes
with a release, the version, the skills, the supported binaries, the source
tag, the digest, the publication date and the release history, is read at
build time from `plugins/<tool>/` and the `<tool>--v*` tags
(`docs/catalog.mjs`). What a person reads about a tool, its emoji, tagline,
summary, links, install command, binary and a summary per skill, is its
record `catalog/<tool>/index.json`. The site does not read the `tools`
registry of `catalog.json`. The hero and the texts of the tiers are site
copy in `docs/tiers.mjs`.

The tools are shown in tiers, each tool in one, by its record:

| Tier | Who | Shown as |
| --- | --- | --- |
| Products | `status: active` with a `site` | cards |
| Tools and libraries | `active` without a site, `template`, `experimental` | rows |
| Just published | a published tool without a valid record | rows, marked |
| Earlier, forks and vendored | `legacy`, `fork`, `archived`, `personal` | rows, collapsed |

Inside a tier the latest release comes first. The hero, the install terminal
at the top, shows the tools `HERO` of `docs/tiers.mjs` names, at most three,
in that order; a hero tool keeps its card in its tier.

A publication commit touches `plugins/` and `catalog/`, so it runs
`cd.docs`, which rebuilds and deploys the site. A new tool turns nothing red.
What a publisher gets wrong is a warning: `node docs/catalog.mjs` lists them
and `cd.docs` shows them as annotations of the run. The tool then shows from
what is valid:

- no record, or a record of an action that hub-kit refuses: under "Just
  published", with the description and homepage of its `plugin.json` and its
  skills without summaries;
- a record of an action without an emoji, an install command or a summary of
  a skill: the card without it;
- a published skill that its record does not describe: shown without a
  summary.

What the maintainer gets wrong stops the build, naming the file: a record
with `"publisher": "maintainer"` that hub-kit refuses or that is not in
`canonical()` form, that lacks `emoji`, `hub.install` or a summary for a
skill it lists, or summarizes one it does not list; a record whose `name` is
not its folder; `docs/tiers.mjs` with more than three hero names, a name with
neither `plugins/<name>/` nor `catalog/<name>/`, or a tier without its texts;
a `catalog.json` without its marketplace header. Records are checked whether
or not their tool has published; a record shows once
`plugins/<tool>/provenance.json` exists. A file that does not say who wrote
it, one that is not JSON, is the maintainer's unless a bot committed it last.

What each event needs:

| Event | By hand |
| --- | --- |
| A new release of a published tool | nothing; check the tool after `cd.docs` |
| A new tool | nothing here beyond [Adding a tool](#adding-a-tool); without a record it shows under "Just published" |
| A new extra skill of a tool with a maintainer record | the skill under `hub.extra-skills` and its summary under `hub.skills`, in the pull request that registers it |
| A new text, site, release notes path or install command | the tool's `.github/card.json`, which its next release brings; for a maintainer record, the record |
| A homepage or repository in `catalog.json` | regenerate as above, and move the record's `site`, `changelog` and `hub.guide` with the homepage |
| The hero or the text of a tier | `docs/tiers.mjs` |
| A tool removed | remove `catalog/<tool>/` with `plugins/<tool>/`, and its name from `HERO` |

The records of indexit, maintainer and reminders are maintainer records,
moved from the cards the site kept by hand; each is replaced by the record of
the tool's first publication with skills-action v0.3.0 and a manifest. For a
maintainer record, check every link with `curl -sI`, and that the release
notes path holds for the published version.

The site states only what works at its deployed commit. A command that names
another hub, the install line `brew install --formula octolab/tap/<name>` or
an install.octolab.org script, shows only once that hub's main holds the
artifact: the build reads `Formula/` of octolab/homebrew-tap and `dist/` of
octolab/install through the GitHub API with the workflow token, read-only.
Until then, or when a hub cannot be read, the line is left out with a
warning. On a tool's first release the site builds in parallel with the
tool's brew job, so its brew line may appear only at the next build of the
site: the next publication, the monthly run, or
`gh workflow run cd.docs.yml -f reason="brew line of <tool>"`. Later
releases find the Formula already there. Offline, `HUB_PRESENCE` answers for
the other hubs ([docs/README.md](docs/README.md)).

A tool named `tools`, `install` or `versions`, the anchors of the page's
sections, is anchored at `#tool-<name>`, with a warning. To see the page, run
the site as [docs/README.md](docs/README.md) says; its tests are
`node --test .github/scripts/*.test.mjs docs/catalog.test.mjs`.

After the deploy, `cd.docs` and the daily `doctor` check that the page shows a
card or a row for every tool the build shows, at its version: they read the
catalog with `docs/catalog.mjs`, with the same checks and filters, so a
plugin the build leaves out is not expected. A red `doctor` the morning after
a release means the site did not deploy it; read the failed `cd.docs` run.

## Checks

```sh
npx --yes github:octomation/skills-action#vX.Y.Z check   # generated files, registry, payloads, digests, tags, claude plugin validate
```

`ci` runs the action's `check` on every push and pull request, plus a skills
CLI discovery check and installing every plugin from the working tree with
Claude Code and Codex; it fails if the workflows pin more than one version of
the action. `ci.install.yml` installs a published tag from GitHub through
every channel and compares every skill that the action's `inspect` reads from
the tag with the tool's release: each new tag, weekly and on a change of the
workflow the latest tag of every tool.

`cd.docs` builds the site on every pull request that touches it, the catalog,
`catalog/` or `plugins/`, and deploys it from main to GitHub Pages; the daily
`doctor` compares the Pages settings with `.github/settings.json` and
smoke-tests the live site. [docs/README.md](docs/README.md) has the details.
`ci` reads no organization variable and calls no API for the gate: the gate
is the action's, and the hub checks it after the fact with the provenance
check below.

Not covered automatically: upgrading an installed plugin from one release to
the next. Codex accepts only git hosts for upgradable catalogs, so this needs
two real releases. It was checked by hand with maintainer releases up to v0.6.2;
check it again when a channel changes how it upgrades plugins.

## A red provenance check

The job "Check provenance" of `cd.docs` and the step of the same name in the
daily `doctor` run only while the repository variable `HUB_PROVENANCE` is
`on`. For every file of each `plugins/<tool>/` and `catalog/<tool>/` they
read the last commit that changed it, so a later commit to one file does not
cover an earlier one to another, and pass it through `provenance()` of
hub-kit with the organization variables shared with this repository (the
`vars` context, no API call):

- the baseline `HUB_PROVENANCE_SINCE`, the sha of main when the check was
  switched on, and every ancestor of it are accepted history and pass: a
  file that no publication has changed since keeps its old commit, which
  carries no trailer. Unset, every commit is judged;
- a maintainer's commit passes: any person's while the repository variable
  `HUB_MAINTAINERS` is unset; with it, a comma-separated list of commit
  emails, only those. Merges through the web interface carry the email the
  author chose on GitHub, often `…@users.noreply.github.com`: list it too;
- `bypass`: a bot wrote it without the trailer
  `Publisher: octomation/<action>@vX.Y.Z`: something published around
  skills-action, such as a push with the App token from another workflow;
- `refused`: a publication from a repository that no variable `PUB_<NAME>`
  shared with octolab/skills admits.

Either way the build leaves the tool out, the site deploys without it, the
smoke test skips it and the job fails; a scheduled `doctor` that fails
notifies the owner. What to do:

1. Read the failed job: each error names the folder, the commit and the
   verdict. `git show --format=fuller <sha>` shows who wrote it.
2. `refused`, and the source should publish here: the owner admits it with
   the two commands of [Adding a tool](#adding-a-tool) for the name and the
   repository the error names; an agent runs them only with the owner's OK.
   Then rebuild: `gh workflow run cd.docs.yml -f reason="provenance"`.
3. `bypass`, or a source that should not publish here: tell the owner; do
   not touch `plugins/<tool>/` and do not commit over the folder to make the
   check pass. The owner decides whether to remove the tool in a pull
   request, or to republish it with skills-action v0.3.0 or later, whose
   commit carries the trailers. Tags are never moved or deleted.

To switch the check on, the owner sets two repository variables together:
`HUB_PROVENANCE_SINCE` to the head of main at that moment, and
`HUB_PROVENANCE` to `on`. The publications before skills-action v0.3.0 carry
no `Publisher:` trailer; the baseline accepts them as history, and from then
on every commit to `plugins/` and `catalog/` must be a maintainer's or a
publication. So switch it on only once every tool publishes with
skills-action v0.3.0 or later: a later publication of v0.2.x, which writes
no trailer, is a bypass. Run the check locally first, with the baseline it
will get:

```sh
since="$(gh api repos/octolab/skills/commits/main -q .sha)"
HUB_VARS="$(gh api 'repos/octolab/skills/actions/organization-variables?per_page=100' -q .variables)" \
HUB_MAINTAINERS="$(gh variable get HUB_MAINTAINERS -R octolab/skills 2>/dev/null)" \
HUB_PROVENANCE_SINCE="${since}" node .github/scripts/provenance.mjs
gh variable set HUB_PROVENANCE_SINCE -R octolab/skills -b "${since}"
gh variable set HUB_PROVENANCE -R octolab/skills -b on
```

Never move the baseline forward to make a red check pass: it would accept
the very commit the check refused. Move it only on the owner's decision,
after the commit in question was reverted or judged.

## Repository settings

`.github/settings.yml` describes the repository and is applied by the settings
app. Configure by hand:

- no required reviews on `main`, so the GitHub App can commit;
- the GitHub App "OctoLab Releaser" with contents write access;
- Settings → Pages: Source **GitHub Actions**, custom domain
  `skills.octolab.org` with Enforce HTTPS, as `pages` in
  `.github/settings.json` declares; the `github-pages` environment deploys
  from `main` only. Nothing applies `.github/settings.json`: `pages.mjs` reads
  it to check the build and the live site against Settings, while the settings
  app applies `.github/settings.yml`. Set Pages first: until the domain in
  Settings matches `pages.cname` and Enforce HTTPS is on, `cd.docs` on main
  stops at "Check the Pages domain": Pages reports an `http://` URL until
  HTTPS is enforced;
- the tag ruleset "release tags" for `refs/tags/*--v*`: active, rules
  "Restrict updates" and "Restrict deletions", no bypass, so creation stays
  open to the GitHub App.
- the organization variables `PUB_<TOOL>` of octolab, one per tool, open to
  this repository: the gate of skills-action from v0.3.0 (see
  [Adding a tool](#adding-a-tool)); `vars` shows the workflows only those
  open to this repository;
- the repository variable `HUB_PROVENANCE`: `on` turns the provenance check
  on, anything else leaves it off; set it once every published tool passes
  it (see [A red provenance check](#a-red-provenance-check));
- the repository variable `HUB_MAINTAINERS`, optional: the commit emails of
  the maintainers, comma-separated; set, only their commits pass the
  provenance check without the trailers of a publication;
- the repository variable `HUB_PROVENANCE_SINCE`: the sha of main when the
  provenance check was switched on; it and its ancestors are accepted
  history. The owner sets it together with `HUB_PROVENANCE`.
