# Contributing

## Workflow

1. 从 `main` 切出专注的分支。
2. 每个行为变化都要补充或更新测试。
3. 每个影响公开包的改动都要添加 Changeset（`pnpm changeset`）。
4. 提交评审前运行 `pnpm verify`，涉及界面时同时运行 `pnpm test:e2e`。
5. 公开 API 保持向后兼容。废弃的 API 至少保留一个 minor 版本，并在文档中给出替代方案。

## 分层规则

- `@hotshoe/shared` 不依赖 Vue 和其他包；`@hotshoe/core` 不依赖 Vue；`@hotshoe/vue` 不依赖任何 UI 库。
- 适配器包只依赖自己的 UI 库，不引用其他适配器。
- 新的业务逻辑优先放进 `core` 或 `vue` 层；适配器只做 UI 库差异的映射。

## 新增内置字段类型

1. 在 `@hotshoe/shared` 的 `ValueTypeMap` 与 `BUILTIN_VALUE_TYPES` 中声明。
2. 在 `tests/conformance` 中补充该类型的契约用例。
3. 分别在三个适配器中实现，直到各自的一致性测试通过。

## 适配器契约

契约当前为 v2（`apps/docs/guide/contract.md`），每次升级都有对应的 ADR。任何要求适配器跟着修改的变化——新增必须实现的字段类型或组件、改变一致性测试断言的行为、修改已有 props/事件/插槽的含义——都必须：

1. 写一份 ADR 说明原因与迁移方式；
2. 升级 `@hotshoe/vue` 的 `CONTRACT_VERSION`，并同步更新三个适配器声明的 `contract`；
3. 先改一致性测试，再让三个适配器全部通过；
4. 提交破坏性 changeset：1.0 之前用 minor，之后用 major。

## API 变更

修改公开类型或导出时，运行 `pnpm api:report` 更新 `packages/*/etc/*.api.md`，
并在 Changeset 中说明兼容性影响。

## 安全边界

前端的权限控制只影响展示，每个受保护的接口仍必须由服务端鉴权。上传的类型与大小校验只是交互保护，
服务端必须独立校验文件内容、类型、大小与权限。
