// Moves a dist-tag (default `latest`) to the versions of the fixed release group. Every package
// is checked first: moving some of them would leave new dependents on `latest` next to old
// dependencies, so a version missing anywhere stops the run before anything moves.
import { execFileSync } from 'node:child_process'
import { getPublishablePackages, isPublished, registry, withNpmAuth } from './package-utils.mjs'

const tag = process.argv[2] || 'latest'
const targets = (await getPublishablePackages()).map(
  ({ manifest }) => `${manifest.name}@${manifest.version}`
)

const missing = targets.filter((target) => !isPublished(target))
if (missing.length > 0) {
  throw new Error(`Not on the registry, so nothing was moved to ${tag}: ${missing.join(', ')}`)
}

withNpmAuth((auth) => {
  for (const [index, target] of targets.entries()) {
    try {
      execFileSync('npm', ['dist-tag', 'add', target, tag, '--registry', registry, ...auth], {
        stdio: 'inherit'
      })
    } catch (error) {
      // Adding a tag is idempotent, so running the promotion again finishes the group.
      console.error(
        `Moved ${index} of ${targets.length} packages to ${tag}; run the promotion again to move the rest.`
      )
      throw error
    }
  }
})
