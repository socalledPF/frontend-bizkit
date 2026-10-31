import type { HotshoeOptions } from '@hotshoe/vue'
import { mockApi } from './mock'

/** Host capabilities every playground passes to `createHotshoe`, next to its adapter. */
export const playgroundKit = {
  dict: mockApi.dict,
  upload: mockApi.upload,
  permission: mockApi.permission
} satisfies Partial<HotshoeOptions>
