// Glass open/close motion (src/hooks/glassMotion.js): timings, the ease
// curve, and the reduced-motion gate.
// Run with `npm test`.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOSE_MS,
  GLASS_EASE_ARRAY,
  OPEN_MS,
  reducedMotion,
} from '../src/hooks/glassMotion.js';

let active = null;

const restoreDom = () => {
  active?.restore();
  active = null;
};

afterEach(restoreDom);

function installMatchMedia(matches) {
  active?.restore();
  const previous = globalThis.window;
  globalThis.window = {
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)');
      return { matches: !!matches };
    },
  };
  active = {
    restore() {
      if (previous === undefined) delete globalThis.window;
      else globalThis.window = previous;
    },
  };
}

test('open lasts longer than close, and both stay in a soft human range', () => {
  assert.equal(OPEN_MS, 640);
  assert.equal(CLOSE_MS, 380);
  assert.ok(OPEN_MS > CLOSE_MS);
  assert.ok(OPEN_MS >= 400 && OPEN_MS <= 1000);
  assert.ok(CLOSE_MS >= 200 && CLOSE_MS <= 600);
});

test('the ease is a soft ease-out with no overshoot', () => {
  assert.deepEqual(GLASS_EASE_ARRAY, [0.32, 0.72, 0, 1]);
  // Within the unit square, so it never overshoots
  GLASS_EASE_ARRAY.forEach((v) => assert.ok(v >= 0 && v <= 1));
});

test('reducedMotion follows prefers-reduced-motion', () => {
  installMatchMedia(true);
  assert.equal(reducedMotion(), true);
  installMatchMedia(false);
  assert.equal(reducedMotion(), false);
});
