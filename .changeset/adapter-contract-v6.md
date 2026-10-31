---
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
---

**Breaking: adapter contract v6.** `ModalForm` takes `placement: 'dialog' | 'drawer'`; PC
adapters render `drawer` as a drawer from the right edge, as wide as `width` and never wider
than the window, with the same submit, cancel and naming behaviour (mobile adapters keep their
bottom sheet). Adapters written for v5 are rejected by `createHotshoe` until upgraded.

`HsCrudPage` takes `mode: 'modal' | 'drawer' | 'page'`: `drawer` edits and views in a drawer,
`page` renders no dialogs and emits `create`, `edit` and `view` for the host to route to the new
`HsCrudForm`, which loads a record from its key through `api.detail`, saves it through `create`
or `update` and offers to reload when loading fails. `HsStatusSwitch` toggles a status in
place: it confirms, shows the new value at once, saves it and goes back when saving fails. See
ADR-0007.
