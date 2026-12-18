import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Three.js accounts for most of the baseline viewport bundle.
    chunkSizeWarningLimit: 600,
  },
});
