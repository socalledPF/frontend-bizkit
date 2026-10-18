import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { mockBackend } from './mock/server'

// `BACKEND=http://localhost:8080 pnpm dev` talks to a real RuoYi backend; without it the
// in-process mock answers every /dev-api request.
const backend = process.env.BACKEND

export default defineConfig({
  plugins: [vue(), ...(backend ? [] : [mockBackend()])],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  server: {
    port: 4185,
    strictPort: true,
    proxy: backend
      ? { '/dev-api': { target: backend, rewrite: (path) => path.slice(8) } }
      : undefined
  },
  preview: { port: 4185, strictPort: true }
})
