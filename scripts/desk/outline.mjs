// The desk as a line drawing, for the loading screen: node scripts/desk/outline.mjs <work dir>
// then python scripts/desk/outline.py <work dir>. Needs Playwright, and numpy and scikit-image for the second step.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(new URL('../..', import.meta.url).pathname);
const out = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
// Not on the desk until someone asks for them
const HIDDEN = ['semi', 'shelter', 'aeroplane', 'furnace'];
// The order in which things are drawn. The lamp comes last, because then it is switched on.
const ORDER = [
  'desk',
  'mat',
  'car',
  'newspaper',
  'headphones',
  'photo',
  'microphone',
  'mug',
  'laptop',
  'trophy',
  'printer',
  'plant',
  'electronics',
  'notebook',
  'pen',
  'tablet',
  'lamp',
];

const server = http
  .createServer((req, res) => {
    const file = path.join(
      root,
      decodeURIComponent(new URL(req.url, 'http://x').pathname)
    );
    if (!file.startsWith(root) || !fs.existsSync(file))
      return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    });
    return fs.createReadStream(file).pipe(res);
  })
  .listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto(
  `http://127.0.0.1:${server.address().port}/scripts/desk/outline.html`
);
await page.waitForFunction('window.ready');
for (const [name, w, h, aspect] of [
  ['wide', 2600, 1700, 1.6],
  ['tall', 2600, 1900, 0.5],
]) {
  const [at, normal, eye] = await page.evaluate(
    (a) => window.shoot(...a),
    [w, h, aspect, HIDDEN, ORDER]
  );
  fs.writeFileSync(path.join(out, `${name}-at.f32`), Buffer.from(at, 'base64'));
  fs.writeFileSync(
    path.join(out, `${name}-normal.f32`),
    Buffer.from(normal, 'base64')
  );
  fs.writeFileSync(
    path.join(out, `${name}.json`),
    JSON.stringify({ w, h, eye, order: ORDER })
  );
}
await browser.close();
server.close();
