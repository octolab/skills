# Agent guide

This repository is a catalog of agent skills for OctoLab tools. The tools'
release workflows fill it through
[octomation/skills-action](https://github.com/octomation/skills-action), and
each publication rebuilds its site, <https://skills.octolab.org/>. It is a
showcase of type `skills` of [Hugs](https://github.com/octolab/hugs): its
records follow contract 1 of Hugs, and Hugs builds its site. It holds data,
the history of versions, the inventory of the marketplace and its own
workflows; the publisher, the checks of the records against the inventory
and `describe` live in the action, the check of the contract and the pages
in Hugs. It is one of the OctoLab showcases, next to octolab/homebrew-tap,
octolab/install, octolab/vanity and octolab/changelog. It reads none of them:
a card names the tool's other channels as links, and Hugs finds their sites
in the lock of the family it carries. Read this before changing anything.

## What is generated and what is not

| Path | Written by | Edit by hand |
| --- | --- | --- |
| `hugs.json` | maintainers | yes: the showcase, see [Layout](#layout); `bundles` only with its build, see [Bundles](#bundles) |
| `ownership.yml` | `publish`, at the first publication of a name; maintainers | yes: reserve, move or free a name, see [Names](#names) |
| `plugins/<tool>/` | `publish` of the tool's release | never, except [removing a tool](#removing-a-tool); a published skill is frozen |
| `catalog/<tool>/index.json`, `catalog/<tool>/thumb.png` | `publish`, or once `describe` of the initial filling | never, except [removing a tool](#removing-a-tool) |
| `history/<tool>/<tag>.json` | `publish`, or once the initial filling | never, except [removing a tool](#removing-a-tool) |
| `plugins/<tool>/.antigravity-plugin/plugin.json`, `plugins/<tool>/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` | `publish` (`describe` does not write them) | never, except [removing a tool](#removing-a-tool) |
| `plugins/<bundle>/` and its entry of `.claude-plugin/marketplace.json` | `hugs bundle`: `cd.bundles.yml`, or a maintainer with a change of `bundles` | never, see [Bundles](#bundles) |
| `README.md`, `AGENTS.md`, `.github/` | maintainers | yes |

What a person reads about a tool, its title, description, theme, site and
picture, comes from the tool's repository: its description, topics, homepage,
the README and `docs/public/thumb.png`, as the block `hub:presentation` of the
tool's AGENTS.md describes them. The site shows what the record holds and
never derives or corrects it.

## Promises and trade-offs

1. The catalog does not follow the tools' repositories to bring its records
   up to date itself: a new description, topics, site, an archived
   repository, a rename or an edited release text do not reach it by
   themselves. A tool brings them by publishing again: its next release, or
   the `Hubs` workflow (`cd.hub.yml`) of its repository run by hand, which
   publishes the latest stable tag again without a new release.
2. A link to another channel (Homebrew, the install script, the Go module,
   the release announcement) is what the publisher declared when it
   published. It may differ from that channel: a publication there failed
   while this one passed, or the tool was revoked there. That is allowed; a
   publication again fixes it.
3. No link to a channel, no block of it on the page; a link to a showcase
   that is not in the lock of the family is not shown either. A missing link
   is never an error: not of the record, not of the build, not of the
   publication.
4. A revoked tool leaves the catalog; what was already installed is revoked
   by the means of its channel (see [Removing a tool](#removing-a-tool)).
5. The token of the App in the publishing step of a tool is issued without
   `permission-*` and gets every right of the App's installation: it needs
   them to read `PUB_SKILLS`. The owner accepted the risk: everything is in
   the owner's own perimeter.

## Layout

```text
hugs.json                           the showcase: contract 1, type skills, its site and its marketplace "octolab"
catalog/<tool>/index.json           the card of a tool (#SkillsRecord of Hugs): published by its release or derived by describe
catalog/<tool>/thumb.png            the picture a card names
history/<tool>/<tag>.json           one file per version the catalog listed (#SkillsVersion): day, slogan, release note, skills, the showcase tag
.claude-plugin/marketplace.json     catalog "octolab" for Claude Code, Codex and the skills CLI
plugins/<tool>/
  .antigravity-plugin/plugin.json   native descriptor for direct GitHub installation
  .claude-plugin/plugin.json        same descriptor, version = the tool release
  provenance.json                   source repository, tag, commit, digest of every skill
  skills/<main>/                    exact copy of the first skill on the tool's card at the release tag
  skills/<name>/                    exact copy of each extra skill the release published
plugins/<bundle>/                   a bundle hugs.json declares, built by Hugs: no provenance.json, card, history or tag
  .antigravity-plugin/plugin.json   native descriptor, no version
  .claude-plugin/plugin.json        same descriptor, no version
  bundle.json                       the builder, and for every skill its source and the digests of the source and the copy
  README.md                         how to install it, what it holds and why it has an index and no version
  skills/<name>/                    copy of a published skill, renamed only in the name of its SKILL.md
  skills/<bundle>/SKILL.md          the index: what the bundle holds
.github/workflows/
  ci.yml                            Continuous integration: the pins, hugs.json, the bundles, vet, discovery, claude plugin validate, install with Claude Code and Codex
  ci.install.yml                    Continuous integration (install): install a published tag, and the bundles of main, through every channel
  cd.bundles.yml                    Bundles delivery: build the bundles again after a publication and commit them
  cd.docs.yml                       Documentation delivery: vet, check and build of Hugs, the Pages checks, deploy, smoke test, notify
  doctor.yml                        Repository doctor, daily: Pages against settings.json, smoke test
  cleanup.runs.yml                  Workflow runs cleanup, monthly
.github/actions/notify/             the Slack notification of a run
.github/scripts/
  pages.mjs                         the Pages checks, the check of a build against its manifest and the smoke test of the deployed site
  antigravity.mjs                   native validation and isolated installation checks
  commit.mjs                        the commit of the bundles cd.bundles.yml built, held to the folders of the bundles
```

`hugs.json` is the showcase as Hugs and skills-action read it:
`{"schema": 1, "type": "skills", "site": "https://skills.octolab.org",
"marketplace": "octolab", "bundles": {…}}`, `bundles` optional (see
[Bundles](#bundles)). `schema` is the contract the showcase accepts:
`publish` of an action of a later contract refuses to write here until
`hugs.json` accepts that contract, with the workflows pinning a Hugs that
knows it. `site` is the origin of every page and
must be the domain of `.github/settings.json`; `marketplace` is the name in
the commands of the site, the `name` of `.claude-plugin/marketplace.json`.
Continuous integration checks both. The repository is not written there:
Hugs is given it (`github.repository` in the action, `--repository` on the
command line).

Hugs uses the first skill on the card as the main skill. The tool name
identifies the plugin and its version tags. Before publishing a main skill
with a different name, upgrade the catalog's skills-action checks to a
release that supports ordered skills.

Agents show plugin skills as `<plugin>:<skill>`, e.g.
`maintainer:review`. A plugin name belongs to one repository, the one its
line of `ownership.yml` gives (see [Names](#names)): `publish` refuses a
plugin name held by another repository. That is a rule of this catalog, not
of the admission. A skill name is unique inside its plugin and may repeat
in another plugin. Select the plugin by its direct GitHub URL in
Antigravity or by its marketplace name in Codex and Claude Code.

For CLI installs, use
`octolab/skills/plugins/<tool>` or `octolab/skills/plugins/<tool>#<tool>--vX.Y.Z`.
An install from the catalog root takes only the first match for each name.
`discovery` names such a pair in a notice.

Antigravity reads `.antigravity-plugin/plugin.json` and loads the same
`skills/` tree. There is no Antigravity marketplace to maintain here.
Claude Code and Codex read the same `.claude-plugin/` manifests. The skills CLI
follows the catalog's local `./plugins/<tool>` entries; keep every entry
local. Don't add a `bin/` or `CLAUDE.md` to a plugin root, or `SKILL.md` files
anywhere outside `plugins/`, a local build of the site included: the skills
CLI would discover them.

## Contracts

The contract of the cards and the files of versions is contract 1 of Hugs,
the package `schema/` of octolab/hugs, of which skills-action keeps a copy.
The format of `provenance.json`, `plugin.json`, the entries of
`marketplace.json`, the admission and the commands of the action is the
action's: its `schema/inventory.cue` and the documentation of skills-action
(https://skills-action.octolab.org/) at the version the workflows pin. What
a maintainer of this catalog relies on:

- **Skill.** `SKILL.md` uses only Agent Skills fields; `metadata` has
  `version` (the tool release without `v`), `tool`, `tool-version-range`
  (space-separated comparators that include `version`, up to the next
  breaking release), and since v0.3.0 `summary` and `platforms`.
- **Digest.** `octolab-skill-sha256-v1`: for every file of the skill folder, in
  bytewise order of its UTF-8 POSIX relative path, sha256 takes the path, NUL,
  the decimal byte length, NUL and the bytes. `vet` hashes every folder
  against `provenance.json`.
- **Card.** `catalog/<tool>/index.json`, `#SkillsRecord`: `schema: 1`,
  `type: "skills"`, the project and its release, `written_by` (the action
  and its version that wrote it), the skills with their summaries and
  platforms, the range of the binary, `surface`, `guide`, `digest` (the
  digest of the main skill in `provenance.json`), `thumb` (the file name of
  its picture or `null`) and `neighbors`: a link per other channel of the
  release, each naming its type, the repository of its showcase, the name of
  the project there, its tag and the facts of that channel. Facts only: no
  address and no command, of its own or of a neighbour. Profile
  `published`: written by `publish` of the tool's release, `tag` and `sha`
  equal to `provenance.json`. Profile `derived`: written whole by
  `describe` for a tool once, at the initial filling of the catalog, for a
  tool whose release did not write one, from the repository of its
  artifact. A publication replaces it with a `published` one.
- **Version.** `history/<tool>/<tag>.json`, `#SkillsVersion`, one per version
  the catalog listed: its day in the catalog (`listed_at`), release, slogan,
  release note, skills, the range of the binary and `ref`, the showcase tag
  `<tool>--vX.Y.Z` the action set for it, or `null`. `publish` writes the
  file of its version in the commit of the card; a publication of an older
  tag writes or fixes only that file.
- **Tags.** `<tool>--v<version>` points at the commit that published that
  version. Tags are never moved or deleted: the action never does it, and the
  ruleset "release tags" refuses it to everyone, admins included.

A card or file of the contract before (with `link` or `publisher`) is
refused by `vet`, and the check of Hugs refuses it too, as it refuses a
`hub.json` or `catalog.json` at the root: such data comes from a publisher
pinned to a skills-action of the contract before, and the tool publishes
again with the action of contract 1.

## Publishing

A tool's release workflow calls skills-action after its GitHub release
exists; the action's skill
[`skills/skills-action`](https://github.com/octomation/skills-action/tree/main/skills/skills-action)
connects a tool, naming `octolab/skills` as the showcase, and the action's
README describes the inputs. Each publication is one commit
`chore(<tool>): publish vX.Y.Z` with the trailer
`Published-by: octomation/skills-action@vX.Y.Z`, writing `plugins/<tool>/`,
the card and its picture, the file of its version, `plugin.json` and the
tool's entry of `marketplace.json`, and the tag `<tool>--vX.Y.Z` on it.
Before it writes, `publish` reads `hugs.json` and refuses a showcase of
another type or of an older contract.

## Names

`ownership.yml` at the root holds the plugin names of the catalog, the idea
of GitHub's `CODEOWNERS` in a form of its own: one line per name,
`<name>: {"<repository id>": "owner/repo"}`, sorted bytewise by name,
nothing else (no comments, blank lines or indentation), LF and a final
newline. The id decides; `owner/repo` is for people, and `publish` writes it
again when the repository is renamed. One repository may hold several
names.

- The first publication of a name claims it: `publish` adds its line in the
  same commit as the record. It refuses a name whose line gives another
  repository, and a name without a line whose records name another one.
- A maintainer reserves a name by adding its line by hand, for a repository
  that has not published yet. This replaces reserving a name in
  `PUB_SKILLS`, which holds no names.
- Only removing the line frees a name, a maintainer's commit of its own;
  removing a tool does not (see [Removing a tool](#removing-a-tool)).
- A record without its line fails the check: `vet` refuses a plugin name
  with records (its card, its files of versions, its plugin) and no line,
  and a card or a file of a version whose `repository_id` is not the id of
  its line. A line without records is a reservation.
- `PUB_SKILLS` never reads the file, and no workflow of the catalog writes
  it.

Who may publish: the organization variable `PUB_SKILLS` of octolab, open to
this repository, the register of publishers `{"<repository id>": "owner/repo"}`.
Being a key is the admission, once per repository, whatever plugin and
skills it publishes; `owner/repo` is only for reading, and a renamed
repository stays admitted by its id. `publish` refuses a repository whose id
is not a key and names the command that admits it. The variable holds no
names and decides nothing else. The owner of the organization sets it; an
agent prints the command and runs it only with the owner's OK.

## What the catalog checks, and what Hugs does

The catalog checks its own inventory, with the commands of skills-action at
the version the workflows pin, and its own deployment:

- `vet`: every card and file of a version against the contract and against
  the plugins: `provenance.json`, the digest of every skill folder, the
  `<tool>--v*` tags, `plugin.json` and `marketplace.json`; and
  `ownership.yml` against the records (see [Names](#names));
- `discovery`: what the skills CLI finds against what the catalog
  publishes; `claude plugin validate`, and installing every plugin with
  Claude Code and Codex;
- `hugs.json` against the domain of the Pages and the name of the
  marketplace; the pins of the workflows;
- the bundles against what `hugs bundle` builds (see [Bundles](#bundles));
- `.github/scripts/pages.mjs`: the Pages settings, the folder of the build
  against its manifest with every card at its version, and after the
  deployment every file of the site against the manifest. Hugs draws cards
  only. Strict `vet` rejects a published plugin without a card before the
  build. The standalone `built` check also names it in a warning.

Hugs, taken as the action `octolab/hugs` by the commit of its release, does
the rest:

- `bundle`: builds the bundles of `hugs.json` (see [Bundles](#bundles)), or
  with `--mode check` fails when they are not what it builds;

- `check`: `hugs.json`, the layout, every card and file of a version against
  contract 1, the pictures the cards name, a card at its tag against the
  file of that version, and nothing of the contract before;
- `build`: the index with its twins (`index.md`, `index.json`), the feed and
  `llms.txt`, and the page of every card at `catalog/<tool>/` with its twins
  and its versions. The commands on the pages are composed by the rule of
  the type: `claude`, `codex` and the skills CLI from the marketplace of
  `hugs.json`, the same at the showcase tag of a version, and the binary
  when the card says the tool embeds its skills. The other channels of a
  tool, with their commands, come from `neighbors` of its card and the
  sites of the lock of the family; a neighbour whose showcase is not in the
  lock is not shown. `--manifest` writes the SHA-256 of every file by its
  address on the site.

## Building the site

Documentation delivery (`cd.docs.yml`) builds on a publication (a push to
`main` under `plugins/`, `catalog/` or `history/`; skills-action commits
with the token of the App, and that push starts workflows), on a change of
`hugs.json` or of the workflow, and by hand. First `vet` of skills-action
checks what the catalog holds, in a job of its own with a read-only token;
then the tests of the Pages checks, `check` of Hugs and, on `main`, the
Pages domain and settings against `.github/settings.json`; then `build` of
Hugs into `_site` with its manifest, and the folder against the manifest. A
refusal stops the run and the site keeps its last good deployment. On `main`
it deploys the site, smoke-tests it against the manifest and notifies; the
smoke test runs in a job of its own. Every run builds the commit of its
event, the one deploy-pages records. As the last step before the deploy, in
the deploy job, the guard of Hugs (`command: guard`) runs, so a re-run of an
old run's deploy job runs it again: it refuses a commit other than the one
of the event, one not on `main`, one behind the live site (the last
successful `github-pages` deployment) or diverged from it unless it is the
head of `main` (a rewound or rewritten `main` deploys with a warning), and
any build once a successful deployment was created after its run started. It
holds while the runs of `main` take turns in one concurrency group that
cancels nothing and keeps up to 100 runs waiting (`queue: max`). A run made
before the guard can still be re-run with its own workflow file for 30 days.
This repository keeps no copy of it. It also holds the build to every newer
deployment that may have gone live, and refuses an artifact of an earlier
attempt (re-run all jobs); the full rules and the way out are in
octolab/hugs, `hub/README.md`. The build reads only the files of the catalog
and the lock Hugs carries: no index of another showcase, no git tag, no API;
it downloads only the `cue` Hugs pins. Nothing runs on a schedule but
Repository doctor, the checks and the cleanup of old runs; nothing refreshes
the records between publications.

Locally, with a checkout of octolab/hugs at the commit `cd.docs.yml` pins
and Node 22 or later:

```sh
HUGS=<path to octolab/hugs>   # a checkout at the commit cd.docs.yml pins
node "$HUGS/hub/hugs.mjs" check --root . --repository octolab/skills
node "$HUGS/hub/hugs.mjs" build --root . --repository octolab/skills --out _site --manifest _site.manifest.json
node .github/scripts/pages.mjs built _site _site.manifest.json
node "$HUGS/hub/serve.mjs" --dir _site   # on a free loopback port, as GitHub Pages serves it
```

`_site/` and `_site.manifest.json` are ignored by git.

**The initial filling, once.** `describe` of skills-action is not a
workflow of this catalog. It runs once, locally, when the catalog is
prepared: it writes a `derived` card and the history of every tool that has
none, with the links of the other channels for `neighbors`, and the result
is committed as an ordinary change of the catalog. How to run it: the page
"Describe a showcase, once" of the documentation of skills-action
(https://skills-action.octolab.org/describe/).

## Adding a tool

Nothing in this repository changes for a new tool: its first publication
with the skills-action of contract 1 brings its plugin and its card, and the
site shows it.

1. The owner admits the tool's repository in `PUB_SKILLS` (the command comes
   with the refusal of `publish`, or from the action's skill). The plugin
   name needs nothing: its first publication claims it in `ownership.yml`;
   to reserve it before, a maintainer adds its line.
2. In the tool's repository, the action's skill sets up the release workflow
   and the block `hub:presentation`.
3. Release the tool; check that Continuous integration, Continuous
   integration (install) and Documentation delivery pass and that the tool
   is on <https://skills.octolab.org/>.

A tool whose repository adds an extra skill needs nothing from the owner:
the repository is admitted already.

## Removing a tool

Only the owner removes a tool; no publication brings it, and no workflow does it. The
owner asks an agent to run `revoke` of the action's skill with the tool and
the reason, under the owner's `gh`. One commit here removes `plugins/<tool>/`, `catalog/<tool>/`, `history/<tool>/` and the
tool's entry of `.claude-plugin/marketplace.json`, checks the working copy
with `vet` and names what was revoked and why. Run again, it finishes an
interrupted run. The repository stays admitted in `PUB_SKILLS`: removing
its key is the owner's separate decision and stops every plugin of that
repository, and `revoke` prints the command without running it. The line
of the tool in `ownership.yml` stays, and the name stays held by its
repository: only removing the line frees it, a commit of its own. Its
`<tool>--v*` tags stay, so an agent pinned to a tag
still installs it; an installed plugin stays until its user removes it.
What the other catalogs say about the tool stays until their next
publication.

A tool whose skill a bundle holds leaves the bundle first: remove the skill
from `bundles` and commit the rebuilt bundle, then revoke the tool (see
[Bundles](#bundles)).

## Bundles

A bundle is a plugin of this catalog that no tool publishes: `hugs.json`
declares it, and Hugs builds it from the skills the tools published, so that
one install brings the skills of several tools. The tools know nothing of
it.

```json
"bundles": {"<bundle>": {"description": "<one line>", "skills": {"<name>": "<plugin>:<skill>"}}}
```

- `<name>` is the name of the skill in the bundle, `<bundle>:<name>` in the
  agents, and may be the name of its source. A bundle and each of its skills
  are named as a skill, and no skill takes the name of its bundle: that is
  its index, `skills/<bundle>/SKILL.md`, which only tells what the bundle
  holds. A renamed copy differs from its source only in the value of `name`
  in its `SKILL.md`.
- `plugins/<bundle>/` has no `provenance.json`, card, file of a version or
  tag, and its `plugin.json` and entry of `marketplace.json` no `version`:
  Claude Code takes the commit of the catalog for its version, Codex
  installs it as `local`. `bundle.json` names its builder,
  `octolab/hugs@vX.Y.Z`, and for every skill its source and the digests of
  the source and the copy. The entries of the bundles stand after those of
  the tools: of two skills of one name the skills CLI installs the first.
  The site does not show the bundles.
- The name of a bundle holds its line in `ownership.yml` for this
  repository, as a tool's name does, so that no tool takes it (see
  [Names](#names)).
- Who writes what: maintainers write `bundles`; only `hugs bundle` writes
  `plugins/<bundle>/` and its entry of the marketplace. After a publication
  `cd.bundles.yml` builds the bundles again and commits what changed (see
  [Building the bundles](#building-the-bundles)); a publication of the same
  tag again changes nothing. `vet` checks a declared folder as a bundle: its
  files, its copies against `bundle.json`, and, with a warning, a source
  published since the build.
- Any edit of `bundles` is committed together with what a local
  `hugs bundle --mode write` writes, run from a checkout of the Hugs tag the
  workflows pin, not of its `main`:

  ```sh
  HUGS=<path to octolab/hugs>   # a checkout at the tag the workflows pin
  node "$HUGS/hub/hugs.mjs" bundle --root . --repository octolab/skills --mode write
  node "$HUGS/hub/hugs.mjs" bundle --root . --repository octolab/skills --mode check
  ```

  A declaration without its build fails before `cd.bundles.yml` could build
  it: `vet` refuses a declared bundle without its folder, and a folder of a
  bundle no longer declared is a plugin without `provenance.json`.
- A skill leaves a bundle before its tool is revoked: first remove it from
  `bundles` and commit the rebuilt bundle, then `revoke`. Revoke only with
  the skill of skills-action v0.4.2 or later: an older `vet` refuses a
  catalog with a bundle. If `revoke` came first, `vet` warns, `hugs bundle`
  refuses and the bundle keeps its last copy, and `cd.bundles.yml` stays red
  until `bundles` drops the skill. A skill its tool no longer publishes
  stays in the bundle as the copy built before, with a warning, until
  `bundles` drops it.
- Rollback of a bundle: one commit that removes it from `bundles` with what
  `hugs bundle --mode write` then writes, its folder and its entry removed;
  removing the declaration alone fails, as above. Rollback of the
  mechanism: first every bundle so, then `cd.bundles.yml`, the steps of the
  bundles in `ci.yml` and `ci.install.yml` and the lines of the bundles in
  `ownership.yml`; the pins may stay. The tools and their plugins take part
  in neither.

### Building the bundles

Bundles delivery (`cd.bundles.yml`) runs on a push to `main` that touches
`plugins/`, `hugs.json`, `.claude-plugin/marketplace.json` (its header gives
the author of a bundle), `.github/scripts/commit.mjs` or itself, and by
hand; its runs take turns. The job build, with a read-only token, checks out
the head of `main`, runs `command: bundle` of Hugs and ends when nothing
changed. Otherwise it runs `vet`, validates and installs with Antigravity,
runs `claude plugin validate` and installs the changed bundles with Codex.
It then leaves the plan of the commit (its base,
the builder, the bundles, the files added and deleted) as an artifact. The
job commit, with `contents: write` and `actions: write`, runs no code but
`.github/scripts/commit.mjs` of the base. It refuses a path outside
`plugins/<bundle>/` of a bundle `hugs.json` declares at the base or of a
folder the base holds as a bundle (`bundle.json` and no `provenance.json`),
and `.claude-plugin/marketplace.json`; it commits
`chore(<bundle>): build with octolab/hugs@vX.Y.Z` with `createCommitOnBranch`,
which GitHub signs, only while `main` is still the base. When `main` moved
on, it dispatches the workflow again with the next `attempt`, and refuses
after the fifth. A commit made with the token of the workflow starts no push
workflow: the job dispatches Continuous integration with `ref` and
Continuous integration (install) with `only: bundles` and `ref`, the commit
it made. If the commit landed and a dispatch failed, dispatch them by hand
with the commit the run names: `gh workflow run ci.yml -f ref=<sha>` and
`gh workflow run ci.install.yml -f only=bundles -f ref=<sha>`.

## Native Antigravity plugins

On `main` the shared reader requires matching Antigravity and Claude Code
manifests for every plugin, including the versionless Hugs bundle. To
update a plugin, reinstall it from its GitHub directory. Historical tags
keep the manifests they shipped with.

### Migration order for a legacy showcase

1. Publish the shorter changelog-action skill first. The old standalone
   and bundled copies exceed the 24,000-byte UTF-8 body limit in agy 1.6.5.
   Release Hugs v0.4.0 with the current publisher. Keep the current
   bundle writer until the compatible reader is in place.
2. Before the first dual publication, pin the reviewed skills-action
   v0.7.0 release commit in `.github/actions/reader/action.yml`, `ci.yml`
   and `ci.install.yml` together. Keep `mode: transition`. Confirm the shared
   reader passes before tagging skills-action, whose own release publishes
   the first dual plugin. Only legacy writers may omit the native
   descriptor. A broken or divergent descriptor always fails.
3. Pin Hugs v0.4.0 in every workflow using its signed release commit.
   Regenerate the bundles with that version (see [Building the
   bundles](#building-the-bundles)) and check the resulting inventory in
   the same change. Each plugin shares one skill tree and two equal
   manifests. Bundles stay versionless.
4. Upgrade the publishers to the new skills-action and rerun their
   `cd.hub.yml` for the current tags. This fills in the descriptor on
   `main` and preserves frozen skill bytes, provenance and original tags.
   Check a fresh release tag with both manifests and the historical
   `hugs-it--v0.3.1` through conversion. Once all current entries pass
   `vet . --mode strict`, switch the shared reader to `mode: strict`.
   Confirm Continuous integration and Documentation delivery both pass.
   If a check fails, fix the publication or the bundle at its source.
   Never move a tag or edit a published copy by hand.

## The transition to contract 1

The records of the catalog were moved to contract 1 once, in place: the
cards and the files of versions lost their addresses and commands, the
neighbours became links to their showcases, `hub.json` and `catalog.json`
gave way to `hugs.json`, and the site build of the catalog gave way to
Hugs. The cards of indexit, maintainer and reminders are now `published`.
The reader runs in strict mode. The owner can remove the generation 1
variables
`HUB_PROVENANCE*` and `HUB_MAINTAINERS` of this repository.

A tool whose workflow still pins a skills-action of the contract before
writes the form before: `vet` and the check of Hugs refuse it, and the site
stays at its last deployment until the tool publishes again with the action
of contract 1.

## Checks

Continuous integration (`ci.yml`) runs on every push and pull request:

- that every `uses:` of the workflows and of `.github/actions` is pinned as
  `@<sha> # vX.Y.Z`, and that the workflows pin exactly one version of
  skills-action and one of octolab/hugs. Dependabot moves the pins, with
  their version comments;
- that the host of `site` of `hugs.json` is `pages.cname` of
  `.github/settings.json`, the domain the Pages serve, and that its
  `marketplace` is the `name` of `.claude-plugin/marketplace.json`;
- `vet` of skills-action in strict mode. Documentation
  delivery runs the same `vet` before it builds;
- `discovery` of skills-action on the list the skills CLI builds for this
  checkout (`resolveSource` of the pinned skills CLI): every published skill
  found where the catalog publishes it, and nothing else;
- the bundles: `command: bundle` of Hugs in the mode check, which refuses a
  bundle that is not what Hugs builds from its sources. A publication always
  comes before `cd.bundles.yml` builds the bundles again, so on a push it
  only leaves a notice; a pull request, a dispatch and the schedule fail;
- Antigravity CLI pinned by version and archive SHA-512 in
  `.github/actions/antigravity/action.yml`. Run `agy plugin validate
  --strict` for native releases. For a bundle, `validate --json` permits
  only the warning that the marketplace cannot list a versionless plugin.
  Install all plugins in an empty profile, change each temporary source,
  reinstall, compare skill names and bytes again, then uninstall everything.
  Run locally with `node .github/scripts/antigravity.mjs local`.
- `claude plugin validate` of the marketplace and of every plugin;
- installing every plugin from the working tree with Claude Code and Codex,
  a bundle at the version `local`.

Dispatched with `ref`, as `cd.bundles.yml` dispatches it, it checks that
commit instead of the head.

Locally, the same check of the records: `npx --yes
github:octomation/skills-action#<the sha .github/actions/reader/action.yml pins> vet . --mode
strict` (needs `cue` v0.18 in `PATH`); the check of the contract:
`node "$HUGS/hub/hugs.mjs" check --root . --repository octolab/skills`
([Building the site](#building-the-site)). The tests of the Pages checks:
`node --test --test-concurrency=1 .github/scripts/*.test.mjs`.

Continuous integration (install) (`ci.install.yml`) installs a published
tag from GitHub through every channel and compares every skill that
`inspect` reads from the tag with the tool's release: each new tag, weekly
and on a change of the workflow or its Antigravity checker. The default
matrix includes the old `hugs-it--v0.3.1` tag. Fetch the checker at the
workflow revision so the old tag needs no change. Antigravity installs
from each plugin's GitHub URL and must report `source: antigravity` when
both manifests are present. The card job builds the site with Hugs and
runs the Antigravity, Codex and Claude Code commands twice. It keeps both
`maintainer:cli` and `reminders:cli` installed together in Antigravity.
The skills CLI installs a tool by the path of its plugin,
`octolab/skills/plugins/<tool>#<tag>`: by the bare repository it would take
a copy in a bundle for a skill of the same name. The job of the bundles
installs every bundle of `hugs.json` from one commit of `main`, the input
`ref` or the head, with Antigravity, Codex (`--ref`), the skills CLI
(`octolab/skills/plugins/<bundle>#<ref> --skill '*'`) and Claude Code, and
compares every skill with the folder of the bundle. Antigravity accepts a
branch or tag in the URL. It and Claude Code install the current branch
head, so when `main` has moved past `ref`, their checks end with a notice.
`only: bundles` runs this job alone. A tag skips it.

Repository doctor (`doctor.yml`) runs daily: it compares the Pages settings
with `.github/settings.json`, and Settings → Actions with its
`actions.sha_pinning_required`, printing the `gh api` command that aligns
them; the built-in `github.token` cannot read that setting, so the daily run
notes it and `node .github/scripts/pages.mjs doctor` checks it locally with
gh signed in as an admin. It smoke-tests the live site for the index and
the page of every card at its version. GitHub silences it after 60 days
without activity in the repository; a manual `gh workflow run doctor.yml`
shows the silence. A red doctor the morning after a release means the site
did not deploy it: read the failed Documentation delivery run.

Workflow runs cleanup (`cleanup.runs.yml`) deletes the completed runs of
every workflow monthly, or of one workflow by hand. Documentation delivery
and the cleanup notify Slack through `.github/actions/notify` when the
secret `SLACK_WEBHOOK` is set.

Upgrading an installed Codex plugin still needs manual testing.
Codex accepts only git hosts for upgradable catalogs, so this needs
two real releases. It was checked by hand with maintainer releases up to
v0.6.2; check it again when a channel changes how it upgrades plugins.

## Change the domain

The domain is `pages.cname` of `.github/settings.json`, and `site` of
`hugs.json` is the origin Hugs builds every page for. Change together:
Settings → Pages → Custom domain, `pages.cname` and `site`; Continuous
integration refuses a `site` that differs from `pages.cname`, and "Check
the Pages domain" of Documentation delivery a Pages domain that differs
from either. Then rebuild with `gh workflow run cd.docs.yml -f
reason="domain"`. The other showcases learn the new address from the lock
of the family in Hugs, with its next release: no card changes.

## Repository settings

No app applies settings from a file. Configure by hand:

- no required reviews on `main`, so a publication can commit;
- Settings → Actions → require actions to be pinned to a full-length commit
  SHA, as `actions.sha_pinning_required` in `.github/settings.json`
  declares; turn it on once the pinned workflows are on `main`;
- Settings → Actions → Workflow permissions: read-only, and workflows
  cannot approve pull requests;
- the branch ruleset "main" for `main`: active, rules "Restrict deletions",
  "Block force pushes", "Require linear history" and "Require signed commits",
  bypass the repository admin role, always, so the maintainer can reword a
  pushed commit or fix anything by hand;
- Settings → Pages: Source **GitHub Actions**, custom domain
  `skills.octolab.org` with Enforce HTTPS, as `pages` in
  `.github/settings.json` declares; the `github-pages` environment deploys
  from `main` only. Until the domain in Settings matches and Enforce HTTPS is
  on, Documentation delivery on main stops at "Check the Pages domain" or
  "Check the Pages settings";
- the tag ruleset "release tags" for `refs/tags/*--v*`: active, rules
  "Restrict updates" and "Restrict deletions", bypass the repository admin
  role, always, so creation stays open to the publications and only the
  maintainer can move or delete a tag;
- the organization variable `PUB_SKILLS` of octolab, open to this repository:
  the admission (see [Publishing](#publishing)); no workflow of this catalog
  reads it.
