import { describe, expect, it } from 'vitest'
import { labelMissing } from '../components/aria'

describe('labelMissing', () => {
  it('fills only missing attributes and tolerates a missing root', () => {
    document.body.innerHTML = '<div role="heading"></div><div role="heading" aria-level="3"></div>'

    labelMissing(document, [['[role="heading"]', 'aria-level', '2']])
    labelMissing(undefined, [['*', 'x', 'y']])

    const levels = [...document.querySelectorAll('[role="heading"]')].map((el) =>
      el.getAttribute('aria-level')
    )
    expect(levels).toEqual(['2', '3'])
  })
})
