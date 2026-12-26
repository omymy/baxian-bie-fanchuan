import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: 'wx-minigame/dist',
    emptyOutDir: true,
    target: 'es2019',
    minify: 'esbuild',
    rollupOptions: {
      input: 'src/wxEntry.ts',
      output: {
        format: 'iife',
        entryFileNames: 'game-bundle.js',
        inlineDynamicImports: true
      }
    }
  }
});
