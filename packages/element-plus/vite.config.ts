import { fileURLToPath } from 'node:url'
import { createVueLibConfig } from '../../vite.lib.ts'

const config = createVueLibConfig(fileURLToPath(new URL('.', import.meta.url)))
config.test = { ...config.test, setupFiles: ['src/__tests__/setup.ts'] }

export default config
