import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // The preview scene is lazy-loaded and intentionally keeps Three.js in one
    // roughly 606 kB minified chunk (~154 kB gzip); the UI mockup stays separate.
    chunkSizeWarningLimit: 700,
  },
});
