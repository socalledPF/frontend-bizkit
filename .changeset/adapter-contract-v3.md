---
'@bizkit/shared': minor
'@bizkit/core': minor
'@bizkit/vue': minor
'@bizkit/element-plus': minor
'@bizkit/naive': minor
'@bizkit/vant': minor
'@bizkit/adapter-ruoyi': minor
---

Adapter contract v3 (breaking for adapter authors): `upload` is a builtin value type every
adapter implements, and adapters declare `contract: 3`. Adds `useUpload`, `createBizKit({ upload,
permission })`, `v-permission`, `BizPermission`, `usePermission`, `useDownload`, and the new
`@bizkit/adapter-ruoyi` package (requests, dictionaries, uploads, exports, permissions). See ADR-0003.
