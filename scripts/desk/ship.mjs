// The last step after any change in public/desk: node scripts/desk/ship.mjs
// Compresses the model (the host only compresses text, and half of the model is air), and writes the size and hash of
// every file to src/desk/files.json. The loading screen counts in those sizes, and the hash in the address lets a
// browser keep a file for good.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';

const dir = new URL('../../public/desk/', import.meta.url);
fs.writeFileSync(
  new URL('desk.glb.gz', dir),
  gzipSync(fs.readFileSync(new URL('desk.glb', dir)), { level: 9 })
);
const files = {};
for (const name of fs.readdirSync(dir).sort()) {
  const data = fs.readFileSync(new URL(name, dir));
  files[name] = [
    data.length,
    createHash('sha256').update(data).digest('hex').slice(0, 10),
  ];
}
fs.writeFileSync(
  new URL('../../src/desk/files.json', import.meta.url),
  `${JSON.stringify(files, null, 2)}\n`
);
