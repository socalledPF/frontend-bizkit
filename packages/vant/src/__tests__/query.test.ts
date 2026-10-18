import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineSchema } from '@bizkit/core'
import { BizQueryForm, createBizKit, useForm } from '@bizkit/vue'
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
          return () => h(BizQueryForm, { form, columns: 1 })
        }
      }),
      {
        global: { plugins: [createBizKit({ adapter: vantAdapter(), locale: { locale: 'en-US' } })] }
      }
    )
    const toggle = wrapper.get('.bk-query-toggle')

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.text()).toContain('More filters')
    expect(toggle.get('.bk-query-toggle__count').text()).toBe('2')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.text()).toBe('Collapse')
    expect(toggle.find('.bk-query-toggle__count').exists()).toBe(false)
  })
})
