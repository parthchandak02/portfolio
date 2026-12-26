// The background scene registry and how a visitor's scene is chosen (src/scenes/index.js), plus the robot's
// arithmetic (src/scenes/robotMotion.js). Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  DEFAULT_SCENE,
  SCENE_KEY,
  SCENE_PARAM,
  SCENES,
  isScene,
  nextScene,
  pickScene,
  sceneById,
  searchWithScene,
} from '../src/scenes/index.js';
import {
  MODEL,
  YAW,
  PITCH,
  approach,
  blinkOpen,
  idleGaze,
  layout,
  lookAt,
  nextBlink,
  toScene,
} from '../src/scenes/robotMotion.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('every scene has a unique id, a label, two play labels and a loader for a file that exists', () => {
  const ids = SCENES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  const source = read('../src/scenes/index.js');
  for (const s of SCENES) {
    assert.match(s.id, /^[a-z0-9-]+$/);
    assert.equal(typeof s.label, 'string');
    assert.equal(s.play.length, 2);
    assert.equal(typeof s.load, 'function');
    // the loader points at a file in src/scenes
    const file = source
      .slice(source.indexOf(`id: '${s.id}'`))
      .match(/import\('\.\/([^']+)'\)/)[1];
    assert.ok(existsSync(new URL(`../src/scenes/${file}`, import.meta.url)), file);
  }
});

test('the prism is the default and plays its own switch; the robot is offered', () => {
  assert.equal(DEFAULT_SCENE, 'prism');
  assert.equal(SCENES[0].id, 'prism');
  assert.equal(sceneById('prism').ownsShift, true);
  // only the prism has a beam to hold, so only it shows the lock button
  assert.equal(sceneById('prism').usesLock, true);
  assert.ok(!sceneById('robot').usesLock);
  assert.ok(isScene('robot'));
  assert.equal(SCENE_KEY, 'pc-scene');
  assert.equal(SCENE_PARAM, 'scene');
});

test('a valid ?scene= wins, then the remembered choice, then the default', () => {
  assert.equal(pickScene({ param: 'robot', stored: 'prism' }), 'robot');
  assert.equal(pickScene({ param: ' Robot ', stored: null }), 'robot');
  assert.equal(pickScene({ param: 'nope', stored: 'robot' }), 'robot');
  assert.equal(pickScene({ param: null, stored: 'robot' }), 'robot');
  assert.equal(pickScene({ param: '', stored: 'gone' }), 'prism');
  assert.equal(pickScene(), 'prism');
  assert.equal(isScene(undefined), false);
  assert.equal(sceneById('missing').id, 'prism');
});

test('the picker steps through every scene and wraps round', () => {
  let id = DEFAULT_SCENE;
  const seen = [];
  for (let i = 0; i < SCENES.length; i += 1) {
    seen.push(id);
    id = nextScene(id);
  }
  assert.equal(id, DEFAULT_SCENE);
  assert.deepEqual(seen.sort(), SCENES.map((s) => s.id).sort());
  assert.equal(nextScene('unknown'), SCENES[0].id);
});

test('the address keeps its other params; the default scene drops ?scene=', () => {
  assert.equal(searchWithScene('?perf&scene=robot', 'prism'), '?perf=');
  assert.equal(searchWithScene('', 'robot'), '?scene=robot');
  assert.equal(searchWithScene('?scene=prism', 'robot'), '?scene=robot');
  assert.equal(searchWithScene('?scene=robot', 'prism'), '');
});

test('window points map to scene units through the orthographic camera', () => {
  assert.deepEqual(toScene(720, 450, 1440, 900), { x: 0, y: 0 });
  assert.deepEqual(toScene(1440, 0, 1440, 900), { x: 12, y: 7.5 });
});

test('the head turns towards the pointer, within its limits', () => {
  const head = { x: 0, y: -2 };
  assert.deepEqual(lookAt(head, head), { yaw: 0, pitch: -0 });
  const right = lookAt(head, { x: 3, y: -2 });
  assert.ok(right.yaw > 0 && right.yaw < YAW);
  const up = lookAt(head, { x: 0, y: 1 });
  assert.ok(up.pitch < 0, 'looking up tips the face back');
  const far = lookAt(head, { x: -100, y: -100 });
  assert.equal(far.yaw, -YAW);
  assert.equal(far.pitch, PITCH);
});

test('easing closes the same share of the gap whatever the frame rate', () => {
  const once = approach(6, 0.1);
  const twice = 1 - (1 - approach(6, 0.05)) ** 2;
  assert.ok(Math.abs(once - twice) < 1e-12);
  assert.equal(approach(6, -1), 0);
});

test('a blink shuts and reopens; the next comes in two to five seconds, or soon after as a double', () => {
  assert.equal(blinkOpen(0), 1);
  assert.equal(blinkOpen(0.16), 1);
  assert.ok(blinkOpen(0.08) < 0.1);
  for (const r of [0, 0.17, 0.18, 0.5, 0.999]) {
    const wait = nextBlink(() => r);
    assert.ok((wait > 0.2 && wait < 0.33) || (wait >= 2 && wait <= 5), `${r}: ${wait}`);
  }
});

test('the robot stands below the name in the page, and fits the playground whole', () => {
  for (const [w, h] of [
    [1440, 900],
    [1920, 1080],
    [390, 844],
    [360, 640],
  ]) {
    const px = ({ headY, scale }, y) => h / 2 - (headY + (y - MODEL.eyeLevel) * scale) * 60;
    const near = layout(w, h);
    assert.ok(px(near, MODEL.top) > h * 0.42, `${w}x${h}: top at ${px(near, MODEL.top)}px`);
    assert.ok(px(near, 60) < h * 1.1, `${w}x${h}: the chest is on screen`);
    const far = layout(w, h, 1);
    assert.ok(px(far, MODEL.top) > 0 && px(far, MODEL.floor) < h, `${w}x${h}: whole figure`);
    assert.ok(Math.abs(h / 2 - far.floorY * 60 - px(far, MODEL.floor)) < 1e-6);
  }
  for (let t = 0; t < 60; t += 0.7) {
    const g = idleGaze(t, { x: 0, y: -2 });
    assert.ok(Math.abs(g.x) < 4 && Math.abs(g.y + 2.6) < 1.2);
  }
});

test("the robot's joints match its model file, and its maker is credited", () => {
  const file = readFileSync(new URL('../public/gltf/nexbot.glb', import.meta.url));
  const { nodes, asset } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  for (const [name, { at, flip }] of Object.entries(MODEL.joints)) {
    const node = nodes.find((n) => n.name === name);
    assert.ok(node, name);
    (node.translation ?? [0, 0, 0]).forEach((v, i) => assert.ok(Math.abs(v - at[i]) < 0.1, name));
    assert.equal((node.scale?.[0] ?? 1) < 0, Boolean(flip), name);
  }
  assert.match(asset.copyright, /aximoris.*CC BY 4\.0/);
  const { credit } = sceneById('robot');
  assert.equal(credit.author, 'aximoris');
  assert.equal(credit.licence, 'CC BY 4.0');
  assert.match(read('../src/App.jsx'), /<SceneCredit credit=\{sceneById\(scene\)\.credit\} \/>/);
});

test('the switch button shows the scene it leads to, not the one that is up', () => {
  const source = read('../src/components/ScenePicker.jsx');
  assert.ok(source.includes('ICONS[next.id]'));
  assert.ok(!source.includes('ICONS[now.id]'));
});

test('docs/scenes.md describes the contract, and CLAUDE.md and AGENTS.md link to it', () => {
  const doc = read('../docs/scenes.md');
  for (const prop of [
    'lightMode',
    'viewportPosition',
    'isPlayMode',
    'isLocked',
    'focusWave',
    'focusHue',
    'shift',
    'onShiftDone',
    'usePointer',
    'ownsShift',
    'usesLock',
    '?scene=',
    'pc-scene',
  ])
    assert.ok(doc.includes(prop), prop);
  assert.ok(read('../CLAUDE.md').includes('docs/scenes.md'));
  assert.ok(read('../AGENTS.md').includes('docs/scenes.md'));
});
