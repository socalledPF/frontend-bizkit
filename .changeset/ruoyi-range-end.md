---
'@hotshoe/adapter-ruoyi': minor
---

`ruoyiDateRange()` sends a last day without a time as `2026-01-31 23:59:59`. RuoYi's generated queries compare the column as it is, so for a column with a time the records of the last day were missing. Columns holding only a date, and RuoYi's own queries by day, find the same records as before; values that already have a time are not changed.
