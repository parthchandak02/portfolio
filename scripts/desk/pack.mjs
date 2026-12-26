// Pack what bake.py wrote for the web: node scripts/desk/pack.mjs <bake dir>
// Pictures become WebP at 2048 px, and 1024 px for phones. The model is packed separately, with
//   npx @gltf-transform/cli@4.5.1 meshopt <bake dir>/desk.glb public/desk/desk.glb
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const from = process.argv[2];
const to = new URL('../../public/desk/', import.meta.url).pathname;
fs.mkdirSync(to, { recursive: true });
for (const file of fs.readdirSync(from).filter((f) => /^(night|day)-\w+\.png$/.test(f))) {
  const name = path.join(to, path.basename(file, '.png'));
  const picture = sharp(path.join(from, file));
  await picture.clone().webp({ quality: 86, smartSubsample: true }).toFile(`${name}.webp`);
  await picture.clone().resize(1024).webp({ quality: 84, smartSubsample: true }).toFile(`${name}-1k.webp`);
}
