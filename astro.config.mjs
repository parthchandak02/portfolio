import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import cards from './scripts/cards.mjs';

// Cloudflare Pages serves build/, both for git pushes and for `npm run deploy`
export default defineConfig({
  site: 'https://parthchandak.info',
  outDir: './build',
  integrations: [react()],
  build: {
    inlineStylesheets: 'never',
    assets: '_site', // also named in public/_headers and src/desk/boot.js
  },
  vite: {
    plugins: [cards()],
    build: {
      // Browsers the CSS is written for. Naming Safari 15 makes the minifier keep -webkit-backdrop-filter
      // beside backdrop-filter; without targets it kept only one of the pair, and Chrome lost the glass.
      cssTarget: ['chrome107', 'edge107', 'firefox104', 'safari15', 'ios15'],
      // three.module is ~672 kB minified and already lazy-loaded via Canvas3D
      chunkSizeWarningLimit: 750,
    },
  },
});
