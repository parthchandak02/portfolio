// Reads the lines of the section icons (lucide, 24 by 24) as rows of points, for chrome.py to bend a rod along.
// Run with a Playwright at hand: node scripts/desk/chrome/lines.mjs > /tmp/lines.json
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as lucide from 'lucide-react';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const SIGNS = {
  work: 'Car',
  talks: 'Mic',
  press: 'Newspaper',
  invention: 'Headphones',
  impact: 'Image',
  code: 'Laptop',
  honors: 'Trophy',
  build: 'Printer',
  signals: 'Cpu',
  research: 'NotebookText',
  lab: 'PenLine',
};
const svgs = Object.fromEntries(
  Object.entries(SIGNS).map(([id, name]) => [
    id,
    renderToStaticMarkup(createElement(lucide[name])),
  ])
);
const browser = await chromium.launch();
const page = await browser.newPage();
const lines = await page.evaluate((all) => {
  const out = {};
  for (const [id, svg] of Object.entries(all)) {
    document.body.innerHTML = svg;
    out[id] = [];
    for (const el of document.querySelectorAll('svg > *')) {
      const long = el.getTotalLength();
      const n = Math.max(1, Math.round(long / 0.2));
      let line = [];
      for (let i = 0; i <= n; i++) {
        const { x, y } = el.getPointAtLength((long * i) / n);
        const last = line.at(-1);
        // A path may lift its pen
        if (last && Math.hypot(x - last[0], y - last[1]) > 0.6) {
          out[id].push(line);
          line = [];
        }
        line.push([+x.toFixed(3), +y.toFixed(3)]);
      }
      out[id].push(line);
    }
  }
  return out;
}, svgs);
await browser.close();
process.stdout.write(JSON.stringify(lines));
