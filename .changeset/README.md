# Changesets

所有公开包（`@hotshoe/*`）处于同一个 `fixed` 组，统一版本发布，避免契约包与适配器包版本错配。

每个影响公开包的改动都要运行 `pnpm changeset` 并说明兼容性影响。
