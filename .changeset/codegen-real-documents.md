---
'@hotshoe/codegen': minor
---

Codegen output fits real RuoYi documents better: a schema's own properties come before inherited
ones (`createTime` and `remark` from `BaseEntity` no longer lead the table), read-only properties
without a description (RuoYi's `admin`) are skipped, records are named by a required `*Name`
field, generated code uses single quotes, and when the document lists `paths` only the operations
that exist are generated, with their permission codes.
