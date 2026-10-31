import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { hotshoeSourceAlias } from '../../vite.alias.ts'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: hotshoeSourceAlias, dedupe: ['vue'] },
  server: { port: 4181, strictPort: true },
  preview: { port: 4181, strictPort: true }
})
