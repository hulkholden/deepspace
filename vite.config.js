import { defineConfig } from 'vite'

export default defineConfig({
  // Serve from a subdirectory as well as the site root.
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three.core.js')) return 'three-core'
          if (id.includes('/node_modules/three/')) return 'three-webgl'
        },
      },
    },
  },
})
