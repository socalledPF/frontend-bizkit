# 对接 RuoYi

`@bizkit/adapter-ruoyi` 提供 RuoYi（含 RuoYi-Vue-Plus）后端约定的实现，只依赖 `@bizkit/shared` 与 `@bizkit/request`。

```bash
pnpm add @bizkit/request @bizkit/adapter-ruoyi axios
```

## 一次性配置

```ts
import { createRequest } from '@bizkit/request'
import {
  ruoyiDictLoader,
  ruoyiPermission,
  ruoyiRequestAdapter,
  ruoyiUploader
} from '@bizkit/adapter-ruoyi'
import { createBizKit } from '@bizkit/vue'
import { elementPlusAdapter } from '@bizkit/element-plus'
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
  createBizKit({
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

| 函数                  | 作用                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| `ruoyiRequestAdapter` | 成功码 `200`，`401` 视为登录失效；其余选项原样合并                                                       |
| `ruoyiDictLoader`     | `dictLabel` / `dictValue` → 选项，`listClass` → 标签颜色，`status === '1'` → 禁用                        |
| `ruoyiUploader`       | multipart 上传并上报进度；兼容 RuoYi（`url`、`originalFilename`）与 RuoYi-Vue-Plus（`data.ossId`）的响应 |
| `ruoyiPermission`     | `*:*:*` 拥有全部权限，`admin` 通过全部角色检查                                                           |
| `ruoyiDateRange`      | 日期范围 → `params[beginTime]` / `params[endTime]`                                                       |
| `ruoyiExport`         | 以表单编码 POST 查询条件并下载，配合 `useDownload`                                                       |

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
    query: { valueType: 'dateRange' },
    transform: ruoyiDateRange()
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
