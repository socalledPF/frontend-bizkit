// vite-plugin-dts keeps extensionless relative specifiers, which NodeNext consumers cannot
// resolve. Append `.js` (TypeScript maps it back to the sibling `.d.ts`/`.vue.d.ts`).
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { listFiles } from './package-utils.mjs'

function normalizeSpecifier(specifier) {
  if (/\.(?:[cm]?js|json|css)$/.test(specifier)) return specifier
  return `${specifier}.js`
}

const directory = resolve(process.argv[2] || 'dist')
for (const file of await listFiles(directory, (name) => name.endsWith('.d.ts'))) {
  const source = await readFile(file, 'utf8')
  const normalized = source.replace(
    /(from\s+|import\s*\()(['"])(\.{1,2}\/[^'"]+)\2/g,
    (_match, prefix, quote, specifier) =>
      `${prefix}${quote}${normalizeSpecifier(specifier)}${quote}`
  )
  if (normalized !== source) await writeFile(file, normalized)
}
