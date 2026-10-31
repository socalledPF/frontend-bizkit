import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const { compilerOptions } = JSON.parse(readFileSync(`${root}tsconfig.base.json`, 'utf8')) as {
  compilerOptions: { paths: Record<string, [string]> }
}

/**
 * Apps resolve kit packages to source for instant HMR. Only exact package names are aliased,
 * so subpaths such as `@hotshoe/element-plus/style.css` still resolve to the built package.
 */
export const hotshoeSourceAlias = Object.entries(compilerOptions.paths).map(([name, [target]]) => ({
  find: new RegExp(`^${name.replace('/', '\\/')}$`),
  replacement: `${root}${target}`
}))
