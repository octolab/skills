# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

## Watch

### The transition to contract 1

- [ ] **When indexit, maintainer and reminders publish with the skills-action
  of contract 1**: each publication writes a `published` card, its
  `neighbors` and the file of its version (`history/<tool>/<tag>.json`);
  Documentation delivery deploys and the page of the tool lists the
  version. Once `vet` in the mode of the transition names no tool in its
  warnings and `vet --mode strict` passes on main, switch `mode: transition`
  to `mode: strict` in `.github/actions/reader/action.yml`.
  Verify both CI and Documentation delivery with the shared reader. If
  either fails, keep transition mode and investigate the failing records.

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
