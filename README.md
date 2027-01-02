# 📚 Skills

OctoLab's catalog of [agent skills](https://agentskills.io) that teach coding
agents — Antigravity, Codex, Claude Code and others — to use OctoLab command-line tools.
<!-- 📚 Skills to use OctoLab products. -->

Browse what the catalog holds, with a card and a link to the site of every
tool, at **<https://skills.octolab.org/>**.

Each skill ships with its tool: it lives in the tool's repository, is released
with the binary, and the tool's release workflow copies it here, the same way
[octolab/homebrew-tap](https://github.com/octolab/homebrew-tap) receives the
binaries. A skill teaches an agent how to use a tool; install the tool itself
separately.

## 🧩 Installation

With [Antigravity](https://antigravity.google/docs/plugins/), install a
plugin directly from GitHub. These commands install Maintainer and show
its skills.

```sh
agy plugin install https://github.com/octolab/skills/tree/main/plugins/maintainer
agy plugin list --json
```

Run the same install command again to update. Remove the plugin with
`agy plugin uninstall maintainer`. The plugin path selects the right
`cli` skill even when both Maintainer and Reminders are installed.

| Agent | Register | Install a skill | Update |
|:------|:---------|:----------------|:-------|
| Antigravity | — | `agy plugin install https://github.com/octolab/skills/tree/main/plugins/<tool>` | Repeat the install command |
| Codex | `codex plugin marketplace add octolab/skills` | `codex plugin add <tool>@octolab` | `codex plugin marketplace upgrade octolab` |
| Claude Code | `claude plugin marketplace add octolab/skills` | `claude plugin install <tool>@octolab` | `claude plugin update <tool>@octolab` |
| Any agent, via [skills.sh](https://skills.sh/) | — | `npx skills add octolab/skills/plugins/<tool> --skill <skill>` | `npx skills update` |

A plugin is named after its tool. The first skill on its card is the main
skill. Claude Code and Codex install the whole plugin and show its skills
as `<plugin>:<skill>`, for example `maintainer:review`.

The skills CLI installs by skill name. Select the plugin directory to
choose between skills with the same name. To install all skills in one
plugin, run `npx skills add octolab/skills/plugins/<tool> --skill '*'`.
Add `-a claude-code -a codex` to choose agents and `-g` to install for your
user instead of the current project.

To include the whole catalog and its bundles, run
`npx skills add octolab/skills --skill '*'`. When names repeat, the CLI
takes the first match.

### Versions and compatibility

A skill's version is the version of the tool it was written for, and it states
which binaries it supports in `metadata.tool-version-range`: up to the next
breaking release, which before 1.0 is the next minor version. A skill always
starts by checking the installed binary with `<tool> version`.

`main` holds the latest release of every skill, so updating a skill can move
it past what an older binary supports; the skill then tells the agent to use
the copy embedded in the binary instead. Codex upgrades registered catalogs
when a session starts; Claude Code does so only if you turn on auto-update.

A catalog tag `<tool>--v<version>` pins the plugin at its original
publication. Older tags can show `source: claude-code` in Antigravity
because the CLI converts the old manifest. You do not need Claude Code.
For a pinned plugin or an individual skill, substitute the version you need.

```bash
agy plugin install 'https://github.com/octolab/skills/tree/<tool>--vX.Y.Z/plugins/<tool>'
npx skills add 'octolab/skills/plugins/<tool>#<tool>--vX.Y.Z' --skill <skill>
```

Registering the catalog at a tag pins the whole catalog, every tool included:
`claude plugin marketplace add 'octolab/skills#<tool>--vX.Y.Z'` or
`codex plugin marketplace add octolab/skills --ref <tool>--vX.Y.Z`. Codex
refuses to change the ref of a catalog that is already registered: run
`codex plugin marketplace remove octolab` first.

A tool that embeds its skills may offer an offline installer. Check
`<tool> skill install --help` for supported agents. If the binary does
not list your agent, install the plugin from GitHub.

Use one channel per agent. Two copies of a skill — say, a plugin and an
installed copy — both load, and an outdated one can mislead the agent.

### Bundles

A bundle is a plugin that gathers the skills of several tools under one
name. The catalog builds it from what the tools published here, and builds
it again after each of their publications; the tools know nothing of it.
Install the whole Hugs family with one of these commands.

```bash
agy plugin install https://github.com/octolab/skills/tree/main/plugins/hugs
codex plugin add hugs@octolab
claude plugin install hugs@octolab
npx skills add octolab/skills/plugins/hugs --skill '*'
```

A bundle has no version or tag. Reinstall it in Antigravity to get the
current skills and the generated `hugs` index. Codex installs the bundle
as `local` and Claude Code takes the catalog commit as its version. Use
their catalog update commands above. The skills CLI needs another
`add` to pick up new skills in a bundle. The `README.md` of the
bundle's folder tells what it holds and how its skills are named. The
bundles are those `hugs.json` declares:

| Bundle | What it holds |
|:-------|:--------------|
| [`hugs`](plugins/hugs/README.md) | the skills of the Hugs family: connect a project to the showcases and channels of the family (`hugs:install`, `hugs:brew`, `hugs:vanity`, `hugs:skills`, `hugs:changelog`) and run the family itself (`hugs:it`) |

## 📦 What the catalog holds

Every tool, its skills, its version and how to install it are on
**<https://skills.octolab.org/>**, with a page per tool, each also as
Markdown and JSON for agents. [Hugs](https://github.com/octolab/hugs) builds
the site from what the tools publish here: the card of each tool in
`catalog/<tool>/`, a file per version in `history/<tool>/` and `hugs.json`,
which names the site and the marketplace; nothing in this README lists them
by hand. The page of a tool lists the versions the catalog published and the
commands that keep an agent on its current one.

## 🚪 How a tool gets in

A tool publishes its skills with its release, through
[octomation/skills-action](https://github.com/octomation/skills-action). To
connect a tool, give your agent the action's skill,
[`skills/skills-action`](https://github.com/octomation/skills-action/tree/main/skills/skills-action):
it sets up the tool's repository and names the two things only the owner of
the organization grants, a token and the admission of the tool's repository.

The plugin name is the catalog's: `ownership.yml` holds one line per name,
`<name>: {"<repository id>": "owner/repo"}`. The tool's first publication
claims a free name; a maintainer of the catalog can reserve one by adding
its line, and only removing the line frees it. A card or a file of a
version without its line fails the check of the catalog. The admission
never reads the file.

The catalog does not follow the tools' repositories: a new description, site
or topic of a tool shows here with its next publication, its next release or
a publication again of the same tag. [AGENTS.md](AGENTS.md) explains how the
catalog works.

## 🛠️ How the site is built

| Path | What it is | Checked by |
|:-----|:-----------|:-----------|
| `hugs.json` | the showcase: contract 1 of Hugs, type `skills`, its site, its marketplace and its bundles | Hugs; CI against the Pages domain and `marketplace.json` |
| `ownership.yml` | the plugin names and the repository that holds each, by id | skills-action `vet` against the records |
| `catalog/<tool>/` | the card of a tool and its picture | skills-action `vet` against the plugins; Hugs against the contract |
| `history/<tool>/<tag>.json` | a file per version the catalog listed | the same |
| `plugins/`, `.claude-plugin/` | one skill tree per plugin and the marketplace | skills-action `vet` and `discovery`, Antigravity and Claude validation, installs with Antigravity, Codex and Claude Code |
| `plugins/<bundle>/` | a bundle `hugs.json` declares, built by Hugs (`hugs bundle`) | the same, and `hugs bundle --mode check` |

skills-action writes the cards, the files of versions and the marketplace
with a publication, maintainers write `hugs.json`; Hugs builds the bundles,
committed by `cd.bundles.yml` after a publication, or by a maintainer
together with a change of `bundles` (see [AGENTS.md](AGENTS.md#bundles)).
Hugs checks the showcase
and draws the pages, with the commands composed from the cards and
`hugs.json`. To build the site locally with a checkout of
[octolab/hugs](https://github.com/octolab/hugs) and Node 22 or later:

```bash
HUGS=<path to octolab/hugs>   # a checkout at the commit cd.docs.yml pins
node "$HUGS/hub/hugs.mjs" build --root . --repository octolab/skills --out _site --manifest _site.manifest.json
node .github/scripts/pages.mjs built _site _site.manifest.json
node "$HUGS/hub/serve.mjs" --dir _site
```

<p align="right">made with ❤️ for everyone by <a href="https://www.octolab.org/">OctoLab</a></p>
