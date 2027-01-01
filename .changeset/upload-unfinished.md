---
'@hotshoe/vue': minor
'@hotshoe/core': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
---

`upload` fields no longer lose files, and show them in read-only views.

- A form does not validate while one of its files is still uploading, or has failed and was neither retried nor removed; the field says so. Such files used to be left out of the payload without a word. This also covers uploads in the cells of a sub table. Adapters that render fields with `fieldBindings` need no change.
- The progress of an upload stays at 99% until the backend has answered. It counts the bytes sent, so behind a proxy it showed 100% while the file was still on its way.
- Read-only forms and `HsDescriptions` link the names of uploaded files, and show thumbnails for `listType: 'picture'`. The new `HsUploadFiles` does this for every adapter.
- Element Plus and Naive UI: the progress bar of `listType: 'picture'` no longer takes 120px of height, and the field's tip goes below the files.
- Element Plus and Naive UI: a control stays beside its label when its neighbour in the form grid is taller, e.g. because of a long tip or a picture.
