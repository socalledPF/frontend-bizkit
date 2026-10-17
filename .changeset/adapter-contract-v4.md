---
'@bizkit/core': minor
'@bizkit/vue': minor
'@bizkit/element-plus': minor
'@bizkit/naive': minor
'@bizkit/vant': minor
'@bizkit/adapter-ruoyi': minor
'@bizkit/codegen': minor
'create-bizkit': minor
---

Adapter contract v4 (breaking for adapter authors): every adapter implements the `Button`
primitive and declares `contract: 4`. With it, `@bizkit/vue` adds page-level components that
render on any adapter: `BizCrudPage` (query, table or mobile list, create/edit/detail dialogs,
single and batch delete, export, import, all gated by the API and permissions) and
`BizImportDialog`. `@bizkit/adapter-ruoyi` adds `ruoyiImport` and `ruoyiImportTemplate`. New
packages: `create-bizkit` scaffolds a project for Element Plus, Naive UI or Vant, and
`@bizkit/codegen` (`bizkit-codegen`) generates the schema, API and page from an OpenAPI
document. See ADR-0004.
