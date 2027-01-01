---
'@hotshoe/vue': minor
'@hotshoe/shared': minor
---

- `formSection(form, props)` shows some fields of a form, so several `HsProForm` can present one form in groups.
- Rules accept `revalidateOn`, the other fields their validator reads. Comparing two limits left the error in place when the other one was corrected.
- `focusFirstError(form, root)` scrolls to the first field with an error and focuses its control, for forms longer than the screen.
