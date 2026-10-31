// Publishes the packages of the fixed release group that the registry does not have yet, under
// the given dist-tag. pnpm packs them (rewriting `workspace:*` to the released version) and npm
// publishes the tarballs, since npm performs the trusted publishing (OIDC) exchange.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  getPublishablePackages,
  isPublished,
  packPackage,
  registry,
  withNpmAuth
} from './package-utils.mjs'

const tag = process.argv[2]
if (!tag) throw new Error('Usage: node scripts/publish-release.mjs <dist-tag>')

const packages = await getPublishablePackages()
const unversioned = packages.filter(({ manifest }) => manifest.version === '0.0.0')
if (unversioned.length > 0) {
  throw new Error(
    `Merge the release PR first; still at 0.0.0: ${unversioned.map(({ manifest }) => manifest.name).join(', ')}`
  )
}

const destination = mkdtempSync(join(tmpdir(), 'hotshoe-release-'))
try {
  withNpmAuth((auth) => {
    for (const { directory, manifest } of packages) {
      const target = `${manifest.name}@${manifest.version}`
      if (isPublished(target)) {
        console.log(`${target} is already published`)
        continue
      }
      const tarball = packPackage(directory, destination)
      execFileSync(
        'npm',
        ['publish', tarball, '--tag', tag, '--access', 'public', '--registry', registry, ...auth],
        { stdio: 'inherit' }
      )
    }
  })
} finally {
  rmSync(destination, { recursive: true, force: true })
}
