---
'@hotshoe/shared': minor
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
'@hotshoe/adapter-ruoyi': minor
---

Adapter contract v3 (breaking for adapter authors): `upload` is a builtin value type every
adapter implements, and adapters declare `contract: 3`. Adds `useUpload`, `createHotshoe({ upload,
permission })`, `v-permission`, `HsPermission`, `usePermission`, `useDownload`, and the new
`@hotshoe/adapter-ruoyi` package (requests, dictionaries, uploads, exports, permissions). See ADR-0003.
