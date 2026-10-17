/** Accessible names from `aria-label` or `aria-labelledby`, as the suites check them. */
export function namesOf(element: Element) {
  const labelledBy = element.getAttribute('aria-labelledby')
  return [
    element.getAttribute('aria-label'),
    labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() : undefined
  ]
}
