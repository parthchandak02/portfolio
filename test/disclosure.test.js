// Details opening under a row or a tile (src/components/disclosure.js): plain height and opacity frames.
// Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISCLOSE_EASE,
  DISCLOSE_MS,
  disclosureFrames,
} from '../src/components/disclosure.js';

test('opening from nothing grows the height and fades in', () => {
  assert.deepEqual(disclosureFrames(0, 240), [
    { height: '0px', opacity: 0 },
    { height: '240px', opacity: 1 },
  ]);
});

test('closing to nothing shrinks the height and fades out', () => {
  assert.deepEqual(disclosureFrames(240, 0), [
    { height: '240px', opacity: 1 },
    { height: '0px', opacity: 0 },
  ]);
});

test('new content while open eases between heights and stays opaque', () => {
  const [from, to] = disclosureFrames(240, 380);
  assert.equal(from.opacity, 1);
  assert.equal(to.opacity, 1);
  assert.equal(to.height, '380px');
});

test('frames animate only height and opacity: no shape, clip or transform', () => {
  disclosureFrames(10, 20).forEach((frame) =>
    assert.deepEqual(Object.keys(frame).sort(), ['height', 'opacity'])
  );
  assert.deepEqual(disclosureFrames(-5, 10)[0].height, '0px');
});

test('the motion is quick and plain', () => {
  assert.ok(DISCLOSE_MS >= 200 && DISCLOSE_MS <= 400);
  assert.match(DISCLOSE_EASE, /^cubic-bezier\(/);
});
