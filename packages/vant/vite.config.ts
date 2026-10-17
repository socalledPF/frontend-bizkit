import { fileURLToPath } from 'node:url'
import { createVueLibConfig } from '../../vite.lib.ts'

const config = createVueLibConfig(fileURLToPath(new URL('.', import.meta.url)))
// Vant returns bare component names as element ids when NODE_ENV is "test", so every field
// shares one id and aria-labelledby resolves to the wrong label. Generate ids as in apps.
config.test = { ...config.test, env: { NODE_ENV: 'development' } }

export default config
