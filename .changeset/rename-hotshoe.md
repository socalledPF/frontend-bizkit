---
'@hotshoe/shared': minor
'@hotshoe/utils': minor
'@hotshoe/theme': minor
'@hotshoe/request': minor
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
'@hotshoe/adapter-ruoyi': minor
'@hotshoe/charts-core': minor
'@hotshoe/charts': minor
'@hotshoe/screen': minor
'@hotshoe/codegen': minor
'@hotshoe/create': minor
---

Renamed to hotshoe and published publicly on npm under the MIT license: packages are
`@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
`HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
`HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
saved table settings use the `hotshoe:table:` storage key.
