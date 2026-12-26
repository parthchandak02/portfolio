// How Centi-seed walks in its Selected work card (src/components/seedGait.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEG, SIZE, STRIDE, restingSpot, robotPose, settle } from '../src/components/seedGait.js';

// Where a foot is on the ground, for a hip at the body's own position
const foot = (x, leg) => x - LEG * SIZE * Math.sin((leg.angle * Math.PI) / 180);

test('a planted foot stays where it landed while the body passes over it', () => {
  for (const pair of ['early', 'late']) {
    const from = 160 + (pair === 'early' ? 0 : STRIDE);
    const landed = foot(from + 0.01, robotPose(from + 0.01)[pair]);
    for (let d = 0.01; d < STRIDE; d += 0.5) {
      const leg = robotPose(from + d)[pair];
      assert.equal(leg.lift, 0);
      assert.ok(Math.abs(foot(from + d, leg) - landed) < 1e-6);
    }
  }
});

test('it reaches the sun from either side and stops with every foot down', () => {
  for (const goal of [40, 92, 160, 236, 280]) {
    const w = { sun: 160, goal, x: 160, v: 0 };
    for (let i = 0; i < 600; i += 1) settle(w, 1 / 60);
    assert.equal(w.x, restingSpot(goal));
    assert.equal(w.v, 0);
    const { early, late } = robotPose(w.x);
    assert.ok(early.lift < 1e-6 && late.lift < 1e-6);
  }
});

test('it never walks out of its card, which is 320 wide', () => {
  for (let sun = 0; sun <= 320; sun += 10) {
    const x = restingSpot(sun);
    assert.ok(x > 50 && x < 270);
  }
});
