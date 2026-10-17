/**
 * Fills in attributes Naive leaves out (names, heading levels) so its controls pass axe.
 * Only elements still lacking the attribute are touched, so Naive's own values win.
 */
export function labelMissing(
  root: ParentNode | undefined,
  patches: Array<[selector: string, attribute: string, value: string]>
) {
  if (!root) return
  for (const [selector, attribute, value] of patches) {
    for (const element of root.querySelectorAll(`${selector}:not([${attribute}])`)) {
      element.setAttribute(attribute, value)
    }
  }
}
