import { describe, expect, it } from 'vitest'
import { columnClass, markSortedHeaders, pickColumns } from './index'

describe('table column helpers', () => {
  const fields = [
    { prop: 'name', sortable: true },
    { prop: 'dept.name', sortable: true },
    { prop: 'note' }
  ]

  it('picks the listed columns in their order', () => {
    expect(pickColumns(fields).map((field) => field.prop)).toEqual(['name', 'dept.name', 'note'])
    expect(pickColumns(fields, ['note', 'name', 'missing']).map((field) => field.prop)).toEqual([
      'note',
      'name'
    ])
  })

  it('marks sortable headers, props with selector characters included', () => {
    const root = document.createElement('table')
    root.innerHTML = fields
      .map((field) => `<th class="${columnClass(field.prop)}">${field.prop}</th>`)
      .join('')
    const sortOf = () => [...root.querySelectorAll('th')].map((th) => th.getAttribute('aria-sort'))

    markSortedHeaders(root, fields, { prop: 'dept.name', order: 'desc' })
    expect(sortOf()).toEqual(['none', 'descending', null])
    markSortedHeaders(root, fields, { prop: 'name', order: 'asc' })
    expect(sortOf()).toEqual(['ascending', 'none', null])
    markSortedHeaders(undefined, fields, undefined)
  })
})
