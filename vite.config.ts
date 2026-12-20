import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  base: '/Wavstrike-Infinite/',
  build: {
    sourcemap: true,
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        engine: resolve(root, 'engine.html'),
      },
    },
  },
})
