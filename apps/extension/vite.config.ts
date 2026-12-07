import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

const here = fileURLToPath(new URL('.', import.meta.url))
const repo = fileURLToPath(new URL('../../', import.meta.url))

export default defineConfig({
  root: here,
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@sonicsticker/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
      '@sonicsticker/studio/styles.css': fileURLToPath(new URL('../../packages/studio/src/styles.css', import.meta.url)),
      '@sonicsticker/studio': fileURLToPath(new URL('../../packages/studio/src/index.ts', import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('dist', import.meta.url)),
    emptyOutDir: false,
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        sidepanel: fileURLToPath(new URL('sidepanel.html', import.meta.url)),
      },
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  define: {
    __REPO_ROOT__: JSON.stringify(repo),
  },
})
