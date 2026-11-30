---
code: null
id: I_kwDOU7S7Ps8AAAABj1xOyQ
databaseId: 6700158665
number: 6
url: https://github.com/octolab/skills/issues/6
title: "catalog: admit publishers by a repository property, not catalog.json"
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
createdAt: 2026-11-30T15:44:21Z
updatedAt: 2026-11-30T15:45:01Z
lastEditedAt: 2026-11-30T15:45:01Z
closedAt: null
---

# catalog: admit publishers by a repository property, not catalog.json

## Motivation

`catalog.json` is the gate of the catalog: `ci` fails when `plugins/` holds a tool it does not list, and skills-action refuses to publish an unregistered tool. It is also where each tool's description, homepage, keywords and extra skills live. So a new tool needs a pull request here before its first release, removing one needs another, and every change of a tool's description or positioning is made twice, in the tool and in this file.

The gate should be dynamic and kept apart from the metadata: a custom property of this repository that the owner edits in the GitHub interface (Settings → Custom properties), read at run time by `ci` and by skills-action, with no push or deploy; the metadata should arrive with each publication, from the tool. The action's side is octomation/skills-action#5, which blocks this task; this task moves the catalog onto it.

## PoC

```bash
# the owner admits a tool in the interface; the catalog reads it
$ gh api repos/octolab/skills/properties/values -q '.[] | select(.property_name=="skills-publishers").value'
["indexit=octopot/indexit","maintainer=octomation/maintainer","reminders=tact-app/reminders"]

# a plugin of a tool the property doesn't list fails ci
$ node --test .github/scripts/*.test.mjs
```

## Acceptance criteria

- [ ] The organization defines the gate property (`skills-publishers`, values `tool=owner/repo`) and this repository sets it for the current tools: indexit, maintainer, reminders.
- [ ] `ci` reads the property at run time and fails on a plugin of a tool it doesn't list; adding or removing a tool in the interface takes effect on the next run without a commit.
- [ ] The tools' metadata on the site and in the marketplace comes from what the publications wrote, and `catalog.json` no longer has to be edited to admit, describe or remove a tool (or is gone).
- [ ] `docs/products.mjs` keeps only what a person writes by hand for the site, or reads the rest from the publications.
- [ ] README and AGENTS.md ("Adding a tool", "The site") describe the property and the new way in.

## Out of scope

- The publish and check logic of skills-action: octomation/skills-action#5.
- Changing the published plugins or their tags.
