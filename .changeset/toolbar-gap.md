---
'@hotshoe/vue': patch
'@hotshoe/element-plus': patch
---

Element Plus: the buttons above a table are 8px apart also when `HsCrudPage` has `tableTools` off, or when they are put straight into the `toolbar` slot of `HsProTable`. Element Plus' own margin was added to the gap, which made it 20px.
