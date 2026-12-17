// CVE-2026-137201 is a regular-expression stall in semver range parsing.
// The 6.x line is fixed in 6.3.2 and the 7.x line is fixed in 7.8.6.
// Parent packages still request older ranges, so the lockfile has to pin the patched releases.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const FLOOR = {
  6: '6.3.2',
  7: '7.8.6',
};

const parts = (value) => value.split('.').map((part) => Number.parseInt(part, 10));

const atLeast = (version, floor) => {
  const left = parts(version);
  const right = parts(floor);
  for (let i = 0; i < 3; i += 1) {
    const diff = left[i] - right[i];
    if (diff !== 0) return diff > 0;
  }
  return true;
};

test('locked semver copies are past the range-parsing advisory', () => {
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const installed = Object.entries(lock.packages)
    .filter(([path]) => path.split('node_modules/').at(-1) === 'semver')
    .map(([path, meta]) => ({ path, version: meta.version }));

  assert.ok(installed.length > 0, 'expected semver in the lockfile');
  assert.equal(lock.packages['node_modules/semver'].version, '7.8.6');

  for (const { path, version } of installed) {
    const major = Number.parseInt(version, 10);
    const floor = FLOOR[major];
    assert.ok(floor, `${path} is semver ${version}, which has no patched line recorded here`);
    assert.ok(
      atLeast(version, floor),
      `${path} is semver ${version}, need at least ${floor}`
    );
  }
});
