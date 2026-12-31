---
'@hotshoe/vue': patch
'@hotshoe/request': patch
'@hotshoe/charts': patch
'@hotshoe/screen': patch
'@hotshoe/adapter-ruoyi': patch
---

Fix the remaining issues found in the December code review:

- `useTable` goes back to the last page that has rows when the current one has none left. With Naive UI, deleting the last row of the last page left an empty table.
- `HsCrudPage` also reloads after an import that failed: backends like RuoYi save the valid rows and still answer with an error.
- `useForm().clearErrors` and `reset` drop the result of an async rule that is still running, which showed the previous record's error in the form opened next. The same goes for a field that was hidden meanwhile.
- `@hotshoe/request` settles a download that was retried after its response carried an unauthorized code, keeping `onRequest` and `onSettled` balanced.
- `useChartData().cancel()` stops the polling until the next load; returning to the tab started it again.
- `HsGeoMap` asks the loader again for a map that had no data the last time, e.g. because the server was restarting.
- `ruoyiRequestAdapter` passes the HTML report of a failed import to `onError` as plain text instead of with its `<br/>` tags.
