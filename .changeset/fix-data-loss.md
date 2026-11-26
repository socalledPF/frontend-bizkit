---
'@hotshoe/codegen': patch
'@hotshoe/vue': patch
'@hotshoe/naive': patch
---

Fix three ways a CRUD page could change or delete the wrong records.

- `hotshoe-codegen` keys records by a read-only `id` even when it has no description. It used
  to drop such an `id` with the undescribed helpers and key by the first `*Id` property instead,
  so a generated page updated and deleted by, for example, `deptId`.
- `HsCrudPage` opens only the latest create, edit or view. A slow `api.detail` that returned
  after the user had clicked Create, or edited another row, used to replace that dialog with the
  earlier record, and saving overwrote it.
- The Naive `ProTable` clears its selection when the rows change (another page, a search, a
  reload), as Element Plus does. Rows checked on an earlier page used to stay selected out of
  sight, and batch delete removed them.
