---
'@bizkit/core': minor
'@bizkit/vue': minor
'@bizkit/element-plus': minor
'@bizkit/naive': minor
'@bizkit/vant': minor
---

**Breaking: adapter contract v6.** `ModalForm` takes `placement: 'dialog' | 'drawer'`; PC
adapters render `drawer` as a drawer from the right edge, as wide as `width` and never wider
than the window, with the same submit, cancel and naming behaviour (mobile adapters keep their
bottom sheet). Adapters written for v5 are rejected by `createBizKit` until upgraded.

`BizCrudPage` takes `mode: 'modal' | 'drawer' | 'page'`: `drawer` edits and views in a drawer,
`page` renders no dialogs and emits `create`, `edit` and `view` for the host to route to the new
`BizCrudForm`, which loads a record from its key through `api.detail`, saves it through `create`
or `update` and offers to reload when loading fails. `BizStatusSwitch` toggles a status in
place: it confirms, shows the new value at once, saves it and goes back when saving fails. See
ADR-0007.
