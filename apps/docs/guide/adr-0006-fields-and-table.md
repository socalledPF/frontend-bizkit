# ADR-0006：补齐字段类型与表格能力（契约 v5）

- **状态**：已采纳（2026-10-20）
- **扩展**：[ADR-0001](./adr-0001-adapter-architecture)、[ADR-0003](./adr-0003-upload-field)、[ADR-0004](./adr-0004-button-and-pages)

## 背景

模拟项目（[验证记录](./validation)）和后台的常见需求暴露出两类缺口，项目都只能手写：

- **字段**：密码输入（各 UI 库的属性名不同）、下拉多选、日期时间与时间、部门树选择、省市区级联、按关键字远程搜索的选择器（编辑时还要回显已保存的值）。
- **表格**：后端排序、树形数据（RuoYi 的部门、菜单）、合计行、列显隐与行密度设置，以及放这些设置的工具栏。

这些能力都要三端一致，又都得由适配器渲染，所以集中在一次契约升级里完成，适配器只需跟进一次。

## 决策

1. **新增 8 种内置字段类型**，值的形状由契约固定：

   | 类型            | 值                           | 要点                                                 |
   | --------------- | ---------------------------- | ---------------------------------------------------- |
   | `password`      | `string`                     | 原生 `type="password"`，可切换明文；只读时只显示掩码 |
   | `multiSelect`   | 选项值数组                   | 下拉多选；选项多时代替 `checkbox`                    |
   | `datetime`      | `'YYYY-MM-DD HH:mm:ss'`      |                                                      |
   | `datetimeRange` | `[start, end]`，均为日期时间 |                                                      |
   | `time`          | `'HH:mm:ss'`                 |                                                      |
   | `treeSelect`    | 任一节点的值                 | 选项用 `FieldOption.children` 组成树；父节点也能选   |
   | `cascader`      | 从根到叶子的值路径           | 只能选到叶子；只读显示 `广东省 / 深圳市 / 南山区`    |
   | `remoteSelect`  | 选项值                       | 见第 2 条                                            |

2. **远程搜索的状态放在 headless 层**。schema 写 `remote: { search, resolve?, debounce? }`；`useForm` 把表单模型绑进去，通过新的字段 prop `remote` 交给控件。各端都用 `useRemoteSelect`：输入防抖、新的搜索中止旧的、打开下拉时先列出空关键字的结果；记住见过的每个选项，选中项在之后的搜索结果里消失也保留名称；值不在已知选项里时调用 `resolve` 取名称，所以编辑表单能显示已保存的店长姓名。
3. **表格能力进入 ProTable 契约**：
   - **排序**：字段写 `table: { sortable: true }`，排序状态在 `useTable` 控制器里（`sort`、`setSort`、`defaultSort`），默认按 RuoYi 发送 `orderByColumn` / `isAsc`，可用 `sortParams` 换成其他后端的写法；表格反映控制器的状态，排序的表头带 `aria-sort`。
   - **树形数据**：`childrenKey`、`defaultExpandAll`。
   - **合计行**：`summary(rows)` 按列返回值，按该列的展示规则格式化。
   - **列与密度**：`columns`（显示哪些列及顺序）、`size`。
4. **契约新增 `Popover` 原语**（PC 必需）：一个按钮加一个浮层面板，按钮带 `aria-expanded` / `aria-haspopup`，面板为 `role="dialog"` 并以 `title` 命名，按 Escape 或点击外部关闭。
5. **`BizTableToolbar` 与 `useTableSettings` 放在 `@bizkit/vue`**，由 `BizButton`、`BizPopover` 和内置字段组合而成，不需要适配器额外实现。设置可以按 `storageKey` 存进 `localStorage`，存的是隐藏的列，所以 schema 以后新增的列默认显示。`BizCrudPage` 在 PC 端默认带上刷新、密度、列设置。
6. **`fieldBindings(form, field)` 成为适配器渲染字段的方式**：表单组件用 `v-bind="fieldBindings(...)"` 把字段的全部 props 传给 `BizField`，以后契约再加字段 prop 时，适配器的表单组件不必改。
7. **契约升级到 v5**。

## 备选方案

| 方案                                               | 结论                                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `select` 加 `fieldProps.multiple` 实现多选         | 否决：值的形状会随 `fieldProps` 变化，`ValueTypeMap` 无法表达，校验、只读、载荷都要再分支        |
| 远程搜索做成 `options` 加载器多一个 `keyword` 参数 | 否决：关键字是控件内部的状态，要回传给表单就得在三端的表单组件里接线，编辑时的回显也没有地方处理 |
| 树选择只允许选叶子                                 | 否决：部门、组织几乎都要能选上级节点；只要叶子的场景用 `cascader`                                |
| 前端排序                                           | 否决：分页数据只能在后端排序，前端排序只排当前页，结果是错的                                     |
| 每个适配器各实现一个 TableToolbar                  | 否决：设置逻辑要写三遍，持久化和“至少保留一列”这类规则难以一致；与 ADR-0004 的理由相同           |
| 列设置用对话框（`BizModalForm`）                   | 否决：一个开关要开关整个对话框，打断浏览；浮层是表格工具栏的通常做法                             |

## 结果

- 三个官方适配器各新增 8 个字段组件；Element Plus 与 Naive 新增 `Popover`、扩展 `ProTable`。一致性套件新增 8 种类型的用例（显示、回写的值形状、只读、加载、远程搜索与回显、显示密码），以及 `Popover`、排序与 `aria-sort`、列顺序、合计行、树形数据、密度、工具栏的用例，三端全部通过。
- UI 库差异在适配层处理：Element Plus 的级联选择器不转发无障碍属性、`ElPopover` 的标题使用了无效的 `role="title"`、两个 PC 库的排序表头都没有 `aria-sort`；Naive 的级联值是叶子而不是路径，`default-expand-all` 只对挂载时已有的行生效；Vant 没有树选择和多选下拉，分别用缩进的单列选择器和带确认的复选列表实现。
- 体积预算：`@bizkit/core` 从 6 KiB 调到 7 KiB，`@bizkit/vue` 从 12 KiB 调到 15 KiB，`@bizkit/vant` 从 12 KiB 调到 14 KiB。
- 暂不支持：`treeSelect` 与 `remoteSelect` 多选、级联与树的懒加载子节点、树形表格懒加载、拖拽调整列顺序（`columns` 已支持顺序，工具栏暂只管显隐）。
- 第三方适配器升级到 v5：实现 8 个字段组件和 `Popover`，`ProTable` 支持新的 props，表单组件改用 `fieldBindings`。
