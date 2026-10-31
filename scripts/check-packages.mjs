import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bin, getPublishablePackages, packPackage, rootDir } from './package-utils.mjs'

const requested = new Set(process.argv.slice(2))
const packages = (await getPublishablePackages()).filter(
  ({ manifest }) => requested.size === 0 || requested.has(manifest.name)
)

for (const { directory, manifest } of packages) {
  if (!existsSync(resolve(directory, 'dist'))) {
    throw new Error(`${manifest.name} has not been built`)
  }

  console.log(`\nChecking ${manifest.name}`)
  const destination = mkdtempSync(join(tmpdir(), 'hotshoe-pack-'))
  try {
    const tarball = packPackage(directory, destination)
    execFileSync(bin('publint'), [tarball, '--strict'], { cwd: rootDir, stdio: 'inherit' })
    const attwArgs = [tarball, '--profile', 'esm-only']
    if (manifest.exports?.['./style.css']) {
      attwArgs.push('--exclude-entrypoints', './style.css')
    }
    execFileSync(bin('attw'), attwArgs, { cwd: rootDir, stdio: 'inherit' })
  } finally {
    rmSync(destination, { recursive: true, force: true })
  }
}

console.log(`\nValidated ${packages.length} publishable packages.`)
