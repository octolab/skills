# hugs

The skills of the Hugs family in one plugin: connect a project to the showcases and channels of the family and run the family itself

This plugin is a bundle of the skills showcase octolab/skills: Hugs builds it (`hugs bundle`) from the skills the tools of the showcase published, and builds it again when one of them changes. Nobody edits it by hand.

## Install

Claude Code:

```sh
claude plugin marketplace add octolab/skills && claude plugin install hugs@octolab
```

Codex:

```sh
codex plugin marketplace add octolab/skills && codex plugin add hugs@octolab
```

The skills CLI, by the path of the plugin:

```sh
npx skills add octolab/skills/plugins/hugs --skill '*'
```

## Skills

| Skill | Copy of | What it does |
| --- | --- | --- |
| `hugs:hugs` | — | The index: what the bundle holds. |
| `hugs:it` | `hugs-it:hugs-it` | Deploy and keep a family of Hugs showcases, and send a project to the skill of its channel. |
| `hugs:install` | `install-action:install-action` | Connect a GoReleaser project to an install hub, a showcase of the Hugs contract of the type install, with octomation/install-action: keep the hub blocks of AGENTS.md (the common block hub:presentation word for word and the block hub:install), put the install areas into .github/workflows/cd.hub.yml, call it from the release workflow, add the check to CI, run the check and show what the project's card still lacks; revoke a name from the hub for its owner. |
| `hugs:brew` | `brew-action:brew-action` | Connect a project to a Homebrew tap of Hugs through octomation/brew-action, and take a package out of it. |
| `hugs:vanity` | `vanity-action:vanity-action` | Connect a Go module's repository to a vanity showcase of Hugs, such as octolab/vanity behind go.octolab.org, with octomation/vanity-action. |
| `hugs:skills` | `skills-action:skills-action` | Connect a tool repository to the OctoLab skills hub with octomation/skills-action: add the hub blocks to AGENTS.md, put the skills channel into the hub workflows (cd.hub.yml, the job hub of the release workflow, the job hub-check of CI), name what the hub owner must do, and run check to show what the project lacks. |
| `hugs:changelog` | `changelog-action:changelog-action` | Connects a project to a changelog showcase of Hugs, such as octolab/changelog, and optionally to the changelog of the maker's own site, with octomation/changelog-action: keeps the hub blocks of AGENTS.md (the common block hub:presentation word for word and the block hub:changelog), writes the changelog link into .github/workflows/cd.hub.yml with the action's own connect, adds the job that announces the release and the job hub to the release workflow and the check of the note to CI, and runs preview to show what the announcement still lacks. |

## Names

Each skill is a byte copy of the folder of its source, `plugins/<plugin>/skills/<skill>/` of the showcase. When its name in the bundle is not the name of the source, only the value of `name` in the frontmatter of its `SKILL.md` is replaced, and every other byte stays: a copy may still name itself by the name of its source in its text. `bundle.json` records the source of every skill, the digest of the source and the digest of the copy (octolab-skill-sha256-v1).

## Why an index skill

No canon asks for `hugs:hugs`. The Agent Skills specification (https://agentskills.io/specification) requires only the name and the description of a skill and has no entry or index skill; Claude Code needs no main skill in a plugin and names its skills `<plugin>:<skill>`; Codex needs none either. The index is here so that an agent that sees the bundle can tell what it holds.

## Why there is no version

Neither `plugin.json` nor the entry of the marketplace carries a version. Claude Code then tracks the git commit of the marketplace: every commit of the showcase is a new version of the bundle to it, which does no harm. Codex installs the bundle as the version `local`. The skills CLI follows the skills it installed one by one: a skill the bundle gains later arrives only with another `npx skills add`; and of skills of one name it takes the first by the order of the marketplace, which is why the bundles stand after the tools there.
