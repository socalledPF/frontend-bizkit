export type UiLibrary = 'element-plus' | 'naive' | 'vant'

/** `page` is one page to start from; `admin` a whole RuoYi admin with login and menus. */
export type ProjectTemplate = 'page' | 'admin'

export interface TemplateOptions {
  name: string
  ui: UiLibrary
  ruoyi: boolean
  template?: ProjectTemplate
  /** Version range for every @hotshoe package (they are released together). */
  kitVersion: string
}

const libraries = {
  'element-plus': {
    package: 'element-plus',
    version: '^2.9.0',
    adapter: 'elementPlusAdapter',
    css: ["import 'element-plus/dist/index.css'"]
  },
  naive: { package: 'naive-ui', version: '^2.40.0', adapter: 'naiveAdapter', css: [] },
  vant: {
    package: 'vant',
    version: '^4.9.0',
    adapter: 'vantAdapter',
    css: ["import 'vant/lib/index.css'"]
  }
} as const

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

export function packageJson({ name, ui, ruoyi, template, kitVersion }: TemplateOptions) {
  const library = libraries[ui]
  const dependencies: Record<string, string> = {
    '@hotshoe/core': kitVersion,
    '@hotshoe/request': kitVersion,
    '@hotshoe/shared': kitVersion,
    '@hotshoe/vue': kitVersion,
    [`@hotshoe/${ui}`]: kitVersion,
    axios: '^1.7.0',
    [library.package]: library.version,
    vue: '^3.5.0'
  }
  if (ruoyi) dependencies['@hotshoe/adapter-ruoyi'] = kitVersion
  if (template === 'admin') Object.assign(dependencies, { pinia: '^3.0.0', 'vue-router': '^4.5.0' })
  return json({
    name,
    private: true,
    version: '0.1.0',
    type: 'module',
    scripts: { dev: 'vite', build: 'vue-tsc --noEmit && vite build', preview: 'vite preview' },
    dependencies: Object.fromEntries(Object.entries(dependencies).sort()),
    devDependencies: {
      ...(template === 'admin' && { '@types/node': '^22.0.0' }),
      '@vitejs/plugin-vue': '^6.0.0',
      typescript: '~5.9.0',
      vite: '^8.1.0',
      'vue-tsc': '^3.3.0'
    }
  })
}

export function indexHtml({ name, ui }: TemplateOptions) {
  const viewport =
    ui === 'vant'
      ? 'width=device-width, initial-scale=1.0, viewport-fit=cover'
      : 'width=device-width, initial-scale=1.0'
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="${viewport}" />
    <title>${name}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`
}

export const viteConfig = `import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    // Forward API calls to the backend during development (RuoYi listens on 8080).
    proxy: { '/dev-api': { target: 'http://localhost:8080', rewrite: (path) => path.slice(8) } }
  }
})
`

export const tsconfig = json({
  compilerOptions: {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    strict: true,
    jsx: 'preserve',
    skipLibCheck: true,
    noEmit: true,
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    types: ['vite/client']
  },
  include: ['src/**/*.ts', 'src/**/*.vue', 'vite.config.ts']
})

export const envDts = '/// <reference types="vite/client" />\n'

export function mainTs({ ui }: TemplateOptions) {
  const library = libraries[ui]
  return `import { createApp } from 'vue'
${library.css.join('\n')}${library.css.length ? '\n' : ''}import '@hotshoe/${ui}/style.css'
import { createHotshoe } from '@hotshoe/vue'
import { ${library.adapter} } from '@hotshoe/${ui}'
import App from './App.vue'
import { host } from './hotshoe'

createApp(App)
  .use(createHotshoe({ adapter: ${library.adapter}(), ...host }))
  .mount('#app')
`
}

export function hotshoeTs({ ruoyi }: TemplateOptions) {
  if (ruoyi) {
    return `import { createRequest } from '@hotshoe/request'
import {
  ruoyiDictLoader,
  ruoyiPermission,
  ruoyiRequestAdapter,
  ruoyiUploader
} from '@hotshoe/adapter-ruoyi'
import type { HotshoeOptions } from '@hotshoe/vue'

/** Replace with your auth store; RuoYi stores the token in a cookie named Admin-Token. */
const getToken = () => localStorage.getItem('Admin-Token')

export const request = createRequest({
  baseURL: '/dev-api',
  timeout: 10_000,
  adapter: ruoyiRequestAdapter({
    getToken,
    // The template has no login page: send the user to yours here. Until then, sign in to RuoYi
    // and copy its token into localStorage.
    onUnauthorized: () => console.warn('RuoYi answered 401: set Admin-Token in localStorage.'),
    onError: (message) => console.error(message)
  })
})

/** Host capabilities for createHotshoe: dictionaries, uploads and the user's grants. */
export const host = {
  dict: ruoyiDictLoader(request),
  upload: ruoyiUploader(request),
  permission: ruoyiPermission({
    // Replace with your user store, e.g. () => useUserStore().permissions
    permissions: () => ['*:*:*'],
    roles: () => ['admin']
  })
} satisfies Partial<HotshoeOptions>
`
  }
  return `import { createRequest } from '@hotshoe/request'
import type { HotshoeOptions } from '@hotshoe/vue'

export const request = createRequest({
  baseURL: '/dev-api',
  timeout: 10_000,
  adapter: {
    getToken: () => localStorage.getItem('token'),
    onError: (message) => console.error(message)
  }
})

/** Host capabilities for createHotshoe; fill in dictionaries, uploads and grants as needed. */
export const host = {
  dict: async (type: string) => request.get(\`/dict/\${type}\`),
  permission: { permissions: () => ['*:*:*'] }
} satisfies Partial<HotshoeOptions>
`
}

const passwordField = `  {
    prop: 'password',
    label: '用户密码',
    valueType: 'password',
    rules: [{ required: true }, { min: 5 }, { max: 20 }],
    table: false,
    detail: false,
    // Set when the user is created; RuoYi changes it later through /system/user/resetPwd.
    visible: (model) => !model.userId
  },
`

export function userSchemaTs({ ruoyi }: TemplateOptions) {
  return `import { defineSchema } from '@hotshoe/core'
${ruoyi ? "import { ruoyiDateRange } from '@hotshoe/adapter-ruoyi'\n" : ''}
export interface User {
  userId?: number
  userName: string
  nickName: string
${ruoyi ? '  password?: string\n' : ''}  phonenumber: string
  status: string
  createTime?: string
}

export const userSchema = defineSchema<User>([
  { prop: 'userId', label: '用户编号', form: false, list: false, detail: false },
  { prop: 'userName', label: '用户名称', rules: [{ required: true }, { max: 30 }], query: true },
  { prop: 'nickName', label: '用户昵称', rules: [{ required: true }] },
${ruoyi ? passwordField : ''}  { prop: 'phonenumber', label: '手机号码', rules: [{ format: 'mobile' }], query: true },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    dict: 'sys_normal_disable',
    defaultValue: '0',
    query: true
  },
  {
    prop: 'createTime',
    label: '创建时间',
    form: false,
    table: { format: 'datetime', width: 180 },
    query: { valueType: 'dateRange' }${ruoyi ? ',\n    transform: ruoyiDateRange()' : ''}
  }
])
`
}

/** npm leaves files of this name out of a package, so it cannot live in the templates folder. */
export const gitignore = `node_modules
dist
*.local
*.log
.DS_Store
`

const wholeResponse = `
/** RuoYi sends a user's posts and roles beside \`data\`, and requests resolve to \`data\` only. */
const wholeResponse = {
  transformResponse: (body: string, _headers: unknown, status?: number) => {
    // A gateway's error page is not JSON: leave it to the request's own message.
    if (status !== 200) return body
    const response = JSON.parse(body)
    return { code: response.code, msg: response.msg, data: response }
  }
}
`

const userDetail = `
  // Saving a user replaces their posts and roles with the ones sent: without this, any edit
  // would remove them all.
  detail: async ({ userId }) => {
    const { data, postIds, roleIds } = await request.get<{
      data: User
      postIds: number[]
      roleIds: number[]
    }>(\`/system/user/\${userId}\`, wholeResponse)
    return { ...data, postIds, roleIds }
  },`

export function userApiTs({ ruoyi }: TemplateOptions, host = '../../hotshoe') {
  return `import type { CrudApi } from '@hotshoe/vue'
${ruoyi ? "import { ruoyiExport } from '@hotshoe/adapter-ruoyi'\n" : ''}import { request } from '${host}'
import type { User } from './schema'
${ruoyi ? wholeResponse : ''}
/** ${ruoyi ? "RuoYi's /system/user endpoints" : 'Adjust the endpoints to your backend'}. */
export const userApi: CrudApi<User> = {
  list: (params, { signal }) => request.get('/system/user/list', { params, signal }),${ruoyi ? userDetail : ''}
  create: (payload) => request.post('/system/user', payload),
  update: (payload) => request.put('/system/user', payload),
  remove: (rows) => request.delete(\`/system/user/\${rows.map((row) => row.userId).join(',')}\`)${ruoyi ? ",\n  export: ruoyiExport(request, '/system/user/export', { fileName: '用户.xlsx' })" : ''}
}
`
}

export const userPageVue = `<script setup lang="ts">
import { HsCrudPage } from '@hotshoe/vue'
import { userApi } from './api'
import { userSchema } from './schema'
</script>

<template>
  <HsCrudPage
    :schema="userSchema"
    :api="userApi"
    entity="用户"
    row-key="userId"
    title-prop="userName"
    :permissions="{
      create: 'system:user:add',
      update: 'system:user:edit',
      remove: 'system:user:remove',
      export: 'system:user:export'
    }"
  />
</template>
`

export const appVue = `<script setup lang="ts">
import { HsProvider } from '@hotshoe/vue'
import UserPage from './views/user/UserPage.vue'
</script>

<template>
  <HsProvider>
    <main class="app">
      <h1>用户管理</h1>
      <UserPage />
    </main>
  </HsProvider>
</template>

<style>
body {
  margin: 0;
  background: #f5f7fa;
}

.app {
  max-width: 1200px;
  margin: 0 auto;
  padding: 16px;
}
</style>
`
