// The 3D desk (src/desk, docs/desk.md): every card section must sit at exactly one station, the loop of
// neighbours must hold, and the camera must keep each object whole at any window size. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {
  FOV,
  STATIONS,
  fit,
  neighbour,
  overview,
  viewOf,
  stationOf,
  towards,
} from '../src/desk/stations.js';
import { LIMITS, WORDS } from '../src/desk/words.js';
import {
  FOCUS,
  PRINTS,
  MEDALS,
  MOVED,
  RIDES,
  SIGNALS,
  TYPED,
} from '../src/desk/captions.js';
import { spanOf } from '../src/desk/dates.js';
import { simpler, trace } from '../src/desk/trace.js';
import { labProjects } from '../src/data/lab.js';
import { categoryOrder } from '../src/data/sections.js';

const titles = (section) => {
  const dir = new URL(`../src/content/cards/${section}/`, import.meta.url);
  return fs.readdirSync(dir).map((f) =>
    fs
      .readFileSync(new URL(f, dir), 'utf8')
      .match(/^title: (.*)$/m)[1]
      .replace(/^'(.*)'$/, '$1')
  );
};

test('every section of the site is at exactly one station', () => {
  // The microcontroller shares two sections with the laptop and the tablet, card by card
  const shown = STATIONS.filter((s) => s.id !== 'signals').flatMap(
    (s) => s.sections
  );
  assert.deepEqual([...shown].sort(), [...categoryOrder].sort());
  const known = [...titles('tools'), ...labProjects.map((p) => p.title)];
  for (const title of [...SIGNALS, ...Object.keys(FOCUS)])
    assert.ok(known.includes(title), title);
  for (const title of Object.keys(TYPED))
    assert.ok(known.includes(title), title);
  for (const [title, { to, after }] of Object.entries(MOVED)) {
    assert.ok([...known, ...titles('judging')].includes(title), title);
    assert.ok(stationOf(to), to);
    assert.ok(!after || known.includes(after), after);
  }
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

test('no part of an object is cut off, from a small phone to a wide screen', () => {
  const windows = [
    [320, 568, { left: 0, top: 62, right: 0, bottom: 340 }],
    [390, 844, { left: 0, top: 62, right: 0, bottom: 420 }],
    [844, 390, { left: 0, top: 70, right: 440, bottom: 118 }],
    [1024, 768, { left: 0, top: 70, right: 440, bottom: 118 }],
    [1440, 900, { left: 0, top: 70, right: 450, bottom: 118 }],
    [2560, 1080, { left: 0, top: 70, right: 450, bottom: 118 }],
  ];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  for (const [w, h, inset] of windows)
    for (const view of [
      ...STATIONS.map((s) => viewOf(s, w / h)),
      overview(w / h),
    ]) {
      const distance = fit(view, w, h, inset);
      const out = towards(view);
      const side = cross([0, 1, 0], out);
      const right = side.map((v) => v / Math.hypot(...side));
      const up = cross(out, right);
      const k = h / 2 / Math.tan((FOV * Math.PI) / 360);
      for (let i = 0; i < 8; i++) {
        const c = view.box[1].map((v, a) => (v / 2) * (i & (1 << a) ? 1 : -1));
        const deep = distance - dot(c, out);
        assert.ok(deep > 0);
        // From the middle of the free part of the window
        const x = Math.abs((dot(c, right) * k) / deep);
        const y = Math.abs((dot(c, up) * k) / deep);
        assert.ok(x <= Math.max(60, (w - inset.left - inset.right) / 2) + 0.01);
        assert.ok(y <= Math.max(60, (h - inset.top - inset.bottom) / 2) + 0.01);
      }
    }
});

test('every print and icon belongs to a card that exists', () => {
  assert.deepEqual(Object.keys(PRINTS).sort(), titles('projects').sort());
  const icons = fs.readFileSync(
    new URL('../src/desk/icons.js', import.meta.url),
    'utf8'
  );
  const named = [
    ...icons
      .slice(icons.indexOf('const ICONS'), icons.indexOf('};'))
      .matchAll(/^ {2}(?:'([^']+)'|(\w+)): \w+,$/gm),
  ].map((m) => m[1] || m[2]);
  assert.ok(named.length > 0);
  const known = [...titles('tools'), ...labProjects.map((p) => p.title)];
  for (const n of named) assert.ok(known.includes(n), n);
});

test('every card has its few words for the panel', () => {
  const root = new URL('../src/content/cards/', import.meta.url);
  const all = [
    ...fs.readdirSync(root).flatMap((section) => titles(section)),
    ...labProjects.map((p) => p.title),
  ];
  assert.deepEqual(Object.keys(WORDS).sort(), all.sort());
  for (const [title, words] of Object.entries(WORDS)) {
    assert.ok((words.name || title).length <= LIMITS.name, title);
    assert.ok((words.from || '').length <= LIMITS.from, title);
    assert.ok(words.line && words.line.length <= LIMITS.line, title);
  }
});

test('every medal has its short name for the plate', () => {
  const titles = ['awards', 'memberships'].flatMap((section) => {
    const dir = new URL(`../src/content/cards/${section}/`, import.meta.url);
    return fs.readdirSync(dir).map((f) =>
      fs
        .readFileSync(new URL(f, dir), 'utf8')
        .match(/^title: (.*)$/m)[1]
        .replace(/^'(.*)'$/, '$1')
    );
  });
  assert.deepEqual(titles.sort(), Object.keys(MEDALS).sort());
});

test('every employer and school has its own ride on the road', () => {
  const companies = ['experience', 'education'].flatMap((section) => {
    const dir = new URL(`../src/content/cards/${section}/`, import.meta.url);
    return fs
      .readdirSync(dir)
      .map(
        (f) =>
          fs.readFileSync(new URL(f, dir), 'utf8').match(/^company: (.*)$/m)[1]
      );
  });
  assert.deepEqual([...new Set(companies)].sort(), Object.keys(RIDES).sort());
  // Each has a vehicle, or a colour for its floating logo
  for (const r of Object.values(RIDES)) assert.ok(r.model || r.color);
  // The licence of the lorry's model asks for a visible credit
  assert.match(RIDES.Tesla.credit.words, /Rozumnyi, CC BY 4\.0/);
});

test('the loading screen counts the files as they are', () => {
  const dir = new URL('../public/desk/', import.meta.url);
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url));
  const files = JSON.parse(read('../src/desk/files.json'));
  // After a change in public/desk, run scripts/desk/ship.mjs
  assert.deepEqual(Object.keys(files).sort(), fs.readdirSync(dir).sort());
  for (const [name, [size, mark]] of Object.entries(files)) {
    const file = fs.readFileSync(new URL(name, dir));
    assert.equal(file.length, size, name);
    const hash = crypto.createHash('sha256').update(file).digest('hex');
    assert.ok(hash.startsWith(mark), name);
  }
  assert.deepEqual(
    zlib.gunzipSync(fs.readFileSync(new URL('desk.glb.gz', dir))),
    fs.readFileSync(new URL('desk.glb', dir))
  );
  // Every object that can be tapped is in both drawings
  for (const shape of ['wide', 'tall']) {
    const drawn = JSON.parse(read(`../src/desk/outline/${shape}.json`));
    for (const s of STATIONS)
      assert.ok(drawn.find(([name, lines]) => name === s.object && lines[0]));
  }
});

test('the baked pictures and the model are in public/desk, in both sizes', () => {
  const dir = new URL('../public/desk/', import.meta.url);
  for (const look of ['night', 'day'])
    for (const atlas of ['desk', 'mat', 'car', 'rides', 'left', 'right'])
      for (const size of ['', '-1k'])
        assert.ok(fs.existsSync(new URL(`${look}-${atlas}${size}.webp`, dir)));
  const glb = fs.readFileSync(new URL('desk.glb', dir));
  assert.equal(glb.subarray(0, 4).toString(), 'glTF');
  // Every object a station points at is in the model, and so is every moving part
  const json = JSON.parse(
    glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()
  );
  const names = json.nodes.map((n) => n.name);
  const parts = [
    'semiaxle4',
    'display',
    'pen',
    'screen_news',
    'screen_photo',
    'shelteraxle1',
    'sideL',
    'lidR',
    'lid',
    'wheel0',
    'wheel3',
    'band',
    'shellL',
    'gantry',
    'head',
  ];
  for (const n of [
    ...STATIONS.map((s) => s.object),
    ...parts,
    ...Object.values(PRINTS),
    ...Object.values(RIDES).flatMap((r) => r.model || []),
  ])
    assert.ok(names.includes(n), n);
});

test('every date reads as a year, two years, or a year until now', () => {
  assert.deepEqual(spanOf('Jul 2022 - Mar 2026'), ['2022', '2026']);
  assert.deepEqual(spanOf('Mar 2026 - Present'), ['2026', 'Now']);
  assert.deepEqual(spanOf('May 2018 - Aug 2018'), ['2018']);
  assert.deepEqual(spanOf('2025'), ['2025']);
  assert.deepEqual(spanOf(undefined), []);
  // "present" inside another word must not turn a finished date into Now.
  assert.deepEqual(spanOf('Representation Award 2024'), ['2024']);
  assert.deepEqual(spanOf('Presented June 2025'), ['2025']);
  assert.equal(spanOf('Mar 2026 - Present').at(-1), 'Now');
});

test('a shape is traced as one loop outside and one the other way round each hole', () => {
  // A square of 8 with a hole of 2 in it, on a grid of 12
  const [w, h] = [12, 12];
  const values = Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    const within = (a, b) => x >= a && x <= b && y >= a && y <= b;
    return within(2, 9) && !within(5, 6) ? 255 : 0;
  });
  const area = (loop) =>
    loop.reduce((sum, [x, y], i) => {
      const [nx, ny] = loop[(i + 1) % loop.length];
      return sum + (x * ny - nx * y) / 2;
    }, 0);
  const loops = trace(values, w, h, 127);
  assert.equal(loops.length, 2);
  const [outer, hole] = loops
    .map(area)
    .sort((a, b) => Math.abs(b) - Math.abs(a));
  assert.ok(outer * hole < 0);
  assert.ok(Math.abs(Math.abs(outer) - 63.5) < 1);
  assert.ok(simpler(loops[0], 0.3).length <= 9);
});
