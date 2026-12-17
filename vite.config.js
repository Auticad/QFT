import { defineConfig } from 'vite';

// base relativa: il sito funziona da cartella qualsiasi e su GitHub Pages.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
});
