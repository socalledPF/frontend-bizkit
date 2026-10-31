---
'@hotshoe/request': minor
---

A sign-out (`unauthorizedCodes` or HTTP 401) no longer calls `onError` when `onUnauthorized` is
set, so the requests that fail together when a session expires do not each raise an error toast
over the re-login prompt.
