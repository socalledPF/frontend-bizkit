---
'@hotshoe/vue': minor
---

`HsCrudPage` shows that a row is busy. While `api.detail` loads the record, and from confirming a deletion until the reloaded rows arrive, the button that was clicked spins and the row's built-in actions are disabled. On a slow backend the buttons seemed dead, and a second click deleted the same record again and ended in an error.
