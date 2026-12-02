# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

## Watch

### The transition to skills-action v0.3.0

- [ ] **When indexit, maintainer and reminders publish with v0.3.0**: each
  publication writes a `published` record, its `neighbors` and the history
  file of its version (`history/<tool>/<tag>.json`); `cd.docs` deploys and
  the page of the tool lists the version. `tools` of `catalog.json` leaves
  when no publisher pins v0.2.x, every tool whose manifests the last old
  publication left off the rule has published again, and
  `vet --mode strict` passes on main; then remove `tools` and switch
  `mode: transition` to `mode: strict` in `ci.yml`.
- [ ] **When the commit of the transition is on main**: the workflows pin
  skills-action at `@ce0be4b71e7e7310c13be86822010c35d8d0816f # v0.3.0`,
  the commit of its main that the tag v0.3.0 is to point at (check with
  `gh api repos/octomation/skills-action/commits/v0.3.0 -q .sha` once the
  tag is out; Dependabot moves the pin later). Turn on Settings →
  Actions → require actions pinned to a full-length commit SHA
  (`actions.sha_pinning_required` of `.github/settings.json`).
  Proven when `ci` passes its step "Check that every action is pinned by its
  SHA" and a run after the switch is not refused.
- [ ] **On the first run of `ci` after the commit of the transition**: the
  steps "List the skills with the skills CLI" and "Compare it with the
  published skills" pass (skills CLI 1.9.0, `command: discovery`). If the CLI
  changed its library API, the step names it; bump `SKILLS_VERSION`, the
  line marked `# hub:`, only together with the version skills-action
  supports.
- [ ] **On the first run of `ci.install.yml` after the commit of the
  transition** (the push runs it, the workflow changed): the step "Install
  with the skills CLI" passes on skills CLI 1.9.0, which `ci.install.yml` now
  shares with `ci.yml`; it was checked on 1.7.0. If the layout of
  `.claude/skills` or `.agents/skills` moved, fix the paths, or pin 1.7.0
  back here with the reason.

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
