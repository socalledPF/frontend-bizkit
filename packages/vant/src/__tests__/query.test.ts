import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineSchema } from '@hotshoe/core'
import { HsQueryForm, createHotshoe, useForm } from '@hotshoe/vue'
import { vantAdapter } from '../index'

const schema = defineSchema<{ name: string; email: string; city: string }>([
  { prop: 'name', label: 'Name', query: true },
  { prop: 'email', label: 'Email', query: true },
  { prop: 'city', label: 'City', query: true }
])

describe('Vant QueryForm', () => {
  it('says how many filters the toggle folds away', async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          const form = useForm({ schema, view: 'query' })
          return () => h(HsQueryForm, { form, columns: 1 })
        }
      }),
      {
        global: {
          plugins: [createHotshoe({ adapter: vantAdapter(), locale: { locale: 'en-US' } })]
        }
      }
    )
    const toggle = wrapper.get('.hs-query-toggle')

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.text()).toContain('More filters')
    expect(toggle.get('.hs-query-toggle__count').text()).toBe('2')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.text()).toBe('Collapse')
    expect(toggle.find('.hs-query-toggle__count').exists()).toBe(false)
  })
})
