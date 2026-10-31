import { execFileSync } from 'node:child_process'
import { getPublishablePackages, registry, withNpmAuth } from './package-utils.mjs'

const tag = process.argv[2] || 'latest'
const packages = await getPublishablePackages()

withNpmAuth((auth) => {
  for (const { manifest } of packages) {
    const target = `${manifest.name}@${manifest.version}`
    execFileSync('npm', ['view', target, 'version', '--registry', registry], { stdio: 'inherit' })
    execFileSync('npm', ['dist-tag', 'add', target, tag, '--registry', registry, ...auth], {
      stdio: 'inherit'
    })
  }
})
