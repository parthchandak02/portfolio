// The liquid glass's page side (src/glass/lenses.js, src/glass/settings.js): reading each card's corner radius,
// sizing its rim, cutting it to the scrolling column, fading it with the page and under the band bar, and
// picking Apple's regular or clear glass from the URL. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ancestorClip,
  clipBox,
  fadeOf,
  lensShape,
  MAX_LENSES,
  parseRadius,
  readLenses,
  visibleAmount,
} from '../src/glass/lenses.js';
import {
  cleanSettings,
  DEFAULTS,
  gridFrom,
  PRESETS,
  TUNABLES,
  tuneFrom,
  variantFrom,
  VARIANTS,
} from '../src/glass/settings.js';
import { MAX_SLOSH, newBody, springOf, stepBody } from '../src/glass/liquid.js';
import { everyFrame, runFrameJobs } from '../src/glass/frameSync.js';

test('corner radius reads px, percent and the first of two values, capped at half the card', () => {
  assert.equal(parseRadius('16px', 300, 200), 16);
  assert.equal(parseRadius('16px 8px', 300, 200), 16);
  assert.equal(parseRadius('50%', 44, 44), 22);
  assert.equal(parseRadius('999px', 120, 44), 22);
  assert.equal(parseRadius('', 100, 100), 0);
  assert.equal(parseRadius('auto', 100, 100), 0);
});

test('the rim grows with the card but stays within a few pixels of fold', () => {
  const button = lensShape(44, 44);
  const card = lensShape(990, 300);
  assert.ok(button.bezel < card.bezel);
  assert.ok(button.thickness < card.thickness);
  assert.equal(card.bezel, 28);
  assert.equal(card.thickness, 32);
  assert.ok(lensShape(4, 4).bezel >= 6);
});

test('boxes clip to their overlap, or to nothing', () => {
  assert.deepEqual(clipBox([0, 0, 10, 10], [5, 5, 20, 20]), [5, 5, 10, 10]);
  assert.equal(clipBox([0, 0, 10, 10], [10, 0, 20, 10]), null);
});

// A tiny stand-in for the DOM: elements with a parent, a style and a box
const node = (style = {}, parent = null, rect = null, cls = []) => ({
  nodeType: 1,
  parentElement: parent,
  style: {
    ...style,
    getPropertyValue: (k) => style[k] ?? '',
  },
  rect,
  classes: new Set(cls),
  getBoundingClientRect() {
    return this.rect;
  },
  closest(sel) {
    const want = sel.replace('.', '');
    for (let n = this; n; n = n.parentElement)
      if (n.classes?.has(want)) return n;
    return null;
  },
});
const styleOf = (n) => ({
  opacity: '1',
  visibility: 'visible',
  display: 'block',
  borderTopLeftRadius: '16px',
  ...n.style,
});

test('a card is as visible as its faded ancestors, and gone under a hidden one', () => {
  const root = node({ opacity: '0.5' });
  const mid = node({ opacity: '0.5' }, root);
  const card = node({}, mid);
  const cache = new Map();
  assert.equal(visibleAmount(card, styleOf, cache), 0.25);
  assert.equal(cache.get(mid), 0.25);
  assert.equal(cache.get(root), 0.5);
  // a sibling reuses the cache
  assert.equal(
    visibleAmount(node({ opacity: '0.8' }, mid), styleOf, cache),
    0.2
  );
  const hidden = node({ visibility: 'hidden' });
  assert.equal(visibleAmount(node({}, hidden), styleOf), 0);
  // opacity 0 on a card doesn't make its parent count as hidden
  const parent = node({ opacity: '0.9' });
  const c2 = new Map();
  assert.equal(visibleAmount(node({ opacity: '0' }, parent), styleOf, c2), 0);
  assert.equal(c2.get(parent), 0.9);
});

test('a card fading under the band bar fades its glass over the same line', () => {
  const canvas = { left: 0, top: 0, width: 1000, height: 800 };
  const plain = node({}, null, { top: 100 });
  assert.deepEqual(fadeOf(plain, plain.rect, canvas), [0, 0]);
  const item = node(
    { '--fade-cut': '40px', '--fade-ramp': '34px' },
    null,
    { top: 60 },
    ['is-top-fading']
  );
  const card = node({}, item, { top: 70 });
  assert.deepEqual(fadeOf(card, card.rect, canvas), [100, 134]);
});

test('lenses are read relative to the canvas, cut to the column and skipped off screen', () => {
  const canvas = { left: 0, top: 0, width: 1000, height: 800 };
  const scroller = node(
    {},
    null,
    { left: 100, top: 0, right: 900, bottom: 800 },
    ['main-content-scroll']
  );
  const box = (left, top, w, h) => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
    width: w,
    height: h,
  });
  const onScreen = node({}, scroller, box(80, 100, 400, 200));
  const offScreen = node({}, scroller, box(100, 900, 400, 200));
  const faded = node({ opacity: '0' }, scroller, box(100, 400, 400, 200));
  const doc = { querySelectorAll: () => [onScreen, offScreen, faded] };
  const lenses = readLenses(doc, canvas, styleOf);
  assert.equal(lenses.length, 1);
  assert.deepEqual(lenses[0].box, [80, 100, 480, 300]);
  assert.deepEqual(lenses[0].clip, [100, 100, 480, 300]);
  assert.equal(lenses[0].radius, 16);
  assert.equal(lenses[0].amount, 1);
});

test('no more lenses than the shader has slots', () => {
  const canvas = { left: 0, top: 0, width: 1000, height: 800 };
  const many = Array.from({ length: MAX_LENSES + 10 }, (_, i) =>
    node({}, null, {
      left: 0,
      top: i,
      right: 50,
      bottom: i + 50,
      width: 50,
      height: 50,
    })
  );
  const lenses = readLenses({ querySelectorAll: () => many }, canvas, styleOf);
  assert.equal(lenses.length, MAX_LENSES);
});

test('?glass= picks regular or clear glass, and the grid to check the bending', () => {
  assert.equal(variantFrom(''), 'regular');
  assert.equal(variantFrom('?glass=clear'), 'clear');
  assert.equal(variantFrom('?glass=nonsense'), 'regular');
  assert.ok(VARIANTS.clear.frost < VARIANTS.regular.frost);
  assert.equal(gridFrom('?glass=grid'), true);
  assert.equal(gridFrom('?scene=robot'), false);
});

test('?glass=tune shows the panel, and saved values keep only known settings within range', () => {
  assert.equal(tuneFrom('?glass=tune'), true);
  assert.equal(tuneFrom(''), false);
  assert.deepEqual(cleanSettings({ frost: 0.4, bend: 99, nope: 1, rim: 'x' }), {
    frost: 0.4,
    bend: 2.5,
  });
  assert.deepEqual(cleanSettings(null), {});
  // every default sits inside its own range, and regular glass is the default
  TUNABLES.forEach(({ key, min, max }) => {
    assert.ok(DEFAULTS[key] >= min && DEFAULTS[key] <= max, key);
  });
  assert.equal(DEFAULTS.frost, VARIANTS.regular.frost);
  assert.equal(DEFAULTS.solid, 0);
});

test('every preset sets only known settings, each within its range', () => {
  assert.ok(PRESETS.length >= 8);
  assert.equal(PRESETS[0].name, 'Regular');
  PRESETS.forEach(({ name, values }) => {
    Object.entries(values).forEach(([key, v]) => {
      assert.ok(key in DEFAULTS, `${name}: ${key}`);
      assert.equal(cleanSettings({ [key]: v })[key], v, `${name}: ${key}`);
    });
  });
});

test('details still opening are glass only as far as their clipping box shows', () => {
  const canvas = { left: 0, top: 0, width: 1000, height: 800 };
  const box = (left, top, w, h) => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
    width: w,
    height: h,
  });
  const scroller = node({ overflowY: 'auto' }, null, box(0, 0, 1000, 800), [
    'main-content-scroll',
  ]);
  // the disclosure is 60px tall so far, and lets 8px of shadow out past its edge
  const disclosure = node(
    { overflowX: 'clip', overflowY: 'clip', overflowClipMargin: '8px' },
    scroller,
    box(100, 300, 600, 60)
  );
  const inner = node({}, disclosure, box(100, 300, 600, 240));
  assert.deepEqual(ancestorClip(inner, scroller, styleOf), [92, 292, 708, 368]);
  // the scroller itself only cuts (as before), it doesn't count as a clipping ancestor
  assert.equal(ancestorClip(disclosure, scroller, styleOf), null);
  const doc = { querySelectorAll: () => [inner] };
  const [lens] = readLenses(doc, canvas, styleOf);
  assert.deepEqual(lens.box, [100, 300, 700, 368]);
  assert.equal(lens.el, inner);
  // fully shut: no glass at all
  disclosure.rect = box(100, 300, 600, 0);
  disclosure.style.overflowClipMargin = '0px';
  assert.equal(readLenses(doc, canvas, styleOf).length, 0);
});

test('the liquid lags a moving card, then settles back to the middle', () => {
  const spring = springOf({ jelly: 0.4, viscosity: 0.3 });
  const body = newBody([0, 0, 200, 100]);
  // the card moves down 10px a frame for 10 frames: the liquid trails above
  for (let i = 1; i <= 10; i += 1)
    stepBody(body, [0, i * 10, 200, 100 + i * 10], 1 / 60, 1, spring);
  assert.ok(body.oy < -2, `trails behind: ${body.oy}`);
  assert.ok(Math.abs(body.ox) < 1e-9);
  for (let i = 0; i < 180; i += 1)
    stepBody(body, [0, 100, 200, 200], 1 / 60, 1, spring);
  assert.ok(Math.abs(body.oy) < 0.05, `settles: ${body.oy}`);
});

test('slosh 0 holds the liquid still; long frames and jumps move nothing; it never strays far', () => {
  const spring = springOf({});
  const still = newBody([0, 0, 100, 100]);
  stepBody(still, [0, 50, 100, 150], 1 / 60, 0, spring);
  assert.equal(still.oy, 0);
  const gap = newBody([0, 0, 100, 100]);
  stepBody(gap, [0, 50, 100, 150], 0.5, 1, spring);
  assert.equal(gap.oy, 0);
  assert.equal(gap.cy, 100);
  const far = newBody([0, 0, 100, 100]);
  for (let i = 1; i <= 30; i += 1)
    stepBody(far, [0, i * 300, 100, 100 + i * 300], 1 / 60, 3, spring);
  assert.ok(Math.hypot(far.ox, far.oy) <= MAX_SLOSH + 1e-9);
});

test('bounce and thickness shape the spring: jelly overshoots, honey is slow', () => {
  const run = (opts) => {
    const b = newBody([0, 0, 100, 100]);
    b.oy = -20;
    let min = 0;
    let at = -1;
    for (let i = 0; i < 240; i += 1) {
      stepBody(b, [0, 0, 100, 100], 1 / 60, 1, springOf(opts));
      min = Math.max(min, b.oy);
      if (at < 0 && Math.abs(b.oy) < 2) at = i;
    }
    return { overshoot: min, settleFrame: at };
  };
  const jelly = run({ jelly: 1, viscosity: 0 });
  const calm = run({ jelly: 0, viscosity: 0 });
  const honey = run({ jelly: 0, viscosity: 1 });
  assert.ok(jelly.overshoot > 5, `jelly bounces: ${jelly.overshoot}`);
  assert.ok(calm.overshoot < 0.5, `no bounce: ${calm.overshoot}`);
  assert.ok(honey.settleFrame > calm.settleFrame);
});

test('frame jobs run until they finish or are stopped', () => {
  const seen = [];
  const stop = everyFrame((now) => {
    seen.push(now);
  });
  let left = 2;
  everyFrame(() => {
    left -= 1;
    return left > 0;
  });
  runFrameJobs(1);
  runFrameJobs(2);
  runFrameJobs(3);
  assert.deepEqual(seen, [1, 2, 3]);
  assert.equal(left, 0);
  stop();
  runFrameJobs(4);
  assert.deepEqual(seen, [1, 2, 3]);
});
