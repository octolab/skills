---
code: null
id: I_kwDOU7S7Ps8AAAABkZatsw
databaseId: 6737538483
number: 7
url: https://github.com/octolab/skills/issues/7
title: "catalog: admit a publisher by the identity of its repository, not by its location"
issueType: Feature
labels:
  - "effort: medium"
  - "impact: medium"
  - "scope: code"
  - "scope: docs"
  - "type: feature"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: OPEN
stateReason: null
duplicateOf: null
createdAt: 2026-12-02T05:14:01Z
updatedAt: 2026-12-02T05:35:15Z
lastEditedAt: 2026-12-02T05:35:15Z
closedAt: null
---

# catalog: admit a publisher by the identity of its repository, not by its location

## Motivation

The gate of [[issue-6]] names a publisher by where its repository lives: `PUB_TABLO` = `tablo=octopot/tablo`. A location is not an identity. When a repository moves to another owner, or is renamed, the pair no longer matches the repository the release runs in, and nothing says so until the next release:

- The publishing action refuses with "does not admit": the release turns red, and the hub never gets the new version.
- Once `HUB_PROVENANCE` is `on`, the hub judges the commits of the moved repository as publications from a repository it does not admit, and "Check provenance" fails.
- The old pair stays admitted: whoever creates a repository at the old location may publish under the tool's name.

Moving a repository is a routine step here (projects move between octopot, octolab and octomation as they grow), and so far each move must remember a manual `PATCH` of one variable per tool. The gate should follow the repository wherever it lives, as octomation/maintainer already does: it keeps the node id of each repository and so knows it after a transfer.

Any identifier that stays with the repository regardless of its location works. GitHub gives two, equivalent for this purpose: the number `id` (in a workflow, `github.repository_id`, with no API call) and the GraphQL `node_id`.

## PoC

```bash
# the identity survives a transfer or a rename; the location does not
$ gh api repos/octopot/tablo -q '"\(.id) \(.node_id) \(.full_name)"'
203407151 MDEwOlJlcG9zaXRvcnkyMDM0MDcxNTE= octopot/tablo

# the variable carries the identity next to the location a person reads
$ gh api orgs/octolab/actions/variables/PUB_TABLO -q .value
tablo=octopot/tablo#203407151

# after a move, the release of octolab/tablo is still admitted, by its id
admits: tablo=octopot/tablo#203407151 (PUB_TABLO), octolab/tablo has the same id; the location is out of date
```

## Acceptance criteria

- [ ] A variable `PUB_<NAME>` holds a static identifier of the publisher's repository next to its location, and the settings page of the organization still says, in a person's words, which repository it admits.
- [ ] `admittedIn()` and `admitted()` of hub-kit admit a release by that identifier: a moved or renamed repository is admitted with no edit of the variable, and the result names the stale location so that it can be corrected at leisure.
- [ ] A repository created at the old location of a moved one is refused.
- [ ] The record `catalog/<tool>/index.json` an action writes carries the same identifier of the publishing repository, so that the site and a person reading the record see which repository it came from; the gate itself is not decided by the record.
- [ ] The hub's provenance check can tell the identity of the publishing repository from the publication commit itself, offline, and admits a moved publisher the same way.
- [ ] Variables of the current form, `<name>=<owner>/<repo>`, keep working during the migration; `seed-publishers.mjs` writes the new form, and `--check` reports the variables still in the old one.
- [ ] Every publishing action (octomation/skills-action, octomation/install-action, octomation/vanity-action, octomation/brew-action) and every hub (octolab/skills, octolab/homebrew-tap, octolab/install, octolab/vanity) vendors the same hub-kit.
- [ ] The contract and AGENTS.md describe what moving a publisher's repository needs: nothing for the gate, optionally a correction of the location.

## Out of scope

- The hub-catalogs rollout of [[issue-6]]: this task starts after it.
- Moving any repository.
- Admitting publishers outside the organizations of the owner.
