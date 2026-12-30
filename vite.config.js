import { defineConfig } from 'vite';
import { cpSync, mkdirSync } from 'node:fs';
export default defineConfig({
  base: './',
  build: { manifest: true, rollupOptions: { input: './client-entry.js' }, assetsInlineLimit: 0 },
  plugins: [{
    name: 'local-pdf-assets',
    closeBundle() {
      mkdirSync('dist/assets/pdf-assets', {recursive:true});
      for (const name of ['cmaps','standard_fonts','wasm','iccs']) {
        cpSync('node_modules/pdfjs-dist/'+name,'dist/assets/pdf-assets/'+name,{recursive:true});
      }
      cpSync('node_modules/pdfjs-dist/LICENSE','dist/PDFJS-LICENSE');
    }
  }]
});
