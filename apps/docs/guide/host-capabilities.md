# 宿主能力

业务组件不直接依赖后端协议、Store 或路由；字典、上传、权限等能力都由宿主在 `createHotshoe` 时提供。

```ts
createHotshoe({
  adapter: elementPlusAdapter(),
  dict: (type) => api.getDict(type), // schema 的 dict 字段
  upload: (file, { signal, onProgress }) => api.upload(file, { signal, onProgress }), // upload 字段
  permission: {
    permissions: () => userStore.permissions,
    roles: () => userStore.roles
  },
  locale: { locale: 'zh-CN' },
  theme: { colorPrimary: '#1d4ed8' }
})
```

对接 RuoYi 时，这些都有现成实现，见[对接 RuoYi](./ruoyi)。

## 字典

`dict` 返回 `FieldOption[]`。同一类型只请求一次并缓存，并发请求会合并；`tone`（`success`、`danger` 等）会让表格、详情里的值显示为对应颜色的标签。页面里也可以直接使用：

```ts
const dict = useDict()
await dict.load('sys_user_sex')
dict.label('sys_user_sex', '1') // '女'
```

在 Element Plus 页面里显示带颜色的标签，用 [`HsDictTag`](./schema-crud#pro-组件)。

## 上传

schema 里用 `valueType: 'upload'`，限制写在 `fieldProps` 里：

```ts
{
  prop: 'attachments',
  label: '附件',
  valueType: 'upload',
  defaultValue: [],
  rules: [{ required: true }],
  fieldProps: { accept: '.pdf,.png,.jpg', maxSize: 5, maxCount: 3, listType: 'text' }
}
```

- `maxSize` 单位为 MB；`listType: 'picture'` 显示缩略图；
- 字段值只包含上传完成的文件（`UploadItem[]`）；超出限制的文件不会上传，并通过反馈服务提示；
- `maxCount: 1` 时，再选一个文件会替换原来的：新文件上传成功后才换掉，失败时原来的还在。Vant 的选择入口在选满后隐藏，要先删除；
- 还有文件在上传，或者上传失败后没有重试也没有删除时，表单校验不通过并在字段下提示，不会漏掉文件就提交；
- 只读表单和 `HsDescriptions` 里，文件名可以点开，`listType: 'picture'` 显示缩略图，点击查看原图；
- 后端要逗号分隔的 URL 时，用 schema 的 `transform` 转换：`transform: (files) => ({ fileUrls: (files as UploadItem[]).map((f) => f.url).join(',') })`。RuoYi 存的是路径，用 [`ruoyiFiles`](./ruoyi#文件路径) 转换。

## 权限

```vue
<el-button v-permission="'system:user:add'">新增</el-button>
<el-button v-permission.all="['system:user:edit', 'system:user:audit']">审核</el-button>

<HsPermission permission="system:user:import">
  <ImportButton />
  <template #fallback>无导入权限</template>
</HsPermission>
```

```ts
const { can } = usePermission()
if (can({ roles: 'admin' })) { ... }
```

- 裸值表示权限标识；对象形式可以同时要求角色，`match: 'all'` 要求全部满足；
- 默认 `*:*:*` 拥有全部权限、`admin` 角色通过全部角色检查（可通过 `superPermissions`、`superRoles` 修改）；
- `HsPermission` 与 `can` 是响应式的；`v-permission` 在所在组件更新时重新计算；
- **前端权限只影响界面展示，后端必须对每个受保护的接口独立鉴权。**

## 下载与导出

```ts
const exporter = useDownload((params) => request.downloadPost('/system/user/export', params), {
  fileName: '用户.xlsx',
  successMessage: '导出成功'
})
```

```vue
<el-button :loading="exporter.loading" @click="exporter.run(query.getPayload({ omitEmpty: true }))">
  导出
</el-button>
```

`run` 进行中重复点击会被忽略；文件名优先取响应头 `Content-Disposition`，其次是 `fileName`；`run` 从不 reject，失败时返回 `false`（错误一般已由请求层提示）。
