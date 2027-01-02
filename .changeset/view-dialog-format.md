---
'@hotshoe/vue': patch
---

The view dialog of `HsCrudPage` and a readonly `HsCrudForm` apply `detail.format`, as `HsDescriptions` always did. They showed the value as it is, so an amount had no decimals and **a phone number masked by a function was shown in full**. Editable forms are not affected.
