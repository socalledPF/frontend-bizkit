---
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
'@hotshoe/adapter-ruoyi': minor
'@hotshoe/codegen': minor
'@hotshoe/create': minor
---

Adapter contract v4 (breaking for adapter authors): every adapter implements the `Button`
primitive and declares `contract: 4`. With it, `@hotshoe/vue` adds page-level components that
render on any adapter: `HsCrudPage` (query, table or mobile list, create/edit/detail dialogs,
single and batch delete, export, import, all gated by the API and permissions) and
`HsImportDialog`. `@hotshoe/adapter-ruoyi` adds `ruoyiImport` and `ruoyiImportTemplate`. New
packages: `@hotshoe/create` scaffolds a project for Element Plus, Naive UI or Vant, and
`@hotshoe/codegen` (`hotshoe-codegen`) generates the schema, API and page from an OpenAPI
document. See ADR-0004.
