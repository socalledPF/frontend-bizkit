import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const rootDir = resolve(import.meta.dirname, '..')

export const bin = (name) =>
  resolve(rootDir, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name)

export async function getPublishablePackages() {
  const packagesDir = resolve(rootDir, 'packages')
  const entries = await readdir(packagesDir, { withFileTypes: true })
  const packages = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const directory = resolve(packagesDir, entry.name)
    const manifest = JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8'))
    if (!manifest.private) packages.push({ directory, manifest })
  }

  return packages.sort((left, right) => left.manifest.name.localeCompare(right.manifest.name))
}

export async function listFiles(directory, predicate = () => true) {
  const entries = await readdir(directory, { withFileTypes: true, recursive: true })
  return entries
    .filter((entry) => entry.isFile() && predicate(entry.name))
    .map((entry) => resolve(entry.parentPath, entry.name))
}

/** Packs with pnpm so `workspace:*` is rewritten exactly as it is on publish. */
export function packPackage(directory, destination) {
  const output = execFileSync(
    'corepack',
    ['pnpm', 'pack', '--json', '--pack-destination', destination],
    { cwd: directory, encoding: 'utf8' }
  )
  return JSON.parse(output).filename
}

export const registry = 'https://registry.npmjs.org/'

/**
 * Runs npm registry writes. Releases authenticate through OIDC trusted publishing, which npm
 * tries first; a `NODE_AUTH_TOKEN`, set only until the packages have trusted publishers, is
 * offered through a temporary user config that npm expands itself, so the token never reaches
 * the disk.
 */
export function withNpmAuth(run) {
  if (!process.env.NODE_AUTH_TOKEN) return run([])
  const directory = mkdtempSync(join(tmpdir(), 'hotshoe-npm-'))
  const userconfig = join(directory, '.npmrc')
  writeFileSync(userconfig, '//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}\n')
  try {
    return run(['--userconfig', userconfig])
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

/**
 * Whether `name@version` is on the registry. Only a 404 means it is not; any other failure
 * (network, rate limit, 5xx), which npm has already retried, is thrown: taking it for "not
 * published" would publish an existing version again and stop the release halfway.
 */
export function isPublished(target) {
  try {
    const output = execFileSync('npm', ['view', target, 'version', '--registry', registry], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    })
    return output.trim() !== ''
  } catch (error) {
    const detail = String(error.stderr ?? '')
    if (/\bE404\b/.test(detail)) return false
    throw new Error(`Could not check ${target} on the registry:\n${detail.trim() || error}`)
  }
}
