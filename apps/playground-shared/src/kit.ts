import type { BizKitOptions } from '@bizkit/vue'
import { mockApi } from './mock'

/** Host capabilities every playground passes to `createBizKit`, next to its adapter. */
export const playgroundKit = {
  dict: mockApi.dict,
  upload: mockApi.upload,
  permission: mockApi.permission
} satisfies Partial<BizKitOptions>
