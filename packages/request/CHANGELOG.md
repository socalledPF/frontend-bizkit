# @hotshoe/request

## 0.2.2

### Patch Changes

- @hotshoe/shared@0.2.2
- @hotshoe/utils@0.2.2

## 0.2.1

### Patch Changes

- Updated dependencies [a978f4f]
  - @hotshoe/utils@0.2.1
  - @hotshoe/shared@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [65f4d7a]
- Updated dependencies [a50ebe9]
  - @hotshoe/shared@0.2.0
  - @hotshoe/utils@0.2.0

## 0.1.2

### Patch Changes

- f87d3bc: Fix the remaining issues found in the December code review:

  - `useTable` goes back to the last page that has rows when the current one has none left. With Naive UI, deleting the last row of the last page left an empty table.
  - `HsCrudPage` also reloads after an import that failed: backends like RuoYi save the valid rows and still answer with an error.
  - `useForm().clearErrors` and `reset` drop the result of an async rule that is still running, which showed the previous record's error in the form opened next. The same goes for a field that was hidden meanwhile.
  - `@hotshoe/request` settles a download that was retried after its response carried an unauthorized code, keeping `onRequest` and `onSettled` balanced.
  - `useChartData().cancel()` stops the polling until the next load; returning to the tab started it again.
  - `HsGeoMap` asks the loader again for a map that had no data the last time, e.g. because the server was restarting.
  - `ruoyiRequestAdapter` passes the HTML report of a failed import to `onError` as plain text instead of with its `<br/>` tags.
  - @hotshoe/shared@0.1.2
  - @hotshoe/utils@0.1.2

## 0.1.1

### Patch Changes

- 39511de: Fix the issues found in the November and December code reviews:

  - `useForm().submit` sets `submitting` before validating, so a second click while an async rule runs no longer submits twice (`HsModalForm` and `HsCrudForm` created the record twice).
  - `buildPayload` merges the objects that several transforms write into, so two `ruoyiDateRange` fields both keep their keys in `params`; codegen gives each queried date range its own keys (`params[beginCreateTime]` and so on) when a schema has more than one. A transform may also return nothing.
  - `@hotshoe/request` settles a request that was retried after an HTTP 401, keeping `onRequest` and `onSettled` balanced.
  - `HsCrudForm` compares `record` by value, so `:record="{ userId: id }"` no longer reloads the record and resets the form when the parent re-renders.
  - `useList` keeps loading full pages when the backend sends no total. The list ends at a page that is not full, or when the backend ignores paging and sends the same rows again.
  - `formatDate` reads `YYYY-MM-DD` as that day in the local timezone (it was the previous day west of UTC).
  - `formatMoney`, `formatPercent` and `formatCompact` drop the sign of values that round to zero, and `formatCompact` moves to the next unit when rounding reaches it (`1亿`, not `10,000万`; `1K`, not `1,000`).
  - `createRealtimeHub().close()` keeps the hub closed when the page becomes visible again, and a widget subscribing after `close()` connects it again.
  - `useForm().submit` sends the values as they were when it was called, and nothing when the form was reset while an async rule ran; it could save another record. `form.generation` counts the resets.
  - An upload still running when the form moves on to another record no longer ends up in that record.
  - A save that finishes after its dialog was closed no longer closes the dialog opened since, and `HsCrudPage` reports it as what it was (created or updated). Adapters share this through `useModalForm`.
  - Options that depend on another field are cleared while they reload, so a failed request no longer leaves those of the previous choice.
  - `updateRow` and `patchRow` also find child rows of tree data; `useTable` accepts `childrenKey`.
  - Element Plus: clearing a `select` emits `null`, not `undefined`, which never reached the backend.
  - Vant: a decimal keeps its point while it is typed (1.5 changed to 1.7 became 17).
  - `@hotshoe/request`: when the request made by `refreshToken` is itself unauthorized, the session ends instead of every request waiting forever.
  - `HsScrollBoard` survives losing its rows during a slide, and a realtime hub keeps retrying when `url()` or the connection's constructor throws.
  - codegen turns arrays of plain values into `multiSelect` fields instead of text inputs, and `@hotshoe/create` no longer reloads the page endlessly without a RuoYi token.

- Updated dependencies [39511de]
  - @hotshoe/utils@0.1.1
  - @hotshoe/shared@0.1.1

## 0.1.0

### Minor Changes

- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.
- 2a3c59f: A sign-out (`unauthorizedCodes` or HTTP 401) no longer calls `onError` when `onUnauthorized` is
  set, so the requests that fail together when a session expires do not each raise an error toast
  over the re-login prompt.

### Patch Changes

- Updated dependencies [1e7aeca]
- Updated dependencies [1e7aeca]
- Updated dependencies [d758dee]
- Updated dependencies [76e1f13]
- Updated dependencies [2a3c59f]
- Updated dependencies [04de7f2]
- Updated dependencies [2a3c59f]
- Updated dependencies [dfa047a]
  - @hotshoe/shared@0.1.0
  - @hotshoe/utils@0.1.0
