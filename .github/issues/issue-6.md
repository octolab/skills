---
code: null
id: I_kwDOU7S7Ps8AAAABj1xOyQ
databaseId: 6700158665
number: 6
url: https://github.com/octolab/skills/issues/6
title: "catalog: admit publishers by organization variables, describe tools by records"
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
updatedAt: 2026-12-01T12:46:31Z
lastEditedAt: 2026-12-01T12:46:31Z
closedAt: null
---

# catalog: admit publishers by organization variables, describe tools by records

## Motivation

`catalog.json` is the gate of the catalog and its card index at once: `ci` fails when `plugins/` holds a tool it does not list, skills-action refuses to publish an unregistered tool, and each tool's description, homepage, keywords and extra skills live there, next to its card in `docs/products.mjs`. A new tool needs a pull request here before its first release, every change of its text is made twice, and the site build stops on a registered tool without a card ("no card for X"): the hub turns red because of a new package.

The hub contract, shared by octolab/skills, octolab/homebrew-tap, octolab/install and octolab/vanity and implemented by `hub-kit.mjs`, splits the two:

- Who may publish is an Actions variable of the organization octolab per publisher, `PUB_<NAME>` = `<name>=<owner>/<repo>`, open to the hubs that admit it. Opening it to a hub is one `PUT`, with nothing read first; two edits of the same variable at once give one 404, repeated after a pause, and edits of different variables never collide. A repository property, as first planned, holds the whole list in one value: every edit reads and rewrites it. skills-action checks the variable before it writes (octomation/skills-action#5); a workflow of the hub reads the same variables from the `vars` context, with no API call.
- What a person reads about a tool arrives with its publication: `catalog/<tool>/index.json`, written from the tool's `.github/card.json` in the publication commit, or kept by hand by the maintainer (`"publisher": "maintainer"`).
- The site states only what works at its deployed commit: a command for another hub, such as `brew install --formula octolab/tap/<name>`, shows only once that hub's main holds the artifact.
- The hub never fails because of a publisher: no record, or a record hub-kit refuses, is a warning, and the tool shows under "Just published" from its `plugin.json`. Only the maintainer's own files, maintainer records and site sources, stop the build.
- The hub checks the gate after the fact, offline: the last commit of each plugin goes through `provenance()`. A bot commit without the `Publisher:` trailer of an octomation action is a bypass; a publication from a repository the hub does not admit is refused. Either fails "Check provenance", and the site deploys without the tool.

## PoC

```bash
# the owner admits a tool: one variable, one call per hub
$ gh api -X POST orgs/octolab/actions/variables -f name=PUB_REMINDERS -f value=reminders=tact-app/reminders -f visibility=selected
$ gh api -X PUT orgs/octolab/actions/variables/PUB_REMINDERS/repositories/$(gh api repos/octolab/skills -q .id)

# a tool without a record shows, with a warning, instead of stopping the build
$ node docs/catalog.mjs
products: reminders v0.1.0, maintainer v0.6.2
new: indexit v0.4.2
hero: indexit, maintainer, reminders
warning: indexit: no valid catalog/indexit/index.json; shown under "Just published", from its plugin

# the provenance check, as cd.docs runs it with HUB_VARS: ${{ toJSON(vars) }}
$ HUB_VARS="$(gh api 'repos/octolab/skills/actions/organization-variables?per_page=100' -q .variables)" \
    node .github/scripts/provenance.mjs
```

## Acceptance criteria

Now, in this repository:

- [ ] `hub-kit.mjs`, its test and its fixtures are vendored in `.github/scripts/` byte for byte, and `docs/catalog.mjs` reads the records with it.
- [ ] A published tool without a record, or with a record of an action that hub-kit refuses, is a warning and shows under "Just published"; a maintainer record, `docs/tiers.mjs` or the marketplace header with a problem stops the build, naming the file.
- [ ] The cards of `docs/products.mjs` and the descriptions and keywords of `catalog.json` `tools` are maintainer records `catalog/<tool>/index.json` of indexit, maintainer and reminders; `docs/products.mjs` is gone, and the site shows the same cards, in tiers.
- [ ] The page has the tiers of the contract: products, tools and libraries, just published, earlier (collapsed), the latest release first; the hero is a list of at most three names in `docs/tiers.mjs`; the social preview names no tool.
- [ ] The binary channel calls the binary the record names (`remindersctl skill install` for reminders, not `reminders`).
- [ ] The site states only what works: the install line `brew install --formula octolab/tap/<name>`, or an install.octolab.org script, shows only once `Formula/<name>.rb` of octolab/homebrew-tap, or `dist/<name>` of octolab/install, is on main, read through the GitHub API with the workflow token; offline builds and tests answer with `HUB_PRESENCE` or an injected answer.
- [ ] `cd.docs` runs on `catalog/**`. Its job "Check provenance" runs `provenance()` over the last commit of every file of each `plugins/<tool>/` and `catalog/<tool>/`, with `toJSON(vars)` and the optional `HUB_MAINTAINERS` (the maintainers' commit emails), while the repository variable `HUB_PROVENANCE` is `on`, and fails on a bypass or a refusal; the build leaves that tool out, and the daily `doctor` fails on it, which notifies the owner.
- [ ] The smoke test and `doctor` expect the tools the build shows, read with the same checks and filters, never a plugin the build left out.
- [ ] Tests on the live catalog fail only on a maintainer's error; the expectations of the migration (every tool described, every skill summarized, no warning) are checked on a frozen fixture.
- [ ] `ci` stays offline: it reads no variable and calls no API for the gate; its `check` stays on skills-action v0.2.1 until v0.3.0 is released.
- [ ] README and AGENTS.md ("Adding a tool", "The site", "A red provenance check") describe the variables, the manifest, the records and what to do on a red provenance check.

Later, in the order of the rollout:

- [ ] The owner seeds `PUB_INDEXIT`, `PUB_MAINTAINER` and `PUB_REMINDERS`, open to octolab/skills, with the seed script, a dry run first.
- [ ] `ci.yml` and `ci.install.yml` pin skills-action v0.3.0, once it is released.
- [ ] The owner sets `HUB_PROVENANCE_SINCE` to the head of main and `HUB_PROVENANCE` to `on` together: the baseline and its ancestors are accepted history (the publications before skills-action v0.3.0 carry no `Publisher:` trailer), every later commit to `plugins/` and `catalog/` is judged; `node .github/scripts/provenance.mjs` with that baseline passes first.
- [ ] `tools` leaves `catalog.json`, last of all, once every publisher pins skills-action v0.3.0 or later: a publication of v0.2.1 or earlier rewrites `marketplace.json` from `catalog.json` `tools` alone. The `marketplace` header stays.

## Out of scope

- The gate, the publication and the record in skills-action, and its `check` of `catalog/`: octomation/skills-action#5.
- Changing the published plugins or their tags.
- The other hubs: octolab/homebrew-tap#12, octolab/install#63 and octolab/vanity.
