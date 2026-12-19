import { defineConfig } from 'vite';

export default defineConfig({
  // Emit relative asset and content URLs so the same static build works at
  // the domain root and beneath a configurable deployment subpath.
  base: './',
  build: {
    // The stage 1 runtime and the lazy-loaded shader preview each keep Three.js
    // in a separate reviewable chunk. The limit records the measured bundle size
    // without changing the runtime dependency graph.
    chunkSizeWarningLimit: 900,
  },
});
