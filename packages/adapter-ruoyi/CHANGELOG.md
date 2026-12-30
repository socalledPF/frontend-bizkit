# @hotshoe/adapter-ruoyi

## 0.1.1

### Patch Changes

- Updated dependencies [39511de]
  - @hotshoe/request@0.1.1
  - @hotshoe/shared@0.1.1

## 0.1.0

### Minor Changes

- 1e7aeca: Adapter contract v3 (breaking for adapter authors): `upload` is a builtin value type every
  adapter implements, and adapters declare `contract: 3`. Adds `useUpload`, `createHotshoe({ upload,
permission })`, `v-permission`, `HsPermission`, `usePermission`, `useDownload`, and the new
  `@hotshoe/adapter-ruoyi` package (requests, dictionaries, uploads, exports, permissions). See ADR-0003.
- 1e7aeca: Adapter contract v4 (breaking for adapter authors): every adapter implements the `Button`
  primitive and declares `contract: 4`. With it, `@hotshoe/vue` adds page-level components that
  render on any adapter: `HsCrudPage` (query, table or mobile list, create/edit/detail dialogs,
  single and batch delete, export, import, all gated by the API and permissions) and
  `HsImportDialog`. `@hotshoe/adapter-ruoyi` adds `ruoyiImport` and `ruoyiImportTemplate`. New
  packages: `@hotshoe/create` scaffolds a project for Element Plus, Naive UI or Vant, and
  `@hotshoe/codegen` (`hotshoe-codegen`) generates the schema, API and page from an OpenAPI
  document. See ADR-0004.
- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.

### Patch Changes

- Updated dependencies [1e7aeca]
- Updated dependencies [1e7aeca]
- Updated dependencies [d758dee]
- Updated dependencies [76e1f13]
- Updated dependencies [2a3c59f]
- Updated dependencies [dfa047a]
- Updated dependencies [2a3c59f]
  - @hotshoe/shared@0.1.0
  - @hotshoe/request@0.1.0
