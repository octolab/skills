---
code: SKL-3
id: I_kwDOU7S7Ps8AAAABj1xOyQ
databaseId: 6700158665
number: 6
url: https://github.com/octolab/skills/issues/6
title: "catalog: admit publishers by organization variables, describe tools by records"
issueType: Feature
labels:
  - "type: feature"
  - "scope: code"
  - "scope: docs"
  - "impact: medium"
  - "effort: medium"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: CLOSED
stateReason: COMPLETED
duplicateOf: null
createdAt: 2026-11-30T15:44:21Z
updatedAt: 2026-12-25T11:03:40Z
lastEditedAt: 2026-12-25T11:03:40Z
closedAt: 2026-12-06T18:55:08Z
---

# catalog: admit publishers by organization variables, describe tools by records

## Motivation

`catalog.json` was the gate of the catalog and its card index at once: a new tool needed a pull request here before its first release, every change of its text was made twice, and the site build stopped on a registered tool without a card. The hub turned red because of a new package.

The hub splits the two, with skills-action v0.3.x as the only writer:

- Who may publish is one organization variable of octolab, `PUB_SKILLS`, open to this repository: a JSON object `{"<skill name>": <repository_id>}`, one key per main and extra skill. `publish` refuses a repository whose id it does not find under every name it publishes, before it writes anything, and names the command that admits it.
- What a person reads about a tool arrives with its publication: `catalog/<tool>/index.json` (`schema: 2`, profile `published`) and the history file of its version, `history/<tool>/<tag>.json`, in the same commit as `plugins/<tool>/`. A tool whose release wrote no record gets a `derived` one once, from `describe` at the initial filling of the hub.
- The site reads only the files of the hub: no index of another hub, no git tag, no API at build time. What the other catalogs offer comes as `neighbors` of the record.
- The hub never fails because of a publisher: what a publisher gets wrong is a warning, and the tool shows from what is valid.
- The hub checks what it holds with `vet` of the action in `ci`: the records, `provenance.json`, the digest of every skill folder, the tags and the history.

## PoC

```bash
# the owner admits a tool: one key of one variable
$ gh variable get PUB_SKILLS --org octolab
{"indexit":1230552290,"maintainer":325270885,"review":325270885,...}

# the hub checks what it holds
$ npx --yes github:octomation/skills-action#<sha ci.yml pins> vet . --mode transition
OK 4 records (schema 2: 4, 1 published, 3 derived; schema 1: 0), 4 plugins, 6 skill folders hashed, 22 history files, 22 tags, 4 marketplace entries, mode transition
```

## Acceptance criteria

- [x] `PUB_SKILLS` admits every published name by the id of its repository, open to octolab/skills only; a v0.2.x registration in `catalog.json` is no longer the gate.
- [x] Every tool has a record `catalog/<tool>/index.json` of `schema: 2` and a history file per version; indexit, maintainer and reminders got `derived` ones at the initial filling, skills-action a `published` one with its release.
- [x] The site is built by `docs/hub/` from `plugins/`, `catalog/` and `history/` alone, with a page per tool and its versions; a publisher's mistake is a warning, not a red build.
- [x] `ci` runs `vet` of skills-action and the discovery check of the skills CLI; every action of the workflows is pinned by SHA, and Settings → Actions requires it.
- [x] README and AGENTS.md describe the admission, the records, the history, the initial filling and removing a tool.
- [ ] `tools` leaves `catalog.json` and `ci` switches to `vet --mode strict`.
  **Deferred:** catalog.json is gone. The shared reader still uses transition mode until indexit, maintainer and reminders republish and strict validation succeeds. See [self-control](../self-control.md).

## Out of scope

- The gate, the publication, the records and `vet` in skills-action itself.
- Changing the published plugins or their tags.
- The other hubs.
