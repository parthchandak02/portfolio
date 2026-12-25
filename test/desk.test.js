// The 3D desk (src/desk, docs/desk.md): every card section must sit at exactly one station, and the camera
// maths and the loop of neighbours must hold. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  STATIONS,
  eyeOf,
  neighbour,
  overview,
  stationOf,
} from '../src/desk/stations.js';
import { categoryOrder } from '../src/data/sections.js';

test('every section of the site is at exactly one station', () => {
  const shown = STATIONS.flatMap((s) => s.sections);
  assert.deepEqual([...shown].sort(), [...categoryOrder].sort());
});

test('going forward visits every station once and comes back', () => {
  let id = STATIONS[0].id;
  const seen = [];
  for (let i = 0; i < STATIONS.length; i++) {
    seen.push(id);
    id = neighbour(id, 1).id;
  }
  assert.equal(new Set(seen).size, STATIONS.length);
  assert.equal(id, STATIONS[0].id);
  assert.equal(neighbour(STATIONS[0].id, -1), STATIONS.at(-1));
  assert.equal(neighbour(null, 1), STATIONS[0]);
  assert.equal(neighbour(null, -1), STATIONS.at(-1));
});

test('an unknown address opens on the whole desk', () => {
  assert.equal(stationOf('nope'), null);
  assert.equal(stationOf(null), null);
});

test('the camera stands the given distance away, above the desk', () => {
  for (const view of [
    ...STATIONS.map((s) => s.view),
    overview(1.6),
    overview(0.46),
  ]) {
    const eye = eyeOf(view);
    const away = Math.hypot(...eye.map((v, i) => v - view.target[i]));
    assert.ok(Math.abs(away - view.distance) < 1e-6);
    assert.ok(eye[1] > 0.5);
  }
});

test('the baked pictures and the model are in public/desk, in both sizes', () => {
  const dir = new URL('../public/desk/', import.meta.url);
  for (const look of ['night', 'day'])
    for (const atlas of ['desk', 'mat', 'left', 'right'])
      for (const size of ['', '-1k'])
        assert.ok(fs.existsSync(new URL(`${look}-${atlas}${size}.webp`, dir)));
  const glb = fs.readFileSync(new URL('desk.glb', dir));
  assert.equal(glb.subarray(0, 4).toString(), 'glTF');
  // Every object a station points at is in the model (the prism is drawn in code)
  const json = JSON.parse(
    glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()
  );
  const names = json.nodes.map((n) => n.name);
  for (const s of STATIONS)
    if (s.object !== 'prism') assert.ok(names.includes(s.object), s.object);
});
