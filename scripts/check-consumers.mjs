// Installs the packed tarballs into isolated, non-workspace projects and proves each adapter
// works for real consumers: Node ESM import, NodeNext type resolution and a Vite build.
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { bin, getPublishablePackages, packPackage, rootDir } from './package-utils.mjs'

const fixtures = [
  {
    name: 'element-plus',
    adapter: 'elementPlusAdapter',
    library: 'element-plus',
    css: 'element-plus/dist/index.css'
  },
  { name: 'naive', adapter: 'naiveAdapter', library: 'naive-ui' },
  { name: 'vant', adapter: 'vantAdapter', library: 'vant', css: 'vant/lib/index.css' }
]
const selected = process.env.HOTSHOE_CONSUMER
const packages = await getPublishablePackages()
const workspace = mkdtempSync(join(tmpdir(), 'hotshoe-consumers-'))
const tarballs = new Map()

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' })

function link(target, destination) {
  mkdirSync(dirname(destination), { recursive: true })
  symlinkSync(realpathSync(target), destination, 'junction')
}

/** Peers come from the workspace install, or from a fresh install when versions are pinned. */
function resolvePeers(fixture) {
  if (!process.env.HOTSHOE_TEST_VUE_VERSION && !process.env.HOTSHOE_TEST_UI_VERSION) {
    return {
      vue: resolve(rootDir, 'packages/vue/node_modules/vue'),
      axios: resolve(rootDir, 'packages/request/node_modules/axios'),
      echarts: resolve(rootDir, 'packages/charts/node_modules/echarts'),
      [fixture.library]: resolve(
        rootDir,
        `packages/${fixture.name}/node_modules/${fixture.library}`
      )
    }
  }
  const directory = join(workspace, `${fixture.name}-peers`)
  mkdirSync(directory, { recursive: true })
  const dependencies = {
    vue: process.env.HOTSHOE_TEST_VUE_VERSION || 'latest',
    axios: '^1.7.0',
    echarts: '^6.0.0',
    [fixture.library]: process.env.HOTSHOE_TEST_UI_VERSION || 'latest'
  }
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ private: true, dependencies }))
  run('npm', ['install', '--no-package-lock', '--no-audit', '--no-fund'], directory)
  return Object.fromEntries(
    Object.keys(dependencies).map((name) => [name, join(directory, 'node_modules', name)])
  )
}

function verify(fixture) {
  const directory = join(workspace, fixture.name)
  const modules = join(directory, 'node_modules')
  mkdirSync(modules, { recursive: true })

  for (const { manifest } of packages) {
    const target = join(modules, ...manifest.name.split('/'))
    mkdirSync(target, { recursive: true })
    run('tar', ['-xzf', tarballs.get(manifest.name), '-C', target, '--strip-components=1'])
  }
  for (const [name, path] of Object.entries(resolvePeers(fixture))) {
    if (!existsSync(path)) throw new Error(`Missing consumer peer ${name} at ${path}`)
    link(path, join(modules, ...name.split('/')))
  }

  const adapterPackage = `@hotshoe/${fixture.name}`
  run(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `
import { HsField, HsPermission, HsProForm, createHotshoe, useDownload, useForm, useTable, useUpload } from '@hotshoe/vue'
import { createModel, defineSchema } from '@hotshoe/core'
import { BUILTIN_VALUE_TYPES } from '@hotshoe/shared'
import { createRequest } from '@hotshoe/request'
import { formatMoney } from '@hotshoe/utils'
import { defineMetrics, formatMetric } from '@hotshoe/charts-core'
import { toElementPlusVars } from '@hotshoe/theme'
import { ruoyiDictLoader, ruoyiPermission, ruoyiRequestAdapter, ruoyiUploader } from '@hotshoe/adapter-ruoyi'
import { ${fixture.adapter} } from '${adapterPackage}'
const client = createRequest({ adapter: ruoyiRequestAdapter() })
const kit = createHotshoe({
  adapter: ${fixture.adapter}(),
  theme: { colorPrimary: '#123456' },
  dict: ruoyiDictLoader(client),
  upload: ruoyiUploader(client),
  permission: ruoyiPermission({ permissions: () => ['system:user:add'] })
})
const missing = BUILTIN_VALUE_TYPES.filter((type) => !kit.resolveField(type))
const model = createModel(defineSchema([{ prop: 'name', label: 'Name', defaultValue: 'x' }]))
const checks = [
  kit.adapter.name === '${fixture.name}',
  missing.length === 0,
  Boolean(HsField && HsProForm && HsPermission && useForm && useTable && useUpload && useDownload),
  kit.can('system:user:add') && !kit.can('system:user:remove'),
  model.name === 'x',
  typeof createRequest().get === 'function',
  formatMoney(1234) === '1,234.00',
  formatMetric(defineMetrics({ sales: { label: 'Sales', unit: '单' } }).sales, 12900) === '1.3万单',
  toElementPlusVars(kit.theme)['--el-color-primary'] === '#123456'
]
if (checks.includes(false)) throw new Error('ESM consumer failed for ${adapterPackage}: ' + checks)
`
    ],
    directory
  )

  writeFileSync(
    join(directory, 'consumer.ts'),
    `
import {
  createHotshoe,
  useForm,
  useTable,
  type FieldComponentProps,
  type FormController,
  type TableController,
  type UIAdapter
} from '@hotshoe/vue'
import { defineSchema } from '@hotshoe/core'
import type { FieldSchema } from '@hotshoe/shared'
import { createRequest, type RequestClient } from '@hotshoe/request'
import type { ThemeTokens } from '@hotshoe/theme'
import { HsTrendChart, useChartData, type ChartDataController } from '@hotshoe/charts'
import { createTrendOption, type MetricInput } from '@hotshoe/charts-core'
import { createRealtimeHub, layoutStage, type RealtimeTopic } from '@hotshoe/screen'
import { ${fixture.adapter} } from '${adapterPackage}'

interface User { id: number; name: string; enabled: boolean }
const schema: FieldSchema<User>[] = defineSchema<User>([
  { prop: 'name', label: 'Name', rules: [{ required: true }], query: true },
  { prop: 'enabled', label: 'Enabled', valueType: 'switch' }
])
const adapter: UIAdapter = ${fixture.adapter}()
const props: FieldComponentProps = { modelValue: 'x', readonly: true }
const client: RequestClient = createRequest()
const theme: Partial<ThemeTokens> = { colorPrimary: '#000000' }
const makeForm = (): FormController<User> => useForm<User>({ schema })
const makeTable = (): TableController<User> =>
  useTable<User>({ request: (params, { signal }) => client.get('/users', { params, signal }) })
const metric: MetricInput = { label: 'Sales', format: 'money' }
const makeChart = (): ChartDataController<number[]> => useChartData({ request: async () => [1, 2] })
const option = createTrendOption({ data: [], dimension: 'day', series: [{ key: 'sales' }] })
const hub = createRealtimeHub<{ topic: string; data: number }>({ type: 'websocket', url: 'wss://x' })
const follow = (): RealtimeTopic<number> => hub.useTopic<number>('orders')
const stage = layoutStage({ width: 3840, height: 2160 }, { width: 1920, height: 1080 }, 'fit')
void [createHotshoe({ adapter, theme }), schema, props, makeForm, makeTable, HsTrendChart, metric, makeChart, option, follow, stage]
`
  )
  writeFileSync(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        lib: ['ES2022', 'DOM']
      },
      include: ['consumer.ts']
    })
  )
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ private: true, type: 'module' }))
  run(bin('tsc'), ['-p', 'tsconfig.json'], directory)

  writeFileSync(
    join(directory, 'index.html'),
    '<!doctype html><html><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>'
  )
  writeFileSync(
    join(directory, 'main.js'),
    `
import { createApp, h } from 'vue'
${fixture.css ? `import '${fixture.css}'` : ''}
import '${adapterPackage}/style.css'
import '@hotshoe/charts/style.css'
import '@hotshoe/screen/style.css'
import { HsField, HsProvider, createHotshoe } from '@hotshoe/vue'
import { HsTrendChart } from '@hotshoe/charts'
import { HsScreen } from '@hotshoe/screen'
import { ${fixture.adapter} } from '${adapterPackage}'
const chart = h(HsTrendChart, { data: [{ day: 'Mon', sales: 1 }], dimension: 'day', series: [{ key: 'sales' }] })
const field = () => [h(HsField, { valueType: 'text', readonly: true }), chart, h(HsScreen, null, () => 'screen')]
const kit = createHotshoe({ adapter: ${fixture.adapter}() })
const root = kit.resolveComponent('Provider') ? () => h(HsProvider, null, { default: field }) : field
createApp({ render: root }).use(kit).mount('#app')
`
  )
  run(
    process.execPath,
    [resolve(rootDir, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error'],
    directory
  )
  const assets = join(directory, 'dist', 'assets')
  const css = readdirSync(assets)
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(assets, file), 'utf8'))
    .join('\n')
  if (!css.includes('.hs-field-readonly')) {
    throw new Error(`${adapterPackage}/style.css did not reach the consumer bundle`)
  }
  if (!css.includes('.hs-chart')) {
    throw new Error('@hotshoe/charts/style.css did not reach the consumer bundle')
  }
  if (!css.includes('.hs-screen')) {
    throw new Error('@hotshoe/screen/style.css did not reach the consumer bundle')
  }
  console.log(`Validated isolated ${fixture.name} consumer.`)
}

try {
  const destination = join(workspace, 'tarballs')
  mkdirSync(destination)
  for (const { directory, manifest } of packages) {
    tarballs.set(manifest.name, packPackage(directory, destination))
  }
  for (const fixture of fixtures) {
    if (!selected || selected === fixture.name) verify(fixture)
  }
} finally {
  rmSync(workspace, { recursive: true, force: true })
}
