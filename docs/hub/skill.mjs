// What the generator reads of a skill: the frontmatter of SKILL.md, in the
// subset of YAML the hub contract allows (AGENTS.md, "Skill"), and the order
// of versions. Copied from docs/catalog.mjs, the site of generation 1, so the
// generator of the redesign loads nothing of it (neither tiers.mjs nor
// hub-kit) and survives its removal.

export function frontmatter(text) {
  const lines = text.split(/\r?\n/)
  if (lines[0] !== '---') throw new Error('SKILL.md must start with a --- frontmatter line')
  const end = lines.indexOf('---', 1)
  if (end < 0) throw new Error('SKILL.md frontmatter has no closing --- line')
  const body = lines.slice(1, end)
  const data = {}
  let i = 0
  const indent = (line) => line.length - line.trimStart().length
  const blank = (line) => line.trim() === ''
  const scalar = (raw) => {
    const v = raw.trim()
    if (v.startsWith('"')) return JSON.parse(v)
    if (v.startsWith("'")) return v.slice(1, -1).replaceAll("''", "'")
    return v
  }
  const block = (style, base) => {
    const out = []
    while (i < body.length && (blank(body[i]) || indent(body[i]) > base)) {
      out.push(blank(body[i]) ? '' : body[i].slice(base + 2))
      i++
    }
    while (out.length && out[out.length - 1] === '') out.pop()
    let joined = out.join('\n')
    if (style.startsWith('>')) {
      joined = ''
      let empty = 0
      for (const line of out) {
        if (line === '') {
          empty++
          continue
        }
        if (joined) joined += empty ? '\n'.repeat(empty) : ' '
        else if (empty) joined += '\n'.repeat(empty)
        joined += line
        empty = 0
      }
    }
    return style.endsWith('-') ? joined : joined + '\n'
  }
  const entries = (base, target) => {
    while (i < body.length) {
      const line = body[i]
      if (blank(line) || line.trimStart().startsWith('#')) {
        i++
        continue
      }
      if (indent(line) < base) return
      const m = line.slice(base).match(/^([A-Za-z0-9_.-]+):(?:[ ]+(.*))?$/)
      if (!m) throw new Error(`SKILL.md: unsupported line: ${line.trim()}`)
      const [, key, rest = ''] = m
      i++
      if (/^[>|]-?$/.test(rest)) target[key] = block(rest, base)
      else if (rest === '') {
        const map = {}
        entries(base + 2, map)
        target[key] = map
      } else target[key] = scalar(rest)
    }
  }
  entries(0, data)
  return data
}

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?$/

function parseVersion(v) {
  const m = SEMVER.exec(v)
  return m ? { core: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split('.') : [] } : null
}

export function compareVersions(a, b) {
  const x = parseVersion(a)
  const y = parseVersion(b)
  if (!x || !y) return a < b ? -1 : a > b ? 1 : 0
  for (let k = 0; k < 3; k++) if (x.core[k] !== y.core[k]) return x.core[k] < y.core[k] ? -1 : 1
  if (!x.pre.length || !y.pre.length) return Math.sign(y.pre.length - x.pre.length)
  for (let k = 0; k < Math.max(x.pre.length, y.pre.length); k++) {
    if (x.pre[k] === undefined) return -1
    if (y.pre[k] === undefined) return 1
    const [p, q] = [x.pre[k], y.pre[k]]
    if (p === q) continue
    const [np, nq] = [/^\d+$/.test(p), /^\d+$/.test(q)]
    if (np && nq) return +p < +q ? -1 : 1
    if (np !== nq) return np ? -1 : 1
    return p < q ? -1 : 1
  }
  return 0
}

