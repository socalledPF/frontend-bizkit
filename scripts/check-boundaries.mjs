// Enforces the layering in the built output, where lint rules cannot see re-exports or
// accidentally bundled code: protocol/core/vue stay UI-free, adapters stay single-library.
import { readFile } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { getPublishablePackages, listFiles, rootDir } from './package-utils.mjs'

const uiLibraries = ['element-plus', 'naive-ui', 'vant']
const adapters = {
  '@hotshoe/element-plus': 'element-plus',
  '@hotshoe/naive': 'naive-ui',
  '@hotshoe/vant': 'vant'
}
const layers = {
  '@hotshoe/shared': [],
  '@hotshoe/utils': [],
  '@hotshoe/theme': [],
  '@hotshoe/request': ['@hotshoe/shared', '@hotshoe/utils'],
  '@hotshoe/adapter-ruoyi': ['@hotshoe/shared', '@hotshoe/request'],
  '@hotshoe/core': ['@hotshoe/shared', '@hotshoe/utils'],
  '@hotshoe/vue': ['@hotshoe/shared', '@hotshoe/core', '@hotshoe/theme', '@hotshoe/utils', 'vue'],
  '@hotshoe/charts-core': ['@hotshoe/shared', '@hotshoe/utils'],
  // echarts is not a kit or UI package, so it needs no entry here.
  '@hotshoe/charts': [
    '@hotshoe/shared',
    '@hotshoe/utils',
    '@hotshoe/core',
    '@hotshoe/theme',
    '@hotshoe/vue',
    '@hotshoe/charts-core',
    'vue'
  ],
  // Screens never reach a UI adapter, not even through @hotshoe/vue directly.
  '@hotshoe/screen': [
    '@hotshoe/shared',
    '@hotshoe/utils',
    '@hotshoe/theme',
    '@hotshoe/charts',
    '@hotshoe/charts-core',
    'vue'
  ]
}
// Node CLIs that emit code as strings; check:scaffold compiles what they emit, so only their
// manifests are checked here: they must not depend on any runtime package.
const tools = ['@hotshoe/create', '@hotshoe/codegen']

const importPattern = /(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g
const packageName = (specifier) =>
  specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]

const failures = []
const runtime = (name) =>
  uiLibraries.includes(name) || name.startsWith('@hotshoe/') || name === 'vue'

for (const { directory, manifest } of await getPublishablePackages()) {
  const tool = tools.includes(manifest.name)
  const allowed = layers[manifest.name]
  const ownLibrary = adapters[manifest.name]
  if (!tool && !allowed && !ownLibrary) {
    failures.push(`${manifest.name} has no layer; add it to scripts/check-boundaries.mjs`)
    continue
  }
  const forbidden = tool
    ? runtime
    : allowed
      ? (name) => !allowed.includes(name) && runtime(name)
      : (name) =>
          (uiLibraries.includes(name) && name !== ownLibrary) ||
          (name in adapters && name !== manifest.name)

  const declared = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
  for (const name of declared.filter(forbidden)) {
    failures.push(`${manifest.name} declares a dependency on ${name}`)
  }
  if (tool) continue

  const files = await listFiles(resolve(directory, 'dist'), (name) => /\.(?:js|d\.ts)$/.test(name))
  for (const file of files) {
    const source = await readFile(file, 'utf8')
    for (const [, specifier] of source.matchAll(importPattern)) {
      if (specifier.startsWith('.')) continue
      const name = packageName(specifier)
      if (forbidden(name)) failures.push(`${relative(rootDir, file)} imports ${specifier}`)
    }
  }
}

if (failures.length) {
  console.error(`Layer boundary violations:\n${failures.map((line) => `  - ${line}`).join('\n')}`)
  process.exit(1)
}
console.log('Layer boundaries hold for every publishable package.')
