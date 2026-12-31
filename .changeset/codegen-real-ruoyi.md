---
'@hotshoe/codegen': minor
---

Generate usable pages from the documents a real RuoYi backend serves:

- Add `--label prop=text` for documents without descriptions, and list the fields that still have no label. RuoYi's `createTime` and `remark` are named automatically, and code lists such as `（0正常 1停用）` are left out of labels.
- Put business dates such as `validUntil` in the form. Only times the server sets, such as `createTime`, stay hidden.
- Search a single business date with `params[beginValidUntil]`, the key RuoYi's generated mappers read. They ignored `params[beginTime]`, so the filter had no effect.
- Match the whole value against `pattern` in the `ruoyi` preset, as the backend does. A pattern like `(1\d{10})?` accepted any text.
