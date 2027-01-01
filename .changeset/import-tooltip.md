---
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
---

- `HsImportDialog` and the `importOptions` of `HsCrudPage` accept a `tooltip`, shown below the file, e.g. for what updating does with empty cells.
- The labels of `HsImportDialog` take the width they need. They wrapped at 96px, and the second line covered the "download template" action.
- Element Plus: a field's tip goes below its control also when that is narrow, such as a switch or radio buttons. It stood beside them without a gap.
