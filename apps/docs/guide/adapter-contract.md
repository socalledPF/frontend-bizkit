# 适配器契约

一个 UI 库要接入 hotshoe，需要实现 `UIAdapter`。完整规范见[契约（当前 v7）](./contract)，本页讲怎么写。

```ts
interface UIAdapter {
  readonly name: string
  readonly contract: 7 // 写字面量，不要引用 CONTRACT_VERSION
  readonly platform: 'pc' | 'mobile'
  readonly fields: FieldRegistry // valueType → 字段组件，必须覆盖全部内置类型
  readonly feedback: AdapterFeedback // message / confirm，参数已由 kit 补全
  readonly components?: ComponentRegistry // Button、Popover（PC）、Provider、ProForm、QueryForm、ProTable / ProList、Descriptions、ModalForm
  install?(app: App, kit: HotshoeContext): void
}
```

## 编写字段组件

字段组件必须用共享契约声明 props 与 emits：

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { ElInput } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'text')
const value = computed(() => (props.modelValue ?? '') as string)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElInput
    v-else
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
```

约定：

- `v-bind="props.fieldProps"` 写在最前面，契约 props 写在后面，保证契约优先；
- 只读文本统一用 `useDisplayText`；
- 挂载时绝不回写模型；`undefined` 和 `null` 都视为空值；
- `label` 必须成为原生控件（或控件组）的无障碍名称；
- Vant 的弹出类字段读取 `fieldProps.picker` 并传给 Picker / DatePicker / Calendar，其余 `fieldProps` 传给 Field。

## 编写按钮

`Button` 是页面级组件（`HsCrudPage`、`HsImportDialog`）唯一依赖的原语。加载中和禁用时不要触发 `click`，不要依赖 UI 库替你挡住：

```vue
<script setup lang="ts">
import { NButton } from 'naive-ui'
import { buttonEmits, buttonProps } from '@hotshoe/vue'

const props = defineProps(buttonProps)
const emit = defineEmits(buttonEmits)

function click(event: MouseEvent) {
  if (!props.loading && !props.disabled) emit('click', event)
}
</script>

<template>
  <NButton
    :type="props.type === 'danger' ? 'error' : props.type"
    :text="props.variant === 'text'"
    :loading="props.loading"
    :disabled="props.disabled"
    :attr-type="props.nativeType"
    @click="click"
  >
    <slot />
  </NButton>
</template>
```

## 扩展 valueType

```ts
declare module '@hotshoe/shared' {
  interface ValueTypeMap {
    orgPicker: string[]
  }
}
```

然后在 `createHotshoe({ fields: { orgPicker: OrgPicker } })` 中注册，或在运行时调用 `kit.registerField('orgPicker', OrgPicker)`。

## 一致性测试

`tests/conformance` 导出两个套件，每个适配器包在自己的测试里各执行一次：

```ts
import { ElDatePicker, ElPagination, ElSelect } from 'element-plus'
import { runAdapterConformance, runProConformance } from '@hotshoe-internal/conformance'
import { elementPlusAdapter } from '../index'

runAdapterConformance(elementPlusAdapter, {
  selectOption: (wrapper, value) => emitFrom(wrapper, ElSelect, value),
  pickDate: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  pickDateRange: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value)
})
```

套件只做**契约断言**（例如“选中后回写 `'b'`”“只读时显示 `Alpha, Beta`”），三端完全相同；**驱动**（driver）只负责该库特有的手势，例如如何在 ElSelect、NSelect 或 Vant Picker 中选中一个选项。

- `runAdapterConformance`：契约版本，19 种内置类型各自的显示、回写的值形状、占位、禁用、加载、只读、无障碍名称、空值不回写等，以及远程搜索与回显、显示密码、子表格的增删改与单元格错误；驱动提供各类控件的选择手势（`selectOption`、`selectOptions`、`pickDate`、`pickDateRange`、`pickDatetime`、`pickDatetimeRange`、`pickTime`、`pickTreeNode`、`pickCascaderPath`、`searchRemote`、`revealPassword`）和两个读取（`isLoading`、`optionLabels`）；
- `runProConformance`：复合组件的字段渲染、必填标记、校验错误展示、只读、插槽、查询与重置、折叠、详情、弹窗提交与关闭及其无障碍名称；PC 适配器另测 `Popover`（命名、`aria-expanded`、Escape 关闭）、表格（单元格、勾选与两种 `rowKey`、分页与总数文案、排序与 `aria-sort`、列顺序、合计行、树形数据、密度）与 `HsTableToolbar`，移动端适配器另测列表（卡片、加载更多、下拉刷新、失败重试、空状态、插槽）。驱动提供 `isMarkedRequired`，以及 PC 的 `changePage`、`sortBy`、`tableSize`、`isDrawer` 或移动端的 `loadMore`、`pullRefresh`。套件还覆盖由契约组件组合的 `HsStatusSwitch`、`HsCrudPage`（含抽屉与页面模式）和 `HsCrudForm`。断言使用 en-US 语言下用户能读到的文字。

如果 UI 库在测试环境下的行为与生产不同，应在测试配置里消除差异，而不是放宽断言。例如 Vant 在 `NODE_ENV=test` 时让所有字段共用同一个 id，Vant 包的测试因此以 `NODE_ENV=development` 运行。

弥补 UI 库自身的无障碍缺口时，只补缺失的属性（Naive 适配器的 `labelMissing` 就是这样做的），并为补丁写测试，UI 库升级后由一致性测试与 e2e 发现回退。

新增内置 `valueType` 时，先加入 `BUILTIN_VALUE_TYPES` 并补充套件用例，再分别在三个适配器中实现，否则 CI 会失败。浏览器层面的一致性由 `tests/e2e` 覆盖：同一份用例只用角色和无障碍名称定位元素，在三个 playground 上运行，并用 axe 检查。
