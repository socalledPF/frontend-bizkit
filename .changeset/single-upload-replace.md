---
'@hotshoe/vue': minor
---

An `upload` field with `maxCount: 1` replaces its file when another one is picked, instead of refusing it. The old file stays until the new one is uploaded, so a failed upload loses nothing.

This also fixes `HsImportDialog`: after a failed import the corrected spreadsheet was refused, and submitting again sent the old one.
