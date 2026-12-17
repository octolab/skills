---
code: SKLS-5
id: I_kwDOU7S7Ps8AAAABkZrQ-g
databaseId: 6737809658
number: 8
url: https://github.com/octolab/skills/issues/8
title: "provenance: research verifying a publication by more than the message of its commit"
issueType: Task
labels:
  - "effort: medium"
  - "impact: medium"
  - "scope: code"
  - "type: improvement"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: OPEN
stateReason: null
duplicateOf: null
createdAt: 2026-12-02T05:35:26Z
updatedAt: 2026-12-06T19:01:07Z
lastEditedAt: 2026-12-06T19:01:07Z
closedAt: null
---

# provenance: research verifying a publication by more than the message of its commit

## Motivation

skills-action v0.3.x guards a publication at the moment it writes: `publish` admits the release by the `repository_id` in `PUB_SKILLS`, requires a signed tag of the source, and checks the signature of its own commit to the hub and of the tag `<tool>--vX.Y.Z` after writing. The hub itself checks afterwards only what it holds: `vet` in `ci` checks the records, `provenance.json`, the digest of every skill folder, the tags and the history. Nothing in the hub tells who made a commit under `plugins/`, `catalog/` or `history/`.

So whoever holds a token of the App "OctoLab Releaser" can write a commit that looks like a publication: the author is the bot, the commit is verified (GitHub signs what an App writes through the API), and the trailers `Source:` and `Published-by:` are text. Such a token is minted in the release workflow of every publisher, without `permission-*`, with all the permissions of the installation, which `publish` needs to read `PUB_SKILLS`; the owner accepted that risk for v0.3.0 (CONTRACT.md of skills-action, the risks). The provenance check of [[SKLS-3]] that judged the trailers is gone with hub-kit.

GitHub and Sigstore offer evidence the writer of a commit cannot forge: artifact attestations signed with the OIDC identity of a workflow run (its repository id, workflow file and ref), and rulesets that limit who may push to `plugins/`, `catalog/` and `history/`. The research decides whether the hub should verify a publication from the release that produced it, and at what cost, before anything is planned.

## PoC

```bash
# what the hub has today: the bot as author, a verified commit, trailers as text
$ git log -1 --format='%an%n%(trailers:key=Source,key=Published-by)' dc493c7
octolab-releaser[bot]
Source: octomation/skills-action@ce0be4b71e7e7310c13be86822010c35d8d0816f (v0.3.0)
Published-by: octomation/skills-action@v0.3.0
$ gh api repos/octolab/skills/commits/dc493c7 -q '.commit.verification|"\(.verified) \(.reason)"'
true valid

# a candidate: evidence bound to the run of the publisher, not to the committer
$ gh attestation verify <artifact> --repo tact-app/reminders --signer-workflow octomation/skills-action/.github/workflows/<file>
```

## Acceptance criteria

- [ ] A threat model of a publication under skills-action v0.3.x: who can write to the hub (the owner, the App and its tokens in each publisher's workflow, a person with push access), what each can forge, and what `publish` and `vet` catch.
- [ ] Each candidate is tried on a real publication and judged by what it proves, what it costs every publisher and the hub, and whether `ci` can check it offline: artifact attestations of the release or of the publication, push rulesets with the App as the only writer of `plugins/`, `catalog/` and `history/`, a narrower token for `publish`, and any other found on the way.
- [ ] A recommendation, with a migration that keeps the publications made so far readable, or a reasoned "keep the current scheme and the accepted risk"; the follow-up tasks are named, not started.
- [ ] The result is a report in `.github/reports/` linked from this task.

## Out of scope

- Implementing the scheme: this task ends with the recommendation.
- The other hubs.
