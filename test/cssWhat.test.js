// svgo (through Astro) asks for css-what ^7. 7.0.0 overflows the parser and
// the serializer on a deeply nested selector, and it re-emits raw CSS
// delimiters. The override locks 8.1.0, which closes those three advisories.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, stringify } from 'css-what';

const FIXED = '8.1.0';

test('css-what stays on the release that closes the selector advisories', () => {
  const pkg = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8')
  );
  const lock = JSON.parse(
    readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8')
  );
  const locked = lock.packages['node_modules/css-what'];

  assert.equal(pkg.overrides['css-what'], FIXED);
  assert.equal(lock.packages[''].overrides['css-what'], FIXED);
  assert.equal(locked.version, FIXED);
  assert.equal(
    locked.resolved,
    `https://registry.npmjs.org/css-what/-/css-what-${FIXED}.tgz`
  );
});

test('a deeply nested selector parses and serializes', () => {
  const depth = 4000;
  const selector = `${':is('.repeat(depth)}a${')'.repeat(depth)}`;
  assert.equal(stringify(parse(selector)), selector);
});

test('a selector cannot smuggle a raw style rule', () => {
  assert.throws(
    () => parse('.sandbox }body{background:red}x'),
    /Unmatched selector/
  );
});
