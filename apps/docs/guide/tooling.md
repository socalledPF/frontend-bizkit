# 脚手架与代码生成

两个命令行工具，把“新建项目”和“新建页面”变成一条命令。两者生成的代码都在 CI 中验证：`pnpm check:scaffold` 会为三种 UI 库各生成一个项目，再用后台模板生成一个，加入一个由 OpenAPI 生成的页面，再用打包后的 `@hotshoe/*` 安装、`vue-tsc` 检查并 `vite build`。

## @hotshoe/create

```bash
pnpm create @hotshoe my-admin --ui element-plus
cd my-admin
pnpm install
pnpm dev
```

| 选项         | 默认           | 说明                                                       |
| ------------ | -------------- | ---------------------------------------------------------- |
| `--ui`       | `element-plus` | `element-plus`、`naive` 或 `vant`                          |
| `--template` | `page`         | `page` 是单页起步项目，`admin` 是完整的 RuoYi 后台，见下文 |
| `--no-ruoyi` |                | 不使用 RuoYi 预设，生成通用的请求与宿主配置                |
| `--force`    |                | 目标目录非空时仍然写入，已有的 `.gitignore` 保留           |

生成的项目：

```
my-admin/
├─ .gitignore              # 忽略 node_modules、dist 与 .env.local
├─ index.html              # Vant 项目带 viewport-fit=cover
├─ vite.config.ts          # /dev-api 代理到 http://localhost:8080
├─ tsconfig.json
└─ src/
   ├─ main.ts              # 引入 UI 库与适配器样式，createHotshoe
   ├─ hotshoe.ts           # 请求客户端与宿主能力（字典、上传、权限）
   ├─ App.vue              # HsProvider 包裹
   └─ views/user/
      ├─ schema.ts         # 示例 schema
      ├─ api.ts            # CrudApi
      └─ UserPage.vue      # HsCrudPage
```

`src/hotshoe.ts` 是接入后端的唯一位置：RuoYi 预设已经配置好 `ruoyiRequestAdapter`、`ruoyiDictLoader`、`ruoyiUploader` 和 `ruoyiPermission`，把其中的 token 与权限来源换成项目自己的 store 即可。所有 `@hotshoe/*` 依赖使用与脚手架相同的版本（它们统一发布）。

### 后台模板

```bash
pnpm create @hotshoe my-admin --template admin
echo 'API_TARGET=https://your-ruoyi' > my-admin/.env.local   # 默认 http://localhost:8080
```

在 Element Plus 与 RuoYi 上直接可以登录使用（Vue Router、Pinia），代码归项目所有，按需修改：

| 位置                              | 内容                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `src/views/login/LoginView.vue`   | 验证码登录；在 RuoYi 里关闭验证码后自动隐藏；登录失败会换一张                                                      |
| `src/router/index.ts`、`menu.ts`  | 登录后读取 `getRouters`，把菜单变成路由与侧栏；支持多级目录、内链、外链、隐藏菜单与路由参数                        |
| `src/views/**`                    | 菜单的“组件路径”对应文件：`system/user/index` 即 `src/views/system/user/index.vue`；文件不存在时显示“页面尚未开发” |
| `src/views/error/`                | 404（也用于没有权限的地址）、后端不可用时的重试页，登录状态会保留                                                  |
| `src/hotshoe.ts`                  | 会话过期时询问一次是否重新登录，登录后回到原来的页面                                                               |
| `src/views/system/user/index.vue` | 示例页面：用户管理                                                                                                 |

路由名使用完整路径，而不是 RuoYi 返回的 `name`：不同目录下的菜单会得到相同的 `name`，后加入的路由会覆盖前一个。

## hotshoe-codegen

从 OpenAPI（3.x 或 Swagger 2）文档的一个对象 schema 生成 `schema.ts`、`api.ts` 和 `Page.vue`：

```bash
pnpm add -D @hotshoe/codegen
pnpm hotshoe-codegen http://localhost:8080/v3/api-docs \
  --schema SysUser --name User --entity 用户 --base /system/user \
  --query userName,status,createTime --dict sex=sys_user_sex,status=sys_normal_disable \
  --import --permission system:user \
  --out src/views/system/user
```

| 选项                    | 说明                                                                  |
| ----------------------- | --------------------------------------------------------------------- |
| `<openapi.json\|url>`   | 本地文件或 URL                                                        |
| `--schema <Name>`       | 必填，`components.schemas`（或 `definitions`）中的名称，支持 `allOf`  |
| `--name <Interface>`    | 生成的 TypeScript 接口名，默认同 schema 名                            |
| `--entity <noun>`       | 页面里称呼记录的名词                                                  |
| `--base <path>`         | 接口前缀                                                              |
| `--preset ruoyi\|rest`  | 接口约定，默认 `ruoyi`                                                |
| `--query a,b`           | 出现在查询表单中的属性                                                |
| `--dict prop=type,...`  | 使用字典的属性                                                        |
| `--label prop=名称,...` | 字段的显示名称，优先于文档里的说明                                    |
| `--omit a,b`            | 跳过的属性                                                            |
| `--import`              | 生成导入接口（`importData`、`importTemplate`，仅 `ruoyi`）            |
| `--permission <prefix>` | RuoYi 权限前缀，生成 `:add`、`:edit`、`:remove`、`:export`、`:import` |
| `--request <path>`      | 导出 `request` 的模块，相对于输出目录，默认 `../../hotshoe`           |
| `--out <dir>`           | 输出目录，默认当前目录                                                |

### 映射规则

| OpenAPI                                                           | 生成                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `description` / `title`                                           | `label`；`ruoyi` 预设去掉末尾的编码说明，`状态（0正常 1停用）` 得到 `状态`。都没有时用属性名，并在命令行列出这些字段 |
| `required`                                                        | `{ required: true }`，接口字段非可选                                                                                 |
| `minLength` / `maxLength` / `pattern`                             | `{ min }` / `{ max }` / `{ pattern }`；`ruoyi` 预设的 `pattern` 匹配整个值，与后端的 `@Pattern` 一致                 |
| `format: email`                                                   | `{ format: 'email' }`                                                                                                |
| `minimum` / `maximum`                                             | `{ min }` / `{ max }`                                                                                                |
| `enum` + `x-enum-descriptions`                                    | `select` 与静态选项                                                                                                  |
| `--dict` 指定的属性                                               | `select` 与 `dict`                                                                                                   |
| `boolean` / `integer`、`number` / `date`                          | `switch` / `number` / `date`                                                                                         |
| `maxLength > 200` 的字符串                                        | `textarea`                                                                                                           |
| `format: password`                                                | `password`，不出现在表格与详情，只在新建时显示（`visible: (model) => !model.<主键>`）                                |
| 主键、`readOnly`                                                  | 不出现在编辑表单                                                                                                     |
| `date-time`，名称是 `createTime`、`updatedAt` 这类系统时间        | 不出现在编辑表单                                                                                                     |
| 其他 `date-time`                                                  | `datetime`；`ruoyi` 预设里名称不以 `Time` 结尾的为 `date`，如 `validUntil`                                           |
| 没有描述的 `readOnly` 属性（如 `admin`）                          | 跳过                                                                                                                 |
| 继承的属性（`allOf`，或 `ruoyi` 预设里的 `createTime`、`remark`） | 排在实体自己的属性之后；springdoc 不用 `allOf`，而是把父类的属性平铺在每个实体的最前面                               |
| `date-time` 且在 `--query` 中                                     | 查询为日期范围；`ruoyi` 预设加 `ruoyiDateRange()`，见下文                                                            |
| 普通值的数组（`roleIds`）                                         | `multiSelect`；有字典或枚举时直接带上选项，否则生成 `options: []` 与 TODO，需要自己补上选项来源                      |
| 嵌套对象、对象数组                                                | 跳过                                                                                                                 |
| RuoYi 审计字段（`createBy`、`params` 等）                         | `ruoyi` 预设下跳过                                                                                                   |

日期范围的参数名跟随 RuoYi 的后端代码：只查询 `createTime`、`loginTime` 或 `operTime` 时用内置模块的 `params[beginTime]`；其他日期，或同时查询几个日期时，用代码生成器的 `params[beginValidUntil]`。参数名与后端不一致时，RuoYi 会忽略这个条件而不报错，生成后请核对 Mapper。

`rest` 预设的 `datetime` 提交 `YYYY-MM-DD HH:mm:ss`；后端要求 ISO 8601 时，用 `fieldProps` 改 UI 库的取值格式。

主键默认是 `id`，没有时取第一个以 `Id` 结尾的属性；删除确认里称呼记录的字段优先取必填的 `*Name` 属性（如 `shopName`），其次是其他必填文本属性，都没有时取第一个文本属性（如订单的 `orderNo`）。

### 让文档带上中文名称

RuoYi 代码生成器只把列注释写成 Java 注释，OpenAPI 文档里没有，所以字段名称都是英文。两种做法：

- **后端读取注释**：springdoc 支持 [Javadoc](https://springdoc.org/#javadoc-support)，给项目加上 `therapi-runtime-javadoc` 及其注解处理器后，实体上的 `/** 柜机名称 */` 会成为文档里的说明，不用逐个加 `@Schema`。
- **命令行指定**：`--label cabinetName=柜机名称,areaName=所属片区`。

### 接口约定

| 操作 | `ruoyi`                          | `rest`                    |
| ---- | -------------------------------- | ------------------------- |
| 列表 | `GET {base}/list`                | `GET {base}`              |
| 详情 | `GET {base}/{id}`                | `GET {base}/{id}`         |
| 新增 | `POST {base}`                    | `POST {base}`             |
| 修改 | `PUT {base}`                     | `PUT {base}/{id}`         |
| 删除 | `DELETE {base}/{id1,id2}`        | 逐条 `DELETE {base}/{id}` |
| 导出 | `POST {base}/export`（表单编码） | —                         |
| 导入 | `POST {base}/importData`         | —                         |

文档带有 `paths` 时（springdoc 默认如此），只生成 `{base}` 下实际存在的操作，权限码也只包含这些操作；例如只有查询、详情、导出的订单接口只会生成 `list`、`detail` 与 `export`。文档里没有 `{base}` 下的路径时生成全部操作。

有 `detail` 时，查看和编辑都先取完整记录，RuoYi 会检查 `system:user:query` 这类查询权限；只给了 `list` 权限的角色打不开它们。

实体带有编号列表（如用户的 `roleIds`、`postIds`）时，`ruoyi` 预设的 `detail` 会同时读取 `data` 之外的值并随保存提交，因为 RuoYi 保存时用提交的列表覆盖原有的，见[编辑用户](./ruoyi#编辑用户)。详情里也没有的列表要自己补上，例如角色的 `menuIds` 来自 `/system/menu/roleMenuTreeselect/{roleId}`。

生成的文件是普通源码，生成后可以随意修改；重新生成会覆盖同名文件，建议先提交再生成。
