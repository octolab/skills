# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

## Watch

### The transition to skills-action v0.3.0

- [ ] **When indexit, maintainer and reminders publish with v0.3.x**: each
  publication writes a `published` record, its `neighbors` and the history
  file of its version (`history/<tool>/<tag>.json`); Documentation delivery deploys and
  the page of the tool lists the version. `tools` of `catalog.json` leaves
  when no publisher pins v0.2.x, every tool whose manifests the last old
  publication left off the rule has published again, and
  `vet --mode strict` passes on main; then remove `tools` and switch
  `mode: transition` to `mode: strict` in `ci.yml`.

## Checks by occasion

Not open work: what to check each time the occasion comes.

### After a long silence in the hub

GitHub disables every scheduled workflow after 60 days without activity in
the repository, `doctor.yml`, `ci.yml` and `ci.install.yml` alike, so
nothing reports the silence. The site is not affected: it builds on a
publication and by hand.

- [ ] **Enable them** if no publication is near:
  `gh workflow enable doctor.yml -R octolab/skills` (and `ci.yml`,
  `ci.install.yml`), then `gh workflow run doctor.yml`. Proven when the run
  passes.
