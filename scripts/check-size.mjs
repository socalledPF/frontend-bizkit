import { gzipSync } from 'node:zlib'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { listFiles, rootDir } from './package-utils.mjs'

// Gzip budgets per package: all emitted JS together, plus the extracted stylesheet.
const KiB = 1024
const budgets = {
  shared: { js: 1 * KiB },
  utils: { js: 4 * KiB },
  request: { js: 4 * KiB },
  // Raised from 2 KiB for the helpers around stored file paths and whole responses.
  'adapter-ruoyi': { js: 2.5 * KiB },
  theme: { js: 3 * KiB },
  // Raised from 6 and 12 KiB for contract v5 (option trees, remote search, table settings),
  // vue to 17 KiB for v6's page components, to 19 KiB for v7's sub tables, to 20 KiB for the
  // busy rows of HsCrudPage and to 21 KiB for its row actions and form sections; core to 7.5 KiB
  // for the texts that go with them.
  core: { js: 7.5 * KiB },
  vue: { js: 21 * KiB },
  'charts-core': { js: 5 * KiB },
  // echarts is a peer dependency and not counted.
  charts: { js: 8 * KiB, css: 2 * KiB },
  // Raised from 10 KiB when the header and panel frames arrived (geometry drawn in JS).
  screen: { js: 12 * KiB, css: 3 * KiB },
  // Raised from 12 KiB with v7: each adapter now draws an editable sub table.
  'element-plus': { js: 14 * KiB, css: 2 * KiB },
  naive: { js: 14 * KiB, css: 2 * KiB },
  // Raised from 12 KiB for the eight v5 field types, drawn as mobile sheets.
  vant: { js: 14 * KiB, css: 2 * KiB }
}

const format = (bytes) => `${(bytes / KiB).toFixed(2)} KiB`
let failed = false

function report(label, size, limit) {
  const ok = size <= limit
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${format(size)} / ${format(limit)} gzip`)
  failed ||= !ok
}

for (const [name, budget] of Object.entries(budgets)) {
  const dist = resolve(rootDir, 'packages', name, 'dist')
  const files = await listFiles(dist, (file) => file.endsWith('.js'))
  const js = await Promise.all(files.sort().map((file) => readFile(file, 'utf8')))
  report(`@hotshoe/${name} js`, gzipSync(js.join('\n')).byteLength, budget.js)
  if (budget.css) {
    const css = await readFile(resolve(dist, 'style.css'))
    report(`@hotshoe/${name} css`, gzipSync(css).byteLength, budget.css)
  }
}

if (failed) process.exitCode = 1
