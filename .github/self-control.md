# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

## Watch

### Native Antigravity plugins

- [ ] After the reader upgrade, bundle regeneration and republication on
  `main`, run the [HUGS-105](https://github.com/octolab/hugs/issues/108)
  install matrix. A new catalog tag and the versionless Hugs bundle must
  report `source: antigravity` with the exact files, while
  `hugs-it--v0.3.1` still reports `source: claude-code`. Check both
  `cli` skills, reinstall and uninstall, and all three other clients.
- [ ] After that matrix passes, complete the contract 1 checks for
  indexit, maintainer and reminders. Verify their `published` cards,
  neighbors, history and versions on the deployed pages. When the reader
  has no transition warnings and `vet . --mode strict` passes on `main`,
  set `mode: strict` in `.github/actions/reader/action.yml` and verify CI
  and Documentation delivery. If any check fails, keep transition mode,
  identify the publisher or builder and fix it without moving a tag.

## Checks by occasion

Not open work: what to check each time the occasion comes.

### After a long silence in the showcase

GitHub disables every scheduled workflow after 60 days without activity in
the repository, `doctor.yml`, `ci.yml` and `ci.install.yml` alike, so
nothing reports the silence. The site is not affected: it builds on a
publication and by hand.

- [ ] **Enable them** if no publication is near:
  `gh workflow enable doctor.yml -R octolab/skills` (and `ci.yml`,
  `ci.install.yml`), then `gh workflow run doctor.yml`. Proven when the run
  passes.
