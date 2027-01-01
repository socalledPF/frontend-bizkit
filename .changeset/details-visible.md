---
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
---

`HsDescriptions` passes its record to the fields' `visible`. The function used to get an empty object, so a field shown for some records only, e.g. the reason of a rejected one, never appeared. Custom adapters pass the record as the third argument of `useSchemaView`; without it they behave as before.
