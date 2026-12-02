// The hero and the tiers of the page: site copy, written by hand (hub
// contract §5.5). What a person reads about a tool is not here: it arrives
// with the tool's publication in catalog/<tool>/index.json, or the maintainer
// keeps it there by hand. catalog.mjs checks this file: a problem in it stops
// the build.
//
// The tier of a tool comes from its record: products are active and have a
// site of their own; tools and libraries are active without one, templates
// and experiments; just published is a tool without a record yet; earlier are
// legacy, forked, archived and personal tools, collapsed. Inside a tier the
// latest release comes first.

// The install terminal of the hero: at most three tools, in this order. A
// name with neither a plugin nor a record stops the build; a tool that is
// not published yet, or left out, is skipped with a warning. A hero tool
// keeps its card in its tier: the card carries the skills and the history.
export const HERO = ['indexit', 'maintainer', 'reminders']

export const TIERS = [
  {
    id: 'products',
    eyebrow: 'PRODUCTS',
    lead: 'Tools with a site of their own, latest release first.',
  },
  {
    id: 'tools',
    eyebrow: 'TOOLS AND LIBRARIES',
    lead: 'Smaller tools, templates and experiments, one line each.',
  },
  {
    id: 'new',
    eyebrow: 'JUST PUBLISHED',
    lead: 'Published, not described yet: what the plugin says about itself, until a release brings its card.',
  },
  {
    id: 'earlier',
    eyebrow: 'EARLIER, FORKS AND VENDORED',
    lead: 'Legacy, forked, archived and personal tools. Their skills still install.',
    collapsed: true,
  },
]
