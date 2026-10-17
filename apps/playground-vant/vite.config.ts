import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { bizkitSourceAlias } from '../../vite.alias.ts'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: bizkitSourceAlias, dedupe: ['vue'] },
  server: { port: 4183, strictPort: true },
  preview: { port: 4183, strictPort: true }
})
