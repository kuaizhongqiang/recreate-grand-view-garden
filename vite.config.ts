import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Three.js returns as the largest runtime chunk when 3D scenes are mounted.
    chunkSizeWarningLimit: 600,
  },
});
