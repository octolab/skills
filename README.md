# 📚 Skills

OctoLab's catalog of [agent skills](https://agentskills.io) that teach coding
agents — Claude Code, Codex and others — to use OctoLab command-line tools.
<!-- 📚 Skills to use OctoLab products. -->

Browse what the catalog holds, with a card and a link to the site of every
tool, at **<https://skills.octolab.org/>**.

Each skill ships with its tool: it lives in the tool's repository, is released
with the binary, and the tool's release workflow copies it here, the same way
[octolab/homebrew-tap](https://github.com/octolab/homebrew-tap) receives the
binaries. A skill teaches an agent how to use a tool; install the tool itself
separately.

## 🧩 Installation

Register the catalog once, then install the skills you need.

| Agent | Register | Install a skill | Update |
|:------|:---------|:----------------|:-------|
| Claude Code | `claude plugin marketplace add octolab/skills` | `claude plugin install <tool>@octolab` | `claude plugin update <tool>@octolab` |
| Codex | `codex plugin marketplace add octolab/skills` | `codex plugin add <tool>@octolab` | `codex plugin marketplace upgrade octolab` |
| Any agent, via [skills.sh](https://skills.sh/) | — | `npx skills add octolab/skills --skill <skill>` | `npx skills update` |

Install every skill at once with `npx skills add octolab/skills --skill '*'`.
Add `-a claude-code -a codex` to choose agents and `-g` to install for your user
instead of the current project.

A plugin is named after its tool and holds the tool's main skill, also named
after the tool. A tool may publish extra skills next to it, such as a review
skill: the plugin installs them all, and agents show each as
`<plugin>:<skill>`, e.g. `maintainer:maintainer` and `maintainer:review`. The
skills CLI installs skills by name, without the plugin: `--skill maintainer
--skill review`.

### Versions and compatibility

A skill's version is the version of the tool it was written for, and it states
which binaries it supports in `metadata.tool-version-range`: up to the next
breaking release, which before 1.0 is the next minor version. A skill always
starts by checking the installed binary with `<tool> version`.

`main` holds the latest release of every skill, so updating a skill can move
it past what an older binary supports; the skill then tells the agent to use
the copy embedded in the binary instead. Codex upgrades registered catalogs
when a session starts; Claude Code does so only if you turn on auto-update.

Each release is also tagged `<tool>--v<version>`. To keep one skill on a
release (`X.Y.Z` stands for the version you need):

```bash
npx skills add 'octolab/skills#<tool>--vX.Y.Z' --skill <skill>
```

Registering the catalog at a tag pins the whole catalog, every tool included:
`claude plugin marketplace add 'octolab/skills#<tool>--vX.Y.Z'` or
`codex plugin marketplace add octolab/skills --ref <tool>--vX.Y.Z`. Codex
refuses to change the ref of a catalog that is already registered: run
`codex plugin marketplace remove octolab` first.

A tool that embeds its skill installs the copy that matches the binary, offline:
`<tool> skill install --agent claude-code` or `--agent codex`.

Use one channel per agent. Two copies of a skill — say, a plugin and an
installed copy — both load, and an outdated one can mislead the agent.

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
| `hugs.json` | the showcase: contract 1 of Hugs, type `skills`, its site and its marketplace | Hugs; CI against the Pages domain and `marketplace.json` |
| `ownership.yml` | the plugin names and the repository that holds each, by id | skills-action `vet` against the records |
| `catalog/<tool>/` | the card of a tool and its picture | skills-action `vet` against the plugins; Hugs against the contract |
| `history/<tool>/<tag>.json` | a file per version the catalog listed | the same |
| `plugins/`, `.claude-plugin/` | the marketplace agents install from | skills-action `vet` and `discovery`, `claude plugin validate`, installs with Claude Code and Codex |

skills-action writes the cards, the files of versions and the marketplace
with a publication, maintainers write `hugs.json`; Hugs checks the showcase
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
