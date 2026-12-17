---
code: SKLS-4
id: I_kwDOU7S7Ps8AAAABkZatsw
databaseId: 6737538483
number: 7
url: https://github.com/octolab/skills/issues/7
title: "catalog: admit a publisher by the identity of its repository, not by its location"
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
createdAt: 2026-12-02T05:14:01Z
updatedAt: 2026-12-06T18:55:10Z
lastEditedAt: 2026-12-06T18:55:03Z
closedAt: 2026-12-06T18:55:10Z
---

# catalog: admit a publisher by the identity of its repository, not by its location

## Motivation

A gate that names a publisher by where its repository lives, `tablo=octopot/tablo`, breaks when the repository moves to another owner or is renamed: the release is refused, and whoever creates a repository at the old location may publish under the tool's name. Projects move between octopot, octolab and octomation as they grow, so the gate of this hub follows the repository instead: the number `id` GitHub keeps for it, which a workflow reads as `github.repository_id` with no API call.

## PoC

```bash
# the identity survives a transfer or a rename; the location does not
$ gh api repos/tact-app/reminders -q '"\(.id) \(.full_name)"'
1477481831 tact-app/reminders

# the gate of the hub holds identities
$ gh variable get PUB_SKILLS --org octolab
{...,"reminders":1477481831,"sync":1477481831,...}
```

## Acceptance criteria

- [x] `PUB_SKILLS` maps each skill name to the `repository_id` of the repository that may publish it.
- [x] `publish` of skills-action v0.3.x admits a release by `GITHUB_REPOSITORY_ID`: a moved or renamed repository is admitted with no edit of the variable, and a new repository at the old location is refused.
- [x] The record `catalog/<tool>/index.json` carries `repository_id` and `repository` of the publishing repository; the gate itself is not decided by the record.
- [x] AGENTS.md describes the admission by id.

## Out of scope

- The other hubs and their variables.
- Moving any repository.
- Admitting publishers outside the organizations of the owner.

<!-- 2026-12-03T18:55Z https://github.com/octolab/skills/issues/7#issuecomment-7388895036
## How the gate ended up in octomation/changelog-action

[changelog-action](https://github.com/octomation/changelog-action) v0.1.0, released on 2026-12-03, implements this task's gate in a simpler form than the one proposed above. It is the form hub-kit should take when it is rewritten. Below is what it does, how it maps to the acceptance criteria, and what it cost.

### One variable per hub, not one per publisher

The hub has one organization variable, `PUB_<HUB>` (here `PUB_CHANGELOG`). Its value is a JSON object of publisher name to repository id:

```json
{"tool":123456789,"other-tool":234567890}
```

- **Visibility.** It is shared with the hub's repository alone (`visibility: selected`), and nobody else needs to read it.
- **No location.** It holds the identity only: the repository id, which is `github.repository_id` in a workflow, with no API call. There is no `owner/repo` and no `<name>=<owner>/<repo>#<id>` string to parse or keep in sync.
- **Who it is for.** A person reads the name; the action reads the id.
- **Compared with `PUB_<NAME>` per publisher.** One variable means one place to look and one command to admit. The organization's Variables page doesn't fill up with a row per tool, and adding a hub doesn't mean seeding N variables.

### How a publisher is admitted

- **Reading.** The action reads the variables shared with the hub repository: `GET /repos/{hub}/actions/organization-variables`, paged, with the token the job mints for the hub. That token comes from the publishing App, which has Contents: write and Variables: read on the hub, minted without `permission-*` inputs so that it keeps Variables: read.
- **The decision.** A publisher is admitted when `registry[name] === github.repository_id`, and only then.
  - **Moved or renamed.** The repository keeps its id and stays admitted, with no edit. There is nothing to correct afterwards, because no location is stored.
  - **Created at a freed location.** It gets a new id and is refused: `… admits <name> for another repository, not <owner/repo>`.
  - **Unknown name.** It is refused, and the message ends with the command that admits it.
- **Failing closed.** A missing variable, a value that isn't JSON, an id that isn't a positive integer, a 401/403/404 on the read, or a network failure all refuse. Nothing unchecked is written, and the job can be rerun alone (`gh run rerun <id> --failed`).
- **Privacy.** The hub may be private, and the publisher's log is public. So:
  - the gate's messages are fixed strings and never echo the registry or a parser error;
  - the client for the hub is opaque: its errors carry the method, the path and the status, never a response body.

### Admitting a project

A refusal prints the command the owner runs with their own `gh`. Every step must succeed before the next, so an empty read never overwrites the registry. The final read confirms that the pair survived a concurrent edit:

```sh
id="$(gh api repos/acme/tool -q .id)" \
  && v="$(gh variable get PUB_CHANGELOG --org acme)" \
  && v="$(printf '%s' "$v" | jq -ce --arg p tool --argjson id "$id" '. + {($p): $id}')" \
  && gh variable set PUB_CHANGELOG --org acme --visibility selected --repos changelog --body "$v" \
  && gh variable get PUB_CHANGELOG --org acme | jq -e --arg p tool --argjson id "$id" '.[$p] == $id'
```

When the variable doesn't exist yet, the printed command starts from `v='{}'` instead of the read. The read-modify-write can race with another admission; with the owner admitting by hand, that's accepted, and the final read catches it.

### The acceptance criteria of this task, in this form

- [x] **An identifier next to a name a person reads.** The name is the key and the id is the value. The location is gone instead of kept next to the id.
- [x] **A moved or renamed repository is admitted with no edit.** There is no stale location to report, because none is stored.
- [x] **A repository created at the old location is refused.** Its id differs.
- [x] **The record carries the identity.** Every record has `repository` (the location at publication time, for people) and `repository_id` (for checks).
- [ ] **Offline provenance.** The hub checks each record's `repository_id` against the registry in its own build; a commit-trailer form is still open for hub-kit.
- [ ] **Migration of `<name>=<owner>/<repo>` variables.** Not needed for a new hub. For the existing hubs it is a one-time conversion: one JSON object from the N variables, with the ids looked up once.
- [ ] **One hub-kit for every action and hub.** That's the rewrite this comment is for.
- [x] **The contract says what a move needs: nothing.**

### What stays true

The gate states intent and stops mistakes. It isn't an access boundary: anyone who can mint a token for the hub can write past it. The boundary is who holds the App's key.

### In practice

The changelog hub admits every announced project in one variable. changelog-action v0.1.0 announced itself through it on the first try. harness v0.2.3 and reminders come next, in their own releases. The code is in [`scripts/gate.mjs`](https://github.com/octomation/changelog-action/blob/main/scripts/gate.mjs) (about 100 lines, no dependencies), with its tests in `tests/`; the operator's side is on [the changelog repository page](https://changelog-action.octolab.org/changelog-repository/#the-gate).
-->
