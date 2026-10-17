import { execFileSync } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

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
