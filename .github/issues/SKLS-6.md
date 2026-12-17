---
code: SKLS-6
id: I_kwDOU7S7Ps8AAAABpYObrg
databaseId: 7071833006
number: 11
url: https://github.com/octolab/skills/issues/11
title: "catalog: a bundle go-templates for the skills of the Go templates"
issueType: Task
labels:
  - "effort: medium"
  - "impact: medium"
  - "scope: inventory"
  - "type: feature"
assignees:
  - kamilsk
milestone: null
parent: null
issueFields: {}
state: OPEN
stateReason: null
duplicateOf: null
createdAt: 2026-12-17T07:06:32Z
updatedAt: 2026-12-17T07:09:32Z
lastEditedAt: 2026-12-17T07:09:32Z
closedAt: null
---

# catalog: a bundle go-templates for the skills of the Go templates

## Motivation

The templates octomation/go-module, octomation/go-tool and octomation/go-service are going to publish skills that start a project from a template and set up its integrations out of the box: octomation/go-module#575, octomation/go-tool#590 and octomation/go-service#915. Someone who starts Go projects wants them under one name, the way the bundle `hugs` gives the skills of the Hugs family.

The three repositories are admitted to the catalog already (`PUB_SKILLS`) and publish nothing yet.

## Scope

The bundle `go-templates` in the catalog: its declaration, its folder and its place in the README. The skills themselves belong to the templates.

## Acceptance criteria

- [ ] `hugs.json` declares the bundle `go-templates` with a description and the skills of the three templates under short names.
- [ ] The catalog builds `plugins/go-templates/` with its README and builds it again after a publication of any of the three.
- [ ] The README of the catalog lists the bundle in the table of bundles.
- [ ] The bundle installs with Claude Code, Codex and the skills CLI as the README describes for bundles.
- [ ] The cards of the three templates in the catalog show that they are templates.

## Out of scope

- The skills of the templates: octomation/go-module#575, octomation/go-tool#590 and octomation/go-service#915.
