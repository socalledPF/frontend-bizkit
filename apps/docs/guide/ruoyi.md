# 对接 RuoYi

`@hotshoe/adapter-ruoyi` 提供 RuoYi（含 RuoYi-Vue-Plus）后端约定的实现，只依赖 `@hotshoe/shared` 与 `@hotshoe/request`。

```bash
pnpm add @hotshoe/request @hotshoe/adapter-ruoyi axios
```

## 一次性配置

```ts
import { createRequest } from '@hotshoe/request'
import {
  ruoyiDictLoader,
  ruoyiPermission,
  ruoyiRequestAdapter,
  ruoyiUploader
} from '@hotshoe/adapter-ruoyi'
import { createHotshoe } from '@hotshoe/vue'
import { elementPlusAdapter } from '@hotshoe/element-plus'
import { getToken } from '@/utils/auth'
import useUserStore from '@/store/modules/user'

export const request = createRequest({
  baseURL: import.meta.env.VITE_APP_BASE_API,
  timeout: 10_000,
  adapter: ruoyiRequestAdapter({
    getToken,
    onUnauthorized: () =>
      useUserStore()
        .logOut()
        .then(() => (location.href = '/index')),
    onError: (message) => ElMessage.error(message)
  })
})

app.use(
  createHotshoe({
    adapter: elementPlusAdapter(),
    dict: ruoyiDictLoader(request), // /system/dict/data/type/{type}
    upload: ruoyiUploader(request), // /common/upload
    permission: ruoyiPermission({
      permissions: () => useUserStore().permissions,
      roles: () => useUserStore().roles
    })
  })
)
```

会话过期（`code` 401 或 HTTP 401）时只调用 `onUnauthorized`，不再调用 `onError`，避免每个失败的请求各弹一条提示。会话过期时往往有多个请求同时失败；若要像 RuoYi 一样弹出“重新登录”确认框，用一个标记只弹一次，并且不要在 `onUnauthorized` 里等待用户的选择（请求会在它结束后才失败）。

配置了 `refreshToken` 时，可以在里面用同一个 `request` 请求刷新接口（`refreshToken: () => request.post('/auth/refresh')`）：这个请求自己返回 401 时不会再次刷新，而是按会话过期处理。要在第一个 `await` 之前发出它；如果必须先等待别的操作，请改用另一个请求实例，否则它会一直等待自己。

弹出“重新登录”确认框的写法：

```ts
let relogin = false
function onUnauthorized() {
  if (relogin) return
  relogin = true
  ElMessageBox.confirm('登录状态已过期，您可以继续留在该页面，或者重新登录', '系统提示', {
    confirmButtonText: '重新登录',
    type: 'warning'
  })
    .then(() =>
      useUserStore()
        .logOut()
        .then(() => (location.href = '/index'))
    )
    .catch(() => undefined)
    .finally(() => (relogin = false))
}
```

| 函数                  | 作用                                                                                                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ruoyiRequestAdapter` | 成功码 `200`，`401` 视为登录失效；把导入失败报告里的 HTML 转成纯文本再交给 `onError`；其余选项原样合并                                                                                                           |
| `ruoyiDictLoader`     | `dictLabel` / `dictValue` → 选项，`listClass` → 标签颜色，`status === '1'` → 禁用                                                                                                                                |
| `ruoyiUploader`       | multipart 上传并上报进度；兼容 RuoYi（`url`、`originalFilename`）与 RuoYi-Vue-Plus（`data.ossId`）的响应；`timeout` 单独设置超时，传大文件时不受普通接口的限制                                                   |
| `ruoyiPermission`     | `*:*:*` 拥有全部权限，`admin` 通过全部角色检查                                                                                                                                                                   |
| `ruoyiDateRange`      | 日期范围 → `params[beginTime]` / `params[endTime]`，结束日补到 `23:59:59`，否则带时分的字段会漏掉当天的记录；键名可传入，如 `ruoyiDateRange('beginLoginTime', 'endLoginTime')`，几个字段都写入 `params` 时会合并 |
| `ruoyiExport`         | 以表单编码 POST 查询条件并下载，配合 `useDownload`                                                                                                                                                               |

## 列表页

RuoYi 的列表接口返回 `{ code, rows, total }`，`useTable` 默认即可识别；日期范围用 `ruoyiDateRange` 转换：

```ts
const schema = defineSchema<User>([
  { prop: 'userName', label: '用户名称', query: true },
  { prop: 'status', label: '状态', valueType: 'select', dict: 'sys_normal_disable', query: true },
  {
    prop: 'createTime',
    label: '创建时间',
    form: false,
    query: { valueType: 'dateRange', transform: ruoyiDateRange() }
  }
])

const query = useForm({ schema, view: 'query' })
const table = useTable<User>({
  request: (params, { signal }) => request.get('/system/user/list', { params, signal }),
  params: () => query.getPayload({ omitEmpty: true })
})
const exporter = useDownload(ruoyiExport(request, '/system/user/export', { fileName: '用户.xlsx' }))
```

导出按钮：`exporter.run(query.getPayload({ omitEmpty: true }))`。

可排序的列（`table: { sortable: true }`）按 RuoYi 的 `PageDomain` 发送 `orderByColumn`（属性名，后端转成下划线列名）与 `isAsc`（`asc` / `desc`），不需要额外配置；部门、菜单这类树形列表用 `listToTree(rows, { idKey: 'deptId', parentKey: 'parentId' })` 组装后交给 `HsProTable`。

## 文件路径

RuoYi 存的是 `/profile/upload/...` 这样的路径，多个用逗号分隔；要加上接口前缀才能访问，而上传字段的值是文件列表。`ruoyiFiles` 负责转换：

```ts
const files = ruoyiFiles('/dev-api') // 与 createRequest 的 baseURL 相同

// createHotshoe：保存路径。响应里的 url 是后端自己拼的地址，经过代理就打不开。
const upload = ruoyiUploader(request, { timeout: 120_000, mapResponse: files.mapResponse })

// schema：记录里的路径 ⇄ 上传字段的值
const photo = {
  prop: 'photoImage',
  label: '照片',
  valueType: 'upload',
  parse: ({ photoImage }) => files.toItems(photoImage),
  transform: (value) => ({ photoImage: files.toPaths(value) })
}

// 其他地方显示图片
files.url(row.photoImage) // '/dev-api/profile/upload/...'
```

这只适用于 RuoYi 自带的本地存储；RuoYi-Vue-Plus 存的是 `ossId`，不需要它。

## 编辑用户

`PUT /system/user` 先清空用户的角色和岗位，再写入提交的 `roleIds`、`postIds`；没有提交就等于全部移除。所以编辑前要取详情，把现有的带上。

详情接口又把这两个字段放在 `data` 之外，而 `request` 只返回 `data`。请求时带上 `ruoyiWholeResponse`，拿到的就是整个响应；还要传 `params` 等选项时，用 `{ ...ruoyiWholeResponse, params }` 合并：

```ts
import { ruoyiWholeResponse } from '@hotshoe/adapter-ruoyi'

export const userApi: CrudApi<User> = {
  // …
  detail: async ({ userId }) => {
    const { data, postIds, roleIds } = await request.get<{
      data: User
      postIds: number[]
      roleIds: number[]
    }>(`/system/user/${userId}`, ruoyiWholeResponse)
    return { ...data, postIds, roleIds }
  }
}
```

脚手架和 `hotshoe-codegen` 生成的用户页已经这样写。用 0.1.2 及更早版本生成的没有 `detail`，要自己加上。
