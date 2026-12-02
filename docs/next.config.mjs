import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import nextra from 'nextra'

const withNextra = nextra({ defaultShowCopyCode: true })
const staticExport = process.env.TARGET === 'static'

export default withNextra({
  agentRules: false,
  // catalog.mjs reads the catalog with hub-kit and provenance.mjs of
  // .github/scripts/, outside docs/: Turbopack resolves nothing beyond its
  // root, so the root is the repository, which is small.
  turbopack: { root: join(dirname(fileURLToPath(import.meta.url)), '..') },
  basePath: process.env.BASE_PATH || '',
  trailingSlash: true,
  // Keep explicit slashes on version-like routes such as /changelog/v0.1.0/.
  skipTrailingSlashRedirect: true,
  ...(staticExport && {
    output: 'export',
    distDir: 'dist',
    images: { unoptimized: true },
  }),
})
