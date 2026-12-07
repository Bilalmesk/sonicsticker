import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    host: '127.0.0.1',
  },
  resolve: {
    alias: {
      '@sonicsticker/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
      '@sonicsticker/studio/styles.css': fileURLToPath(new URL('../../packages/studio/src/styles.css', import.meta.url)),
      '@sonicsticker/studio': fileURLToPath(new URL('../../packages/studio/src/index.ts', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
  },
})
