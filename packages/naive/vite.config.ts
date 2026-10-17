import { fileURLToPath } from 'node:url'
import { createVueLibConfig } from '../../vite.lib.ts'

export default createVueLibConfig(fileURLToPath(new URL('.', import.meta.url)))
