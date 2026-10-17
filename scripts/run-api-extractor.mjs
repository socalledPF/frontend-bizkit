import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { bin, getPublishablePackages, rootDir } from './package-utils.mjs'

const local = process.argv.includes('--local')

for (const { directory, manifest } of await getPublishablePackages()) {
  const config = resolve(directory, 'api-extractor.json')
  if (!existsSync(config)) continue
  mkdirSync(resolve(directory, 'etc'), { recursive: true })
  console.log(`\nAPI report: ${manifest.name}`)
  execFileSync(bin('api-extractor'), ['run', ...(local ? ['--local'] : []), '--config', config], {
    cwd: rootDir,
    stdio: 'inherit'
  })
}
