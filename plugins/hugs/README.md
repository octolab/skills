# hugs

The skills of the Hugs family in one plugin: connect a project to the showcases and channels of the family and run the family itself

Hugs builds this bundle from the skills published in octolab/skills. The showcase rebuilds it when a source changes.

## Install

Choose one method. For Antigravity, run the same command again to update the bundle.

### Antigravity

```sh
agy plugin install https://github.com/octolab/skills/tree/main/plugins/hugs
```

### Codex

```sh
codex plugin marketplace add octolab/skills && codex plugin add hugs@octolab
```

### Claude Code

```sh
claude plugin marketplace add octolab/skills && claude plugin install hugs@octolab
```

### skills CLI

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
| `hugs:changelog` | `changelog-action:changelog-action` | Connects a project to one or more changelog showcases of Hugs, such as octolab/changelog, with octomation/changelog-action: keeps the hub blocks of AGENTS.md (the common block hub:presentation word for word and the block hub:changelog), writes the changelog link into .github/workflows/cd.hub.yml with the action's own connect, adds the job that announces the release and the job hub to the release workflow and the check of the note to CI, and runs preview to show what the announcement still lacks. |

## Names

Hugs copies each skill from `plugins/<plugin>/skills/<skill>/`. A renamed copy changes only `name` in the frontmatter of `SKILL.md`, so its instructions may still mention the original name. `bundle.json` records the source of each skill and the digests of both the source and the copy (octolab-skill-sha256-v1).

## Why an index skill

The skill `hugs:hugs` lists the bundled skills. The [Agent Skills specification](https://agentskills.io/specification) requires only a name and description for each skill.

## Why there is no version

The bundle follows its sources on `main`. Antigravity installs the plugin directory directly. Both plugin manifests and the marketplace entry omit the version. Claude Code tracks the marketplace commit, and Codex uses `local`. Run `npx skills add` again to pick up new skills with the skills CLI.
