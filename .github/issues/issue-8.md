---
code: null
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
updatedAt: 2026-12-02T05:35:26Z
lastEditedAt: null
closedAt: null
---

# provenance: research verifying a publication by more than the message of its commit

## Motivation

The provenance check of [[issue-6]] decides who published a tool from what the publication commit says about itself: the author is the bot of the App, and the message carries the trailers `Source: <owner>/<repo>@<sha>` and `Publisher: <action>`. Both are text. Anyone who can push to the hub, or who holds a token of the App, can write the same text; the check proves that a commit looks like a publication, not that the admitted repository's release made it. [[issue-7]] adds the identity of the repository to the same text and keeps the weakness.

GitHub and Sigstore offer evidence that the writer of a commit cannot forge: the verified signature of a commit made through the API by an App, artifact attestations signed with the OIDC identity of a workflow run (its repository id, workflow file and ref), and rulesets that limit who may push to `plugins/` and `catalog/`. A scheme built on them could let the hub verify a publication from the release that produced it, and could reshape how the actions, the gate and the records fit together. The research decides whether it is worth a redesign, before one is planned.

## PoC

```bash
# today: what the hub reads, all of it written by the committer
$ git log -1 --format='%an%n%(trailers:key=Source,key=Publisher)' -- plugins/reminders
octolab-releaser[bot]
Source: tact-app/reminders@<sha>
Publisher: octomation/skills-action

# candidates: evidence the committer cannot write
$ gh api repos/octolab/skills/commits/<sha> -q .commit.verification
$ gh attestation verify <artifact> --repo tact-app/reminders --signer-workflow octomation/skills-action/.github/workflows/<file>
```

## Acceptance criteria

- [ ] A threat model of a publication: who can write to a hub today (the owner, the App, its tokens in each publisher's workflow, a bypass), what each can forge, and what the current check catches.
- [ ] Each candidate is tried on a real publication of reminders and judged by what it proves, what it costs every publisher and hub, and whether it works offline in `cd.docs`: commit signature verification, artifact attestations (build provenance of the release, an attestation of the publication), push rulesets with the App as the only writer, and any other found on the way.
- [ ] The identifier of [[issue-7]] is placed where the chosen scheme needs it: the trailer, the record, the attestation's certificate, or nowhere.
- [ ] A recommendation, with a migration from the current trailers that keeps old publications readable, or a reasoned "keep the current scheme"; the follow-up tasks are named, not started.
- [ ] The result is a report in `.github/reports/` linked from this task.

## Out of scope

- Implementing the scheme: this task ends with the recommendation.
- The hub-catalogs rollout of [[issue-6]]: provenance turns on with the current scheme as planned.
