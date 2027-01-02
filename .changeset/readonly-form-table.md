---
'@hotshoe/element-plus': patch
---

Element Plus: the view dialog of `HsCrudPage`, and every other read-only form (`readonly` on `HsProForm`, `HsModalForm` and `HsCrudForm`), is a bordered table like `HsDescriptions`. Labels and values had the same colour, size and weight, so they were hard to tell apart. Options with a colour show as tags, as they do in tables.

A read-only form no longer renders a `<form>` or `.el-form-item`: styles and tests that relied on them have to change. `[data-prop]` is still there, now around the value alone. Switching `readonly` on a form creates its controls again, which cancels uploads that are still running.
