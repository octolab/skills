# Self-control

Open checks that outlive a working session: things to look at later, decisions
that are waiting, and follow-ups that still need an issue. Each item says when
to look, what proves it and what to do if it fails. An item is removed once it
is proven or moved into an issue.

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
